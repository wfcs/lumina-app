// Extratos OFX e CSV no formato comum usado pela importação.
export interface ParsedTx {
  fitid: string | null;
  date: string;
  amount: number;
  description: string;
}

export interface ParsedStatement {
  accountKey: string | null;
  accountName: string | null;
  accountType: "BANK" | "CREDIT";
  balance: number | null;
  balanceDate: string | null;
  currency: string;
  transactions: ParsedTx[];
  rejected: number;
}

export class StatementFormatError extends Error {}

export function decodeStatement(bytes: ArrayBuffer): string {
  const head = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
  if (head[0] === 0xff && head[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (head[0] === 0xfe && head[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

function tag(block: string, name: string): string | null {
  return block.match(new RegExp("<" + name + ">([^<\\r\\n]*)", "i"))?.[1].trim() || null;
}

function dateOnly(year: string, month: string, day: string): string | null {
  if (year === "0000") return null;
  const iso = [year, month, day].join("-");
  const date = new Date(iso + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : null;
}

function ofxDate(value: string | null): string | null {
  const parts = value?.match(/^(\d{4})(\d{2})(\d{2})/);
  return parts ? dateOnly(parts[1], parts[2], parts[3]) : null;
}

function csvDate(value: string): string | null {
  const clean = value.trim();
  const iso = clean.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[ T]\d{2}:\d{2})/);
  if (iso) return dateOnly(iso[1], iso[2], iso[3]);
  const br = clean.match(/^(\d{2})\/(\d{2})\/(\d{4}|\d{2})$/);
  return br ? dateOnly(br[3].length === 2 ? "20" + br[3] : br[3], br[2], br[1]) : null;
}

function money(value: string): number | null {
  let clean = value.trim();
  if (/^\(.+\)$/.test(clean)) clean = "-" + clean.slice(1, -1);
  clean = clean.replace(/^([+-]?)(?:R\$|BRL)\s*/i, "$1").replace(/\s/g, "");
  if (/^[+-]?\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(clean)) {
    clean = clean.replace(/\./g, "").replace(",", ".");
  } else if (/^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(clean)) {
    clean = clean.replace(/,/g, "");
  } else {
    clean = clean.replace(",", ".");
  }
  if (!/^[+-]?\d+(?:\.\d{1,2})?$/.test(clean)) return null;
  const amount = Number(clean);
  return Number.isSafeInteger(Math.round(amount * 100)) ? amount : null;
}

export function parseOFX(text: string): ParsedStatement {
  if ((text.match(/<(?:STMTRS|CCSTMTRS|INVSTMTRS)>/gi) ?? []).length > 1) {
    throw new StatementFormatError("Envie um extrato OFX com apenas uma conta por arquivo.");
  }
  const accountId = tag(text, "ACCTID");
  const bankId = tag(text, "BANKID") ?? "";
  const ledger = text.match(/<LEDGERBAL>([\s\S]*?)(?:<\/LEDGERBAL>|$)/i)?.[1];
  const rawBalance = ledger ? tag(ledger, "BALAMT") : null;
  const transactions: ParsedTx[] = [];
  let rejected = 0;
  for (const block of text.split(/<STMTTRN>/i).slice(1)) {
    const entry = block.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i, 1)[0];
    const raw = tag(entry, "TRNAMT");
    const amount = raw === null ? null : money(raw);
    const date = ofxDate(tag(entry, "DTPOSTED"));
    if (!date || amount === null) {
      rejected++;
      continue;
    }
    transactions.push({ fitid: tag(entry, "FITID"), date, amount, description: tag(entry, "MEMO") ?? tag(entry, "NAME") ?? "Transação" });
  }
  return {
    accountKey: accountId ? bankId + "-" + accountId : null,
    accountName: bankId ? "Conta " + bankId : accountId ? "Conta " + accountId : null,
    accountType: /<CCSTMTRS>/i.test(text) ? "CREDIT" : "BANK",
    balance: rawBalance === null ? null : money(rawBalance),
    balanceDate: ledger ? ofxDate(tag(ledger, "DTASOF")) : null,
    currency: (tag(text, "CURDEF") ?? "BRL").toUpperCase(),
    transactions,
    rejected,
  };
}

function csvRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  function finishRow() {
    row.push(field);
    if (row.some((value) => value.trim())) rows.push(row);
    row = [];
    field = "";
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field.trim() === "") {
      quoted = true;
      field = "";
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      finishRow();
    } else {
      field += ch;
    }
  }
  if (quoted) throw new StatementFormatError("O CSV contém um campo entre aspas sem fechamento.");
  finishRow();
  return rows;
}

function columns(header: string[]) {
  const names = header.map((v) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[_-]/g, " ").trim().toLowerCase());
  const find = (pattern: RegExp) => names.findIndex((v) => pattern.test(v));
  return [find(/\b(data|date)\b/), find(/descri|histor|memo|lancamento|title/), find(/\b(valor|amount|montante|value)\b/)];
}

export function parseCSV(text: string): ParsedStatement {
  const clean = text.replace(/^\uFEFF/, "");
  const candidates = [";", ",", "\t"].map((delimiter) => {
    try {
      const rows = csvRows(clean, delimiter);
      const indices = columns(rows[0] ?? []);
      const width = rows[0]?.length ?? 0;
      const score = indices[0] >= 0 && indices[2] >= 0 && indices[0] !== indices[2]
        ? new Set(indices.filter((index) => index >= 0)).size : 0;
      const headerless = Boolean(csvDate(rows[0]?.[0] ?? "") && money(rows[0]?.[2] ?? "") !== null);
      return { rows, indices, score, width, headerless };
    } catch (error) {
      if (!(error instanceof StatementFormatError)) throw error;
      return null;
    }
  }).filter((candidate) => candidate !== null);
  const selected = candidates.sort((a, b) => b.score - a.score || Number(b.headerless) - Number(a.headerless) || Number(b.width === 3) - Number(a.width === 3) || b.width - a.width)[0];
  if (!selected || (selected.rows.length && selected.width < 3)) {
    throw new StatementFormatError("O CSV precisa de colunas de data, descrição e valor, com aspas válidas.");
  }

  const { rows, indices, score, width } = selected;
  const [dateIndex, descriptionIndex, amountIndex] = score === 0 ? [0, 1, 2] : indices;
  if (dateIndex < 0 || descriptionIndex < 0 || amountIndex < 0) {
    throw new StatementFormatError("O cabeçalho do CSV precisa identificar data, descrição e valor.");
  }

  const transactions: ParsedTx[] = [];
  let rejected = 0;
  for (const row of score > 0 ? rows.slice(1) : rows) {
    const date = csvDate(row[dateIndex] ?? "");
    const amount = money(row[amountIndex] ?? "");
    if (row.length !== width || !date || amount === null) {
      rejected++;
      continue;
    }
    transactions.push({ fitid: null, date, amount, description: row[descriptionIndex].trim() || "Transação" });
  }
  return { accountKey: null, accountName: null, accountType: "BANK", balance: null, balanceDate: null, currency: "BRL", transactions, rejected };
}

export function parseStatement(filename: string, text: string): ParsedStatement {
  return /\.ofx$/i.test(filename) || /<(?:OFX|STMTTRN)>/i.test(text) ? parseOFX(text) : parseCSV(text);
}

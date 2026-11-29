import { describe, expect, it } from "vitest";
import { decodeStatement, parseCSV, parseOFX } from "@/server/statement-parser";
import { statementEntries } from "@/server/statement-entries";

describe("leitura de extrato", () => {
  it("lê campos com separadores, aspas e quebras de linha, sem perder centavos", () => {
    const result = parseCSV('\uFEFF"date","description","amount"\r\n2026-11-01,"Café, almoço\ncom ""gorjeta""","-1,234.56"\r\n');
    expect(result.transactions).toEqual([{
      date: "2026-11-01", description: 'Café, almoço\ncom "gorjeta"', amount: -1234.56, fitid: null,
    }]);
    expect(result.rejected).toBe(0);
    expect(result.balance).toBeNull();
  });

  it("rejeita datas inválidas, colunas desalinhadas e valores parcialmente numéricos", () => {
    const result = parseCSV("Data do movimento;Descrição;Valor\n31/02/2026;Erro;10\n02/11/2026;Erro;1abc\n03/11/2026;Quebra;na descrição;-12\n04/11/2026;Compra;R$ -1.234,56");
    expect(result.rejected).toBe(3);
    expect(result.transactions[0]).toMatchObject({ date: "2026-11-04", amount: -1234.56 });
  });

  it("reconhece CSV sem cabeçalho e Windows-1252", () => {
    const bytes = new Uint8Array([67, 97, 102, 233]);
    expect(decodeStatement(bytes.buffer)).toBe("Café");
    expect(parseCSV("02/11/2026;Compra;-1,23").transactions[0]).toMatchObject({ amount: -1.23 });
    expect(() => parseCSV('data,descricao,valor\n2026-11-01,"Compra, urgente,-5')).toThrow();
  });

  it("mantém chaves quando a posição muda e diferencia lançamentos no mesmo dia e valor", () => {
    const original = parseCSV("data;descricao;valor\n2026-11-02;Padaria;-10\n2026-11-02;Mercado;-10\n2026-11-02;Padaria;-10");
    const overlap = parseCSV("data;descricao;valor\n2026-11-01;Outro;-2\n2026-11-02;  PADARIA ;-10\n2026-11-02;Padaria;-10");
    const [first, other, second] = statementEntries(original.transactions);
    const [, repeated, repeatedSecond] = statementEntries(overlap.transactions);
    expect(first.entry_key).not.toBe(other.entry_key);
    expect(repeated).toMatchObject({ entry_key: first.entry_key, occurrence: 1 });
    expect(repeatedSecond).toMatchObject({ entry_key: second.entry_key, occurrence: 2 });
  });

  it("extrai FITID, conta, data do saldo e detecta arquivos com mais de uma conta", () => {
    const result = parseOFX("<OFX><STMTRS><BANKID>123<ACCTID>001<STMTTRN><DTPOSTED>20261102000000<TRNAMT>-18.57<FITID>id-1<MEMO>Padaria</STMTTRN><LEDGERBAL><BALAMT>205.40<DTASOF>20261103235900</LEDGERBAL>");
    expect(result).toMatchObject({ accountKey: "123-001", balance: 205.40, balanceDate: "2026-11-03", rejected: 0 });
    expect(result.transactions[0]).toMatchObject({ fitid: "id-1", amount: -18.57 });
    expect(() => parseOFX("<STMTRS><ACCTID>1<CCSTMTRS><ACCTID>2")).toThrow();
  });
});

import { createHash } from "node:crypto";
import type { ParsedTx } from "./statement-parser";

export function statementKey(parts: string[]): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

export function normalizeStatementLabel(label: string): string {
  return label.trim().replace(/\s+/g, " ").toLowerCase();
}

export function statementEntries(transactions: ParsedTx[]) {
  const occurrences = new Map<string, number>();
  return transactions.map(({ fitid, date, amount, description }) => {
    const entry_key = fitid
      ? statementKey(["ofx", fitid])
      : statementKey(["row", date, String(Math.round(amount * 100)), normalizeStatementLabel(description)]);
    const occurrence = fitid ? 1 : (occurrences.get(entry_key) ?? 0) + 1;
    occurrences.set(entry_key, occurrence);
    return { entry_key, occurrence, fitid, posted_on: date, amount, description };
  });
}

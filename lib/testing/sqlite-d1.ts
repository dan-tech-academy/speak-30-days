import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

const MIGRATIONS = new URL("../../migrations/", import.meta.url);

/**
 * An in-memory SQLite database with every migration applied, behind the part of the D1 API the app uses
 * (`prepare().bind().first() / run() / all()`), so tests can run the app's real SQL.
 */
export function migratedTestDatabase(): { db: D1Database; sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(":memory:", { enableForeignKeyConstraints: false });
  for (const file of readdirSync(MIGRATIONS).filter((name) => name.endsWith(".sql")).sort()) {
    sqlite.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"));
  }
  const statement = (sql: string, params: SQLInputValue[]) => ({
    bind: (...next: SQLInputValue[]) => statement(sql, next),
    first: async () => sqlite.prepare(sql).get(...params) ?? null,
    run: async () => ({ success: true, meta: { changes: Number(sqlite.prepare(sql).run(...params).changes) } }),
    all: async () => ({ success: true, results: sqlite.prepare(sql).all(...params) }),
  });
  return { db: { prepare: (sql: string) => statement(sql, []) } as unknown as D1Database, sqlite };
}

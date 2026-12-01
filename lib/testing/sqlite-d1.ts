/**
 * Test-only stand-ins for the Workers bindings: a D1 database over Node's built-in SQLite, with the
 * project's migrations (and optionally the dev seed) applied, and an in-memory R2 bucket. They cover
 * the calls the app makes (prepare, bind, first, all, run, batch; list and delete) so loaders and
 * routes can be tested against the real schema. Never imported by app code.
 */
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

type SqlValue = null | number | bigint | string | Uint8Array;

function toSqlValue(value: unknown): SqlValue {
  if (value === null || typeof value === "number" || typeof value === "bigint" || typeof value === "string" || value instanceof Uint8Array) return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  throw new TypeError(`D1 cannot bind a value of type ${typeof value}`);
}

const ROOT = new URL("../../", import.meta.url);

class SqliteStatement {
  constructor(private readonly db: DatabaseSync, readonly sql: string, private readonly params: SqlValue[] = []) {}

  bind(...values: unknown[]): SqliteStatement {
    return new SqliteStatement(this.db, this.sql, values.map(toSqlValue));
  }

  async first<T>(column?: string): Promise<T | null> {
    const row = this.db.prepare(this.sql).get(...this.params) as Record<string, unknown> | undefined;
    if (!row) return null;
    return (column ? row[column] : { ...row }) as T;
  }

  async all<T>(): Promise<{ results: T[]; success: true; meta: { changes: number } }> {
    const rows = this.db.prepare(this.sql).all(...this.params) as Record<string, unknown>[];
    return { results: rows.map((row) => ({ ...row }) as T), success: true, meta: { changes: 0 } };
  }

  async run(): Promise<{ results: never[]; success: true; meta: { changes: number; last_row_id: number } }> {
    return this.execute();
  }

  execute() {
    const result = this.db.prepare(this.sql).run(...this.params);
    return { results: [] as never[], success: true as const, meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid) } };
  }
}

export class SqliteD1 {
  readonly sqlite: DatabaseSync;

  /** Foreign keys are enforced, as D1 does; `foreignKeys: false` lets a test insert rows without their parents. */
  constructor({ foreignKeys = true }: { foreignKeys?: boolean } = {}) {
    this.sqlite = new DatabaseSync(":memory:", { enableForeignKeyConstraints: foreignKeys });
  }

  prepare(sql: string): SqliteStatement {
    return new SqliteStatement(this.sqlite, sql);
  }

  /** Runs the statements in one transaction, as D1 does. */
  async batch(statements: SqliteStatement[]) {
    this.sqlite.exec("BEGIN");
    try {
      const results = statements.map((statement) => statement.execute());
      this.sqlite.exec("COMMIT");
      return results;
    } catch (error) {
      this.sqlite.exec("ROLLBACK");
      throw error;
    }
  }

  /** Applies every migration in order, then the dev seed when asked. */
  migrate({ seed = false }: { seed?: boolean } = {}): this {
    const directory = new URL("migrations/", ROOT);
    for (const file of readdirSync(directory).filter((name) => name.endsWith(".sql")).sort()) {
      this.sqlite.exec(readFileSync(new URL(file, directory), "utf8"));
    }
    if (seed) this.sqlite.exec(readFileSync(new URL("scripts/seed-dev.sql", ROOT), "utf8"));
    return this;
  }

  /**
   * The D1 binding view of this database. The cast is confined to tests: the class implements the
   * subset of D1Database the app calls, not the whole interface.
   */
  binding(): D1Database {
    return this as unknown as D1Database;
  }
}

/** An in-memory recordings bucket holding only keys, enough for deletion paths. */
export class MemoryBucket {
  readonly keys: Set<string>;

  constructor(keys: string[] = []) {
    this.keys = new Set(keys);
  }

  async delete(keys: string | string[]): Promise<void> {
    for (const key of Array.isArray(keys) ? keys : [keys]) this.keys.delete(key);
  }

  async list(options: { prefix?: string; cursor?: string } = {}) {
    const objects = [...this.keys].filter((key) => key.startsWith(options.prefix ?? "")).sort().map((key) => ({ key }));
    return { objects, truncated: false as const, delimitedPrefixes: [] as string[] };
  }

  /** The R2 binding view; the cast is confined to tests, which only list and delete. */
  binding(): Pick<R2Bucket, "delete" | "list"> {
    return this as unknown as Pick<R2Bucket, "delete" | "list">;
  }
}

/**
 * A migrated database without the dev seed and without foreign keys, for tests that write only the rows
 * a query reads (a recording without its user or plan): the D1 binding view and the SQLite handle that
 * sets those rows up.
 */
export function migratedTestDatabase(): { db: D1Database; sqlite: DatabaseSync } {
  const database = new SqliteD1({ foreignKeys: false }).migrate();
  return { db: database.binding(), sqlite: database.sqlite };
}

import pg, { type PoolClient } from "pg";
export class OnlineDatabase {
  readonly pool: pg.Pool;
  constructor(url: string, options: pg.PoolConfig = {}) {
    this.pool = new pg.Pool({ connectionString: url, max: 12, ...options });
  }
  async migrate() {
    await this.pool.query(
      "CREATE TABLE IF NOT EXISTS online_schema(version integer PRIMARY KEY CHECK(version=1))",
    );
    const meta = await this.pool.query("SELECT version FROM online_schema");
    if (meta.rows.some((r) => r.version !== 1))
      throw new Error(
        "Schema online mới hơn hoặc không được hỗ trợ; chưa thay đổi dữ liệu.",
      );
    await this.pool.query(`
 CREATE TABLE IF NOT EXISTS online_schema(version integer PRIMARY KEY CHECK(version=1));
 INSERT INTO online_schema VALUES(1) ON CONFLICT DO NOTHING;
 CREATE TABLE IF NOT EXISTS online_users(id uuid PRIMARY KEY,email text NOT NULL UNIQUE,display_name text NOT NULL,password_hash text NOT NULL,verified boolean NOT NULL DEFAULT false,created_at bigint NOT NULL);
 CREATE TABLE IF NOT EXISTS online_sessions(hash text PRIMARY KEY,user_id uuid NOT NULL REFERENCES online_users ON DELETE CASCADE,expires_at bigint NOT NULL);
 CREATE INDEX IF NOT EXISTS online_sessions_user ON online_sessions(user_id);
 CREATE TABLE IF NOT EXISTS online_tokens(hash text PRIMARY KEY,user_id uuid NOT NULL REFERENCES online_users ON DELETE CASCADE,kind text NOT NULL CHECK(kind IN ('verify','reset')),expires_at bigint NOT NULL,used boolean NOT NULL DEFAULT false);
 CREATE TABLE IF NOT EXISTS online_mail(id uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES online_users ON DELETE CASCADE,kind text NOT NULL,url text NOT NULL,created_at bigint NOT NULL,expires_at bigint NOT NULL,delivered boolean NOT NULL DEFAULT false);
 CREATE TABLE IF NOT EXISTS online_clubs(user_id uuid PRIMARY KEY REFERENCES online_users ON DELETE CASCADE,career jsonb NOT NULL,revision integer NOT NULL CHECK(revision>0));
 CREATE TABLE IF NOT EXISTS online_commands(user_id uuid NOT NULL REFERENCES online_users ON DELETE CASCADE,id uuid NOT NULL,fingerprint text NOT NULL,PRIMARY KEY(user_id,id));
 CREATE TABLE IF NOT EXISTS online_rooms(id uuid PRIMARY KEY,code text NOT NULL UNIQUE,active boolean NOT NULL,payload jsonb NOT NULL);
 CREATE INDEX IF NOT EXISTS online_rooms_active ON online_rooms(active);
 CREATE TABLE IF NOT EXISTS online_seats(user_id uuid PRIMARY KEY REFERENCES online_clubs(user_id),room_id uuid NOT NULL REFERENCES online_rooms ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS online_history(room_id uuid NOT NULL REFERENCES online_rooms,user_id uuid NOT NULL REFERENCES online_users,opponent text NOT NULL,side integer NOT NULL,score jsonb NOT NULL,finished_at bigint NOT NULL,PRIMARY KEY(room_id,user_id));
 CREATE TABLE IF NOT EXISTS online_limits(key text PRIMARY KEY,started_at bigint NOT NULL,count integer NOT NULL);
 `);
  }
  /** A short cross-process lock serializes gameplay writes in the first release. */
  async transaction<T>(
    fn: (db: PoolClient) => Promise<T>,
    gameLock = true,
  ): Promise<T> {
    const db = await this.pool.connect();
    try {
      await db.query("BEGIN");
      await db.query("SET LOCAL statement_timeout = 10000");
      if (gameLock) await db.query("SELECT pg_advisory_xact_lock(192076, 1)");
      const result = await fn(db);
      await db.query("COMMIT");
      return result;
    } catch (e) {
      await db.query("ROLLBACK");
      throw e;
    } finally {
      db.release();
    }
  }
  async close() {
    await this.pool.end();
  }
}

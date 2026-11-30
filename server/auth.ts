import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import type { Account } from "../src/online/types";
import type { ServerConfig } from "./config";
import { OnlineDatabase } from "./database";
import {
  ApiError,
  digest,
  email,
  hashPassword,
  matchesPassword,
  password,
  text,
  token,
} from "./security";
interface UserRow {
  id: string;
  email: string;
  display_name: string;
  password_hash: string;
  verified: boolean;
}
export const account = (u: UserRow): Account => ({
  id: u.id,
  email: u.email,
  displayName: u.display_name,
  verified: u.verified,
});
export class AuthService {
  constructor(
    readonly db: OnlineDatabase,
    readonly cfg: ServerConfig,
    readonly now = () => Date.now(),
  ) {}
  async limit(key: string, max = 12, windowMs = 60000) {
    await this.db.transaction(async (db) => {
      const now = this.now();
      const r = await db.query("SELECT * FROM online_limits WHERE key=$1", [
        digest(key),
      ]);
      const old = r.rows[0],
        fresh = !old || now - Number(old.started_at) >= windowMs,
        count = fresh ? 1 : old.count + 1;
      if (count > max)
        throw new ApiError(429, "Thao tác quá nhanh. Vui lòng thử lại sau.");
      await db.query(
        "INSERT INTO online_limits VALUES($1,$2,$3) ON CONFLICT(key) DO UPDATE SET started_at=$2,count=$3",
        [digest(key), fresh ? now : old.started_at, count],
      );
    });
  }
  async user(session?: string): Promise<Account | null> {
    if (!session || !/^[a-f0-9]{64}$/.test(session)) return null;
    const r = await this.db.pool.query(
      "SELECT u.* FROM online_users u JOIN online_sessions s ON u.id=s.user_id WHERE s.hash=$1 AND s.expires_at>$2",
      [digest(session), this.now()],
    );
    return r.rows[0] ? account(r.rows[0]) : null;
  }
  async session(db: PoolClient, id: string) {
    const value = token();
    await db.query("INSERT INTO online_sessions VALUES($1,$2,$3)", [
      digest(value),
      id,
      this.now() + 7 * 86400000,
    ]);
    return value;
  }
  async ticket(db: PoolClient, id: string, kind: "verify" | "reset") {
    const value = token(),
      expires = this.now() + (kind === "verify" ? 86400000 : 30 * 60000);
    await db.query(
      "UPDATE online_tokens SET used=true WHERE user_id=$1 AND kind=$2",
      [id, kind],
    );
    await db.query("INSERT INTO online_tokens VALUES($1,$2,$3,$4,false)", [
      digest(value),
      id,
      kind,
      expires,
    ]);
    const link = `${this.cfg.origin}/?${kind}=${value}#online`;
    await db.query("INSERT INTO online_mail VALUES($1,$2,$3,$4,$5,$6,false)", [
      randomUUID(),
      id,
      kind,
      link,
      this.now(),
      expires,
    ]);
  }
  async register(input: Record<string, unknown>) {
    const address = email(input.email),
      display = text(input.displayName, "Tên HLV", 2, 32),
      hash = await hashPassword(password(input.password));
    return this.db.transaction(async (db) => {
      if (
        (
          await db.query("SELECT id FROM online_users WHERE email=$1", [
            address,
          ])
        ).rowCount
      )
        throw new ApiError(
          409,
          "Email đã có tài khoản. Hãy đăng nhập hoặc đặt lại mật khẩu.",
        );
      const id = randomUUID();
      await db.query("INSERT INTO online_users VALUES($1,$2,$3,$4,false,$5)", [
        id,
        address,
        display,
        hash,
        this.now(),
      ]);
      await this.ticket(db, id, "verify");
      const session = await this.session(db, id);
      return {
        user: { id, email: address, displayName: display, verified: false },
        session,
      };
    });
  }
  async login(input: Record<string, unknown>) {
    const address = email(input.email),
      value = password(input.password),
      r = await this.db.pool.query(
        "SELECT * FROM online_users WHERE email=$1",
        [address],
      );
    const u = r.rows[0] as UserRow | undefined;
    const valid = await matchesPassword(
      value,
      u?.password_hash ?? "00000000000000000000000000000000:" + "0".repeat(128),
    );
    if (!u || !valid) throw new ApiError(401, "Email hoặc mật khẩu không đúng");
    return this.db.transaction(async (db) => {
      const current = (
        await db.query("SELECT * FROM online_users WHERE id=$1", [u.id])
      ).rows[0] as UserRow;
      if (current.password_hash !== u.password_hash)
        throw new ApiError(401, "Mật khẩu đã thay đổi. Hãy đăng nhập lại.");
      return { user: account(current), session: await this.session(db, u.id) };
    });
  }
  async logout(session?: string) {
    if (session)
      await this.db.pool.query("DELETE FROM online_sessions WHERE hash=$1", [
        digest(session),
      ]);
  }
  async requestReset(address: unknown) {
    const s = email(address);
    await this.db.transaction(async (db) => {
      const u = (
        await db.query("SELECT id FROM online_users WHERE email=$1", [s])
      ).rows[0];
      if (u) await this.ticket(db, u.id, "reset");
    });
  }
  async consume(raw: unknown, kind: "verify" | "reset", newPassword?: unknown) {
    const value = text(raw, "Liên kết", 64, 64),
      hash =
        kind === "reset"
          ? await hashPassword(password(newPassword))
          : undefined;
    return this.db.transaction(async (db) => {
      const row = (
        await db.query("SELECT * FROM online_tokens WHERE hash=$1 FOR UPDATE", [
          digest(value),
        ])
      ).rows[0];
      if (
        !row ||
        row.kind !== kind ||
        row.used ||
        Number(row.expires_at) <= this.now()
      )
        throw new ApiError(
          400,
          "Liên kết không hợp lệ, đã dùng hoặc đã hết hạn",
        );
      await db.query(
        "UPDATE online_tokens SET used=true WHERE user_id=$1 AND kind=$2",
        [row.user_id, kind],
      );
      if (kind === "verify")
        await db.query("UPDATE online_users SET verified=true WHERE id=$1", [
          row.user_id,
        ]);
      else {
        await db.query("UPDATE online_users SET password_hash=$1 WHERE id=$2", [
          hash,
          row.user_id,
        ]);
        await db.query("DELETE FROM online_sessions WHERE user_id=$1", [
          row.user_id,
        ]);
      }
    });
  }
  async resend(user: Account) {
    if (!user.verified)
      await this.db.transaction((db) => this.ticket(db, user.id, "verify"));
  }
  async profile(user: Account, name: unknown) {
    await this.db.pool.query(
      "UPDATE online_users SET display_name=$1 WHERE id=$2",
      [text(name, "Tên HLV", 2, 32), user.id],
    );
  }
  async mailbox(user: Account) {
    if (this.cfg.production || this.cfg.mailMode !== "local")
      throw new ApiError(404, "Không có hộp thư thử nghiệm");
    return (
      await this.db.pool.query(
        "SELECT kind,url,created_at FROM online_mail WHERE user_id=$1 AND expires_at>$2 ORDER BY created_at DESC LIMIT 10",
        [user.id, this.now()],
      )
    ).rows;
  }
}

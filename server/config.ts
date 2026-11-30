import { readFileSync } from "node:fs";
try {
  for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z][A-Z0-9_]*)=(.*)$/);
    if (m && process.env[m[1]] === undefined)
      process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
} catch (e) {
  if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
}
export interface ServerConfig {
  databaseUrl: string;
  origin: string;
  host: string;
  port: number;
  production: boolean;
  mailMode: "local" | "smtp";
  smtpUrl?: string;
  mailFrom: string;
  tickMs: number;
  halftimeMs: number;
  roomTtlMs: number;
}
export function config(): ServerConfig {
  const production = process.env.NODE_ENV === "production";
  const c: ServerConfig = {
    databaseUrl:
      process.env.DATABASE_URL ??
      "postgres://goal:goal_local_only@127.0.0.1:54329/goal",
    origin: process.env.APP_ORIGIN ?? "http://127.0.0.1:5173",
    host: process.env.API_HOST ?? "127.0.0.1",
    port: Number(process.env.API_PORT ?? 3131),
    production,
    mailMode: process.env.MAIL_MODE === "smtp" ? "smtp" : "local",
    smtpUrl: process.env.SMTP_URL,
    mailFrom: process.env.MAIL_FROM ?? "Cau Truong <noreply@localhost>",
    tickMs: 750,
    halftimeMs: 60000,
    roomTtlMs: 15 * 60000,
  };
  c.origin = new URL(c.origin).origin;
  if (c.mailMode === "smtp" && !c.smtpUrl)
    throw new Error("MAIL_MODE=smtp cần SMTP_URL.");
  if (
    production &&
    (!c.origin.startsWith("https://") ||
      c.mailMode !== "smtp" ||
      !c.smtpUrl ||
      !process.env.MAIL_FROM)
  )
    throw new Error(
      "Production cần APP_ORIGIN HTTPS, MAIL_MODE=smtp, SMTP_URL và MAIL_FROM.",
    );
  if (
    !production &&
    (!["127.0.0.1", "localhost", "::1"].includes(c.host) ||
      !["127.0.0.1", "localhost", "[::1]"].includes(new URL(c.origin).hostname))
  )
    throw new Error(
      "Cấu hình local chỉ được bind localhost; cấu hình production trước khi mở mạng.",
    );
  if (!Number.isInteger(c.port) || c.port < 0 || c.port > 65535)
    throw new Error("API_PORT không hợp lệ");
  return c;
}

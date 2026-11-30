import nodemailer from "nodemailer";
import type { OnlineDatabase } from "./database";
import type { ServerConfig } from "./config";
export function mailWorker(db: OnlineDatabase, cfg: ServerConfig) {
  const transport =
    cfg.mailMode === "smtp"
      ? nodemailer.createTransport(
          {
            url: cfg.smtpUrl!,
            disableFileAccess: true,
            disableUrlAccess: true,
            requireTLS: cfg.production,
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 15000,
          },
          { from: cfg.mailFrom },
        )
      : undefined;
  let busy = false;
  return async () => {
    if (busy || !transport) return;
    busy = true;
    try {
      await db.transaction(async (client) => {
        const rows = await client.query(
          "SELECT m.*,u.email FROM online_mail m JOIN online_users u ON u.id=m.user_id WHERE delivered=false AND expires_at>$1 ORDER BY created_at LIMIT 10 FOR UPDATE OF m SKIP LOCKED",
          [Date.now()],
        );
        for (const row of rows.rows) {
          await transport.sendMail({
            to: { address: row.email, name: "" },
            subject:
              row.kind === "verify"
                ? "Xác nhận tài khoản Cầu Trường"
                : "Đặt lại mật khẩu Cầu Trường",
            text: `${row.kind === "verify" ? "Xác nhận email" : "Đặt lại mật khẩu"} bằng liên kết sau:\n${row.url}\nNếu không yêu cầu, hãy bỏ qua email này.`,
            envelope: {
              from: cfg.mailFrom.match(/<([^>]+)>/)?.[1] ?? cfg.mailFrom,
              to: [row.email],
            },
          });
          await client.query(
            "UPDATE online_mail SET delivered=true,url=$1 WHERE id=$2",
            ["", row.id],
          );
        }
      }, false);
    } catch {
      console.error(
        "Gửi email chưa thành công; hàng đợi sẽ thử lại. Kiểm tra cấu hình SMTP.",
      );
    } finally {
      busy = false;
    }
  };
}

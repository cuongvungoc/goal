import { config } from "./config";
import { OnlineDatabase } from "./database";
import { createApi } from "./http";
const cfg = config(),
  db = new OnlineDatabase(cfg.databaseUrl);
try {
  await db.migrate();
} catch {
  console.error(
    "Không kết nối được PostgreSQL. Chạy npm run db:up và kiểm tra DATABASE_URL.",
  );
  await db.close();
  process.exit(1);
}
const api = createApi(db, cfg);
api.server.on("error", async () => {
  console.error("Không mở được cổng API. Kiểm tra API_PORT.");
  await api.close();
  await db.close();
  process.exit(1);
});
api.server.listen(cfg.port, cfg.host, () =>
  console.log(
    `Cầu Trường API http://${cfg.host}:${cfg.port} · email ${cfg.mailMode}`,
  ),
);
let closing = false;
async function close() {
  if (closing) return;
  closing = true;
  await api.close();
  await db.close();
  process.exit(0);
}
process.on("SIGINT", () => void close());
process.on("SIGTERM", () => void close());

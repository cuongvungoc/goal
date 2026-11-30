import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { AuthService } from "./auth";
import { GameServer } from "./game";
import { OnlineDatabase } from "./database";
import type { ServerConfig } from "./config";
import { ApiError, object, text, uuid } from "./security";
import { mailWorker } from "./mail";
const cookie = (req: IncomingMessage) =>
  req.headers.cookie
    ?.split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("goal_session="))
    ?.slice(13);
function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(body));
}
async function body(req: IncomingMessage) {
  if (!req.headers["content-type"]?.startsWith("application/json"))
    throw new ApiError(415, "Cần gửi JSON");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 32768) throw new ApiError(413, "Lệnh quá lớn");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new ApiError(400, "JSON không hợp lệ");
  }
}
export function createApi(
  db: OnlineDatabase,
  cfg: ServerConfig,
  services?: { auth: AuthService; game: GameServer; schedule?: boolean },
) {
  const auth = services?.auth ?? new AuthService(db, cfg),
    game = services?.game ?? new GameServer(db, cfg),
    streams = new Set<ServerResponse>(),
    streamCounts = new Map<string, number>();
  const setCookie = (res: ServerResponse, session: string) =>
    res.setHeader(
      "Set-Cookie",
      `goal_session=${session}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${session ? 7 * 86400 : 0}${cfg.production ? "; Secure" : ""}`,
    );
  const server = createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Frame-Options", "DENY");
    try {
      const url = new URL(req.url ?? "/", cfg.origin),
        path = url.pathname,
        method = req.method ?? "GET";
      if (!path.startsWith("/api/")) {
        if (method !== "GET") throw new ApiError(404, "Không tìm thấy");
        const base = resolve("dist"),
          file = resolve(base, `.${decodeURIComponent(path)}`);
        if (!file.startsWith(base + "/") && file !== base)
          throw new ApiError(404, "Không tìm thấy");
        let target = file;
        try {
          if ((await stat(target)).isDirectory())
            target = resolve(base, "index.html");
        } catch {
          target = resolve(base, "index.html");
        }
        const data = await readFile(target);
        const mime: Record<string, string> = {
          ".html": "text/html; charset=utf-8",
          ".js": "text/javascript; charset=utf-8",
          ".css": "text/css; charset=utf-8",
          ".svg": "image/svg+xml",
          ".png": "image/png",
        };
        res.writeHead(200, {
          "Content-Type": mime[extname(target)] ?? "application/octet-stream",
        });
        res.end(data);
        return;
      }
      if (req.headers.origin && req.headers.origin !== cfg.origin)
        throw new ApiError(403, "Nguồn yêu cầu không được phép");
      if (method === "POST" && req.headers.origin !== cfg.origin)
        throw new ApiError(403, "Thiếu xác nhận nguồn yêu cầu");
      if (path === "/api/health" && method === "GET") {
        await db.pool.query("SELECT 1");
        json(res, 200, { ok: true });
        return;
      }
      const session = cookie(req),
        user = await auth.user(session);
      if (path === "/api/me" && method === "GET") {
        json(res, 200, await game.state(user));
        return;
      }
      if (path.startsWith("/api/auth/") && method === "POST") {
        if (
          ![
            "register",
            "login",
            "logout",
            "forgot",
            "reset",
            "verify",
            "resend",
          ].includes(path.slice(10))
        )
          throw new ApiError(404, "Không tìm thấy");
        const v = object(await body(req), [
          "email",
          "password",
          "displayName",
          "token",
        ]);
        await auth.limit(
          `auth:${path}:${req.socket.remoteAddress}`,
          path.endsWith("login") ? 30 : 20,
        );
        if (v.email)
          await auth.limit(
            `identity:${path}:${String(v.email).toLowerCase()}`,
            12,
          );
        if (path === "/api/auth/register") {
          object(v, ["email", "password", "displayName"]);
          const r = await auth.register(v);
          if (session) await auth.logout(session);
          setCookie(res, r.session);
          json(res, 201, { user: r.user });
          return;
        }
        if (path === "/api/auth/login") {
          object(v, ["email", "password"]);
          const r = await auth.login(v);
          if (session) await auth.logout(session);
          setCookie(res, r.session);
          json(res, 200, { user: r.user });
          return;
        }
        if (path === "/api/auth/logout") {
          await auth.logout(session);
          setCookie(res, "");
          json(res, 200, { ok: true });
          return;
        }
        if (path === "/api/auth/forgot") {
          object(v, ["email"]);
          await auth.requestReset(v.email);
          json(res, 200, {
            message:
              "Nếu email đã đăng ký, liên kết đặt lại mật khẩu sẽ được gửi.",
          });
          return;
        }
        if (path === "/api/auth/reset") {
          object(v, ["token", "password"]);
          await auth.consume(v.token, "reset", v.password);
          setCookie(res, "");
          json(res, 200, {
            message: "Đã đổi mật khẩu. Hãy đăng nhập lại trên các thiết bị.",
          });
          return;
        }
        if (path === "/api/auth/verify") {
          object(v, ["token"]);
          await auth.consume(v.token, "verify");
          json(res, 200, { message: "Đã xác nhận email." });
          return;
        }
        if (path === "/api/auth/resend") {
          object(v, []);
          if (!user) throw new ApiError(401, "Hãy đăng nhập");
          await auth.resend(user);
          json(res, 200, { ok: true });
          return;
        }
        throw new ApiError(404, "Không tìm thấy");
      }
      if (!user)
        throw new ApiError(
          401,
          "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.",
        );
      if (path === "/api/dev/mail" && method === "GET") {
        json(res, 200, { messages: await auth.mailbox(user) });
        return;
      }
      if (path === "/api/events" && method === "GET") {
        const id = uuid(url.searchParams.get("room"));
        await game.view(user, id);
        if ((streamCounts.get(user.id) ?? 0) >= 4)
          throw new ApiError(429, "Đã mở quá nhiều kết nối trận");
        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-store",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no",
        });
        res.write("retry: 1000\n\n");
        streams.add(res);
        streamCounts.set(user.id, (streamCounts.get(user.id) ?? 0) + 1);
        let revision = -1,
          busy = false,
          closed = false;
        const send = async () => {
          if (busy || closed) return;
          busy = true;
          try {
            if (!(await auth.user(session))) {
              res.write("event: auth\ndata: {}\n\n");
              res.end();
              return;
            }
            const room = await game.view(user, id);
            const payload =
              room.revision === revision
                ? ": keepalive\n\n"
                : `id: ${room.revision}\nevent: room\ndata: ${JSON.stringify(room)}\n\n`;
            revision = room.revision;
            if (!res.write(payload)) res.destroy();
          } catch {
            res.end();
          } finally {
            busy = false;
          }
        };
        const timer = setInterval(() => void send(), 500);
        const close = () => {
          if (closed) return;
          closed = true;
          clearInterval(timer);
          streams.delete(res);
          const count = (streamCounts.get(user.id) ?? 1) - 1;
          if (count > 0) streamCounts.set(user.id, count);
          else streamCounts.delete(user.id);
        };
        res.on("close", close);
        await send();
        return;
      }
      if (path.startsWith("/api/rooms/") && method === "GET") {
        json(res, 200, await game.view(user, path.slice("/api/rooms/".length)));
        return;
      }
      if (method !== "POST") throw new ApiError(404, "Không tìm thấy");
      await auth.limit(`action:${user.id}`, 600);
      const v = await body(req);
      if (path === "/api/profile") {
        const p = object(v, ["displayName"]);
        await auth.profile(user, p.displayName);
        json(res, 200, await game.state(await auth.user(session)));
        return;
      }
      if (path === "/api/club") {
        const p = object(v, ["name"]);
        await game.createClub(user, p.name);
      } else if (path === "/api/club/command") await game.command(user, v);
      else if (path === "/api/rooms") {
        object(v, []);
        json(res, 201, { roomId: await game.createRoom(user) });
        return;
      } else if (path === "/api/rooms/join") {
        const p = object(v, ["code"]);
        await auth.limit(`join:${user.id}`, 20);
        json(res, 200, { roomId: await game.joinRoom(user, p.code) });
        return;
      } else if (path.startsWith("/api/rooms/")) {
        const id = path.slice("/api/rooms/".length);
        await game.roomAction(user, id, v);
        json(
          res,
          200,
          (v as { type: string }).type === "LEAVE"
            ? { left: true }
            : await game.view(user, id),
        );
        return;
      } else throw new ApiError(404, "Không tìm thấy");
      json(res, 200, await game.state(user));
    } catch (e) {
      const error = e as Error;
      if (res.headersSent) {
        res.end();
        return;
      }
      if (error instanceof ApiError)
        json(res, error.status, { error: error.message });
      else {
        console.error("API error:", error.name);
        json(res, 500, {
          error:
            "Máy chủ chưa xử lý được yêu cầu. Dữ liệu chưa xác nhận sẽ không được áp dụng.",
        });
      }
    }
  });
  let pumping = false;
  const pump = async () => {
    if (pumping) return;
    pumping = true;
    try {
      await game.pump();
    } catch (e) {
      console.error("Chưa cập nhật được trận:", (e as Error).name);
    } finally {
      pumping = false;
    }
  };
  const mail = mailWorker(db, cfg),
    clock =
      services?.schedule === false
        ? undefined
        : setInterval(() => void pump(), 250),
    mailClock =
      services?.schedule === false
        ? undefined
        : setInterval(() => void mail(), 5000);
  return {
    server,
    auth,
    game,
    async close() {
      clearInterval(clock);
      clearInterval(mailClock);
      for (const res of streams) res.end();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      while (pumping) await new Promise((resolve) => setTimeout(resolve, 10));
    },
  };
}

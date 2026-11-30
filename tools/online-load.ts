import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import pg from "pg";
import { config } from "../server/config";
import { OnlineDatabase } from "../server/database";
import { createApi } from "../server/http";
import { defaultPlan } from "../src/engine/match";
import type { RoomView, OnlineState } from "../src/online/types";
const cfg = { ...config(), tickMs: 50, halftimeMs: 3000 },
  schema = `load_online_${randomUUID().replaceAll("-", "")}`;
const admin = new pg.Pool({ connectionString: cfg.databaseUrl }),
  latencies: number[] = [],
  controllers: AbortController[] = [],
  readers: Promise<void>[] = [];
let messages = 0,
  base = "";
await admin.query(`CREATE SCHEMA ${schema}`);
const db = new OnlineDatabase(cfg.databaseUrl, {
  options: `-c search_path=${schema}`,
});
await db.migrate();
const api = createApi(db, cfg);
await new Promise<void>((r) => api.server.listen(0, "127.0.0.1", r));
base = `http://127.0.0.1:${(api.server.address() as { port: number }).port}`;
cfg.origin = base;
async function call<T>(
  path: string,
  cookie = "",
  input?: unknown,
): Promise<{ data: T; cookie: string }> {
  const started = performance.now(),
    response = await fetch(base + path, {
      method: input === undefined ? "GET" : "POST",
      headers: {
        Origin: base,
        ...(cookie ? { Cookie: cookie } : {}),
        ...(input === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: input === undefined ? undefined : JSON.stringify(input),
    });
  const data = await response.json();
  latencies.push(performance.now() - started);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return {
    data: data as T,
    cookie: response.headers.get("set-cookie")?.split(";")[0] ?? cookie,
  };
}
interface Client {
  cookie: string;
  before: unknown;
  roomId: string;
}
const clients: Client[] = [];
const roomIds: string[] = [];
try {
  const setup = performance.now();
  for (let i = 0; i < 20; i++) {
    const user = await call("/api/auth/register", "", {
        email: `load-${randomUUID()}@example.test`,
        displayName: `HLV tải ${i}`,
        password: "LoadFootball!12345",
      }),
      mail = await call<{ messages: { url: string }[] }>(
        "/api/dev/mail",
        user.cookie,
      );
    await call("/api/auth/verify", user.cookie, {
      token: new URL(mail.data.messages[0].url).searchParams.get("verify"),
    });
    const club = await call<OnlineState>("/api/club", user.cookie, {
      name: `Đội thử tải ${i}`,
    });
    clients.push({ cookie: user.cookie, before: club.data.club, roomId: "" });
  }
  for (let i = 0; i < 10; i++) {
    const a = clients[i * 2],
      b = clients[i * 2 + 1],
      created = await call<{ roomId: string }>("/api/rooms", a.cookie, {}),
      id = created.data.roomId,
      room = await call<RoomView>(`/api/rooms/${id}`, a.cookie);
    a.roomId = id;
    b.roomId = id;
    roomIds.push(id);
    await call("/api/rooms/join", b.cookie, { code: room.data.code });
  }
  const setupMs = performance.now() - setup,
    start = performance.now();
  for (const c of clients) {
    const controller = new AbortController();
    controllers.push(controller);
    const response = await fetch(`${base}/api/events?room=${c.roomId}`, {
      headers: { Cookie: c.cookie },
      signal: controller.signal,
    });
    readers.push(
      (async () => {
        try {
          const reader = response.body!.getReader();
          let buffer = "";
          for (;;) {
            const part = await reader.read();
            if (part.done) break;
            buffer += new TextDecoder().decode(part.value);
            let index;
            while ((index = buffer.indexOf("\n\n")) >= 0) {
              const event = buffer.slice(0, index);
              buffer = buffer.slice(index + 2);
              if (event.includes("event: room")) {
                JSON.parse(event.split("data: ")[1]);
                messages++;
              }
            }
          }
        } catch (e) {
          if ((e as Error).name !== "AbortError") throw e;
        }
      })(),
    );
  }
  await Promise.all(
    clients.map((c) =>
      call(`/api/rooms/${c.roomId}`, c.cookie, { type: "READY", ready: true }),
    ),
  );
  const planned = new Set<string>();
  let finished = 0;
  while (performance.now() - start < 20000) {
    const states = await Promise.all(
      clients.map((c) => call<RoomView>(`/api/rooms/${c.roomId}`, c.cookie)),
    );
    finished = states.filter((r) => r.data.phase === "COMPLETED").length;
    if (finished === 20) break;
    for (let i = 0; i < 10; i++) {
      const r = states[i * 2].data;
      if (r.phase === "HALFTIME" && !planned.has(r.id)) {
        planned.add(r.id);
        await Promise.all(
          [0, 1].map((side) =>
            call(`/api/rooms/${r.id}`, clients[i * 2 + side].cookie, {
              type: "PLAN",
              plan: defaultPlan(r.session!.teams[side]),
            }),
          ),
        );
      }
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  if (finished !== 20) throw new Error("Không hoàn tất đủ 10 phòng");
  const final = await Promise.all(
    clients.map((c) => call<RoomView>(`/api/rooms/${c.roomId}`, c.cookie)),
  );
  for (let i = 0; i < 10; i++)
    if (
      JSON.stringify(final[2 * i].data.session) !==
      JSON.stringify(final[2 * i + 1].data.session)
    )
      throw new Error("Hai phía khác kết quả");
  for (const [i, c] of clients.entries()) {
    const state = await call<OnlineState>("/api/me", c.cookie);
    if (
      JSON.stringify(state.data.club) !== JSON.stringify(c.before) ||
      state.data.history.length !== 1 ||
      state.data.activeRoom
    )
      throw new Error(`Sai quyết toán CLB ${i}`);
  }
  const count = Number(
    (await db.pool.query("SELECT count(*) FROM online_history")).rows[0].count,
  );
  if (count !== 20) throw new Error("Lịch sử bị thiếu hoặc trùng");
  latencies.sort((a, b) => a - b);
  const percentile = (p: number) =>
    Math.round(
      latencies[
        Math.min(latencies.length - 1, Math.floor(latencies.length * p))
      ] * 100,
    ) / 100;
  const report = {
    date: new Date().toISOString(),
    node: process.version,
    rooms: 10,
    players: 20,
    ticks: 90,
    totalSimulatedTicks: 900,
    tickMs: cfg.tickMs,
    halftimeMs: cfg.halftimeMs,
    setupMs: Math.round(setupMs),
    runMs: Math.round(performance.now() - start),
    httpRequests: latencies.length,
    httpP50Ms: percentile(0.5),
    httpP95Ms: percentile(0.95),
    sseSnapshots: messages,
    historyRecords: count,
    failures: 0,
    careerUnchanged: true,
    bothSidesIdentical: true,
    scope:
      "Single API process + local PostgreSQL Docker, accelerated clock 50ms; not a production capacity claim.",
  };
  await writeFile(
    "docs/reports/online-load.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report, null, 2));
} finally {
  for (const c of controllers) c.abort();
  await Promise.allSettled(readers);
  await api.close();
  await db.close();
  await admin.query(`DROP SCHEMA ${schema} CASCADE`);
  await admin.end();
}

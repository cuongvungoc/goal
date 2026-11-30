import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import pg from "pg";
import { config } from "../server/config";
import type { RoomView } from "../src/online/types";
const schema = `restart_online_${randomUUID().replaceAll("-", "")}`;
const admin = new pg.Pool({ connectionString: config().databaseUrl });
const probe = createServer();
await new Promise<void>((r) => probe.listen(0, "127.0.0.1", r));
const port = (probe.address() as { port: number }).port;
await new Promise<void>((r) => probe.close(() => r()));
const base = `http://127.0.0.1:${port}`,
  connection = new URL(config().databaseUrl);
connection.searchParams.set("options", `-c search_path=${schema}`);
await admin.query(`CREATE SCHEMA ${schema}`);
let child: ChildProcess | undefined;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function launch() {
  child = spawn(process.execPath, ["--import", "tsx", "server/main.ts"], {
    env: {
      ...process.env,
      DATABASE_URL: connection.href,
      API_PORT: String(port),
      API_HOST: "127.0.0.1",
      APP_ORIGIN: base,
      NODE_ENV: "development",
      MAIL_MODE: "local",
    },
    stdio: "pipe",
  });
  // Drain output; credentials and verification links are never recorded in the report.
  child.stdout!.resume();
  child.stderr!.resume();
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null)
      throw new Error("API process exited before readiness");
    try {
      if ((await fetch(base + "/api/health")).ok) return;
    } catch {}
    await pause(100);
  }
  throw new Error("API startup timeout");
}
async function stop() {
  if (!child || child.exitCode !== null) return;
  const current = child;
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      current.kill("SIGKILL");
      reject(new Error("Shutdown timeout"));
    }, 10000);
    current.once("exit", () => {
      clearTimeout(timeout);
      resolve();
    });
    current.kill("SIGTERM");
  });
}
async function call<T>(path: string, cookie = "", data?: unknown) {
  const response = await fetch(base + path, {
    method: data === undefined ? "GET" : "POST",
    headers: {
      Origin: base,
      ...(cookie ? { Cookie: cookie } : {}),
      ...(data === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const body = await response.json();
  assert.equal(response.ok, true, `${path}: ${response.status}`);
  return {
    body: body as T,
    cookie: response.headers.get("set-cookie")?.split(";")[0] ?? cookie,
  };
}
try {
  await launch();
  const cookies: string[] = [];
  for (let i = 0; i < 2; i++) {
    const user = await call("/api/auth/register", "", {
      email: `restart-${randomUUID()}@example.test`,
      password: "RestartFootball!12345",
      displayName: `HLV ${i}`,
    });
    cookies.push(user.cookie);
    const mail = await call<{ messages: { url: string }[] }>(
      "/api/dev/mail",
      user.cookie,
    );
    await call("/api/auth/verify", user.cookie, {
      token: new URL(mail.body.messages[0].url).searchParams.get("verify"),
    });
    await call("/api/club", user.cookie, { name: `Đội phục hồi ${i}` });
  }
  const created = await call<{ roomId: string }>("/api/rooms", cookies[0], {}),
    id = created.body.roomId;
  const room = await call<RoomView>(`/api/rooms/${id}`, cookies[0]);
  await call("/api/rooms/join", cookies[1], { code: room.body.code });
  await Promise.all(
    cookies.map((cookie) =>
      call(`/api/rooms/${id}`, cookie, { type: "READY", ready: true }),
    ),
  );
  await pause(3200);
  const before = (await call<RoomView>(`/api/rooms/${id}`, cookies[0])).body;
  assert.ok(before.session && before.session.tick >= 3);
  await stop();
  const saved = (
    await admin.query(
      `SELECT payload FROM ${schema}.online_rooms WHERE id=$1`,
      [id],
    )
  ).rows[0].payload;
  await pause(1600);
  await launch();
  await pause(1000);
  const after = (await call<RoomView>(`/api/rooms/${id}`, cookies[1])).body;
  const restored = (
    await admin.query(
      `SELECT payload FROM ${schema}.online_rooms WHERE id=$1`,
      [id],
    )
  ).rows[0].payload;
  assert.equal(after.id, before.id);
  assert.equal(after.phase, "STARTED");
  assert.ok(after.session!.tick > saved.session.tick);
  assert.deepEqual(
    after.session!.events.slice(0, before.session.events.length),
    before.session.events,
  );
  assert.deepEqual(restored.session.initial, saved.session.initial);
  assert.equal(restored.session.seed, saved.session.seed);
  const report = {
    date: new Date().toISOString(),
    node: process.version,
    processRestarts: 1,
    tickBeforeStop: saved.session.tick,
    tickAfterRestart: after.session!.tick,
    sameMatch: true,
    sameSeed: true,
    sameInitialSnapshot: true,
    eventPrefixPreserved: true,
    sessionsSurvived: true,
    scope:
      "Two separate Node API processes; same isolated PostgreSQL schema; real 750ms clock. Halftime/deadline recovery covered separately in integration tests.",
  };
  await writeFile(
    "docs/reports/online-restart.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report, null, 2));
} finally {
  await stop();
  await admin.query(`DROP SCHEMA ${schema} CASCADE`);
  await admin.end();
}

import { beforeAll, afterAll, beforeEach, describe, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { mailWorker } from "../server/mail";
import pg from "pg";
import { OnlineDatabase } from "../server/database";
import { AuthService } from "../server/auth";
import { GameServer, resumePlayers } from "../server/game";
import { createApi } from "../server/http";
import { config } from "../server/config";
import { defaultPlan, advance } from "../src/engine/match";
import { clone } from "../src/domain/team";
import type { Account, RoomView, OnlineState } from "../src/online/types";
import type { MatchSession } from "../src/domain/types";
const schema = `test_online_${randomUUID().replaceAll("-", "")}`,
  url = process.env.TEST_DATABASE_URL ?? config().databaseUrl;
const admin = new pg.Pool({ connectionString: url });
let db: OnlineDatabase,
  api: ReturnType<typeof createApi>,
  auth: AuthService,
  game: GameServer,
  base = "",
  now = Date.now();
const cfg = { ...config(), tickMs: 25, halftimeMs: 60000, roomTtlMs: 900000 };
interface Client {
  cookie: string;
  user: Account;
}
async function request(
  path: string,
  input?: unknown,
  client?: Client,
  origin = base,
) {
  const response = await fetch(base + path, {
    method: input === undefined ? "GET" : "POST",
    headers: {
      Origin: origin,
      ...(input === undefined ? {} : { "Content-Type": "application/json" }),
      ...(client ? { Cookie: client.cookie } : {}),
    },
    body: input === undefined ? undefined : JSON.stringify(input),
  });
  const body = (await response.json()) as any;
  return { response, status: response.status, body };
}
async function register(verified = true) {
  const email = `${randomUUID()}@example.test`,
    r = await request("/api/auth/register", {
      email,
      password: "Football!12345",
      displayName: "HLV Kiểm Thử",
    });
  expect(r.status).toBe(201);
  const client = {
    cookie: r.response.headers.get("set-cookie")!.split(";")[0],
    user: r.body.user as Account,
  };
  if (verified) {
    const mail = await request("/api/dev/mail", undefined, client);
    const token = new URL(mail.body.messages[0].url).searchParams.get("verify");
    expect((await request("/api/auth/verify", { token }, client)).status).toBe(
      200,
    );
    client.user = (await request("/api/me", undefined, client)).body.user;
  }
  return client;
}
async function club(client: Client) {
  expect(
    (
      await request(
        "/api/club",
        { name: `CLB ${client.user.id.slice(0, 5)}` },
        client,
      )
    ).status,
  ).toBe(200);
}
async function state(client: Client): Promise<OnlineState> {
  return (await request("/api/me", undefined, client)).body;
}
async function command(
  client: Client,
  command: unknown,
  revision?: number,
  id = randomUUID(),
) {
  return request(
    "/api/club/command",
    { id, revision: revision ?? (await state(client)).club!.revision, command },
    client,
  );
}
async function pair() {
  const a = await register(),
    b = await register();
  await club(a);
  await club(b);
  const r = await request("/api/rooms", {}, a),
    id = r.body.roomId as string,
    view = await game.view(a.user, id);
  expect(
    (await request("/api/rooms/join", { code: view.code }, b)).status,
  ).toBe(200);
  return { a, b, id };
}
async function start() {
  const p = await pair();
  const replies = await Promise.all([
    request(`/api/rooms/${p.id}`, { type: "READY", ready: true }, p.a),
    request(`/api/rooms/${p.id}`, { type: "READY", ready: true }, p.b),
  ]);
  expect(replies.map((r) => r.status)).toEqual([200, 200]);
  return p;
}
async function record(id: string) {
  return (
    await db.pool.query("SELECT payload FROM online_rooms WHERE id=$1", [id])
  ).rows[0].payload;
}
async function half(p: Awaited<ReturnType<typeof start>>) {
  now += cfg.tickMs * 45;
  await game.pump();
  expect((await game.view(p.a.user, p.id)).phase).toBe("HALFTIME");
}
beforeAll(async () => {
  await admin.query(`CREATE SCHEMA ${schema}`);
  db = new OnlineDatabase(url, { options: `-c search_path=${schema}` });
  await db.migrate();
  auth = new AuthService(db, cfg, () => now);
  game = new GameServer(
    db,
    cfg,
    () => now,
    () => 1234567,
  );
  api = createApi(db, cfg, { auth, game, schedule: false });
  await new Promise<void>((resolve) =>
    api.server.listen(0, "127.0.0.1", resolve),
  );
  base = `http://127.0.0.1:${(api.server.address() as { port: number }).port}`;
  cfg.origin = base;
});
beforeEach(async () => {
  await db.pool.query(
    "TRUNCATE online_users,online_rooms,online_limits CASCADE",
  );
  now = Date.now();
});
afterAll(async () => {
  await api?.close();
  await db?.close();
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await admin.end();
});
describe("Tài khoản online — PostgreSQL và HTTP thật", () => {
  it("gửi hàng đợi qua SMTP thật ở localhost, không gửi lại thư đã đánh dấu", async () => {
    const received: string[] = [];
    const smtp = createServer((socket) => {
      socket.setEncoding("utf8");
      socket.write("220 localhost test SMTP\r\n");
      let buffer = "",
        data = false,
        message = "";
      socket.on("data", (chunk) => {
        buffer += chunk;
        let end: number;
        while ((end = buffer.indexOf("\r\n")) >= 0) {
          const line = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          if (data) {
            if (line === ".") {
              received.push(message);
              message = "";
              data = false;
              socket.write("250 queued\r\n");
            } else message += line + "\r\n";
          } else if (/^(EHLO|HELO)/.test(line))
            socket.write("250 localhost\r\n");
          else if (line === "DATA") {
            data = true;
            socket.write("354 send data\r\n");
          } else if (line === "QUIT") socket.end("221 bye\r\n");
          else socket.write("250 OK\r\n");
        }
      });
    });
    await new Promise<void>((resolve) => smtp.listen(0, "127.0.0.1", resolve));
    try {
      const a = await register(false);
      const send = mailWorker(db, {
        ...cfg,
        mailMode: "smtp",
        smtpUrl: `smtp://127.0.0.1:${(smtp.address() as { port: number }).port}`,
        mailFrom: "test@example.test",
      });
      await send();
      await send();
      expect(received).toHaveLength(1);
      expect(received[0]).toContain(a.user.email);
      expect(received[0]).toContain("verify=");
      expect(
        (await db.pool.query("SELECT delivered,url FROM online_mail")).rows,
      ).toEqual([{ delivered: true, url: "" }]);
    } finally {
      await new Promise<void>((resolve) => smtp.close(() => resolve()));
    }
  });
  it("hash mật khẩu, cookie HttpOnly, email một lần và chặn CLB trước xác nhận", async () => {
    const a = await register(false);
    expect(a.cookie).toMatch(/^goal_session=[a-f0-9]{64}$/);
    const login = await request("/api/auth/login", {
      email: a.user.email,
      password: "Football!12345",
    });
    expect(login.response.headers.get("set-cookie")).toContain("HttpOnly");
    expect(
      (await request("/api/club", { name: "Chưa xác nhận" }, a)).status,
    ).toBe(403);
    const u = (
      await db.pool.query(
        "SELECT password_hash FROM online_users WHERE id=$1",
        [a.user.id],
      )
    ).rows[0];
    expect(u.password_hash).not.toContain("Football");
    const m = (await request("/api/dev/mail", undefined, a)).body.messages[0],
      token = new URL(m.url).searchParams.get("verify");
    expect((await request("/api/auth/verify", { token }, a)).status).toBe(200);
    expect((await request("/api/auth/verify", { token }, a)).status).toBe(400);
    await club(a);
  });
  it("email duy nhất, mật khẩu sai và token hết hạn bị từ chối", async () => {
    const a = await register(false);
    expect(
      (
        await request("/api/auth/register", {
          email: a.user.email.toUpperCase(),
          password: "Football!12345",
          displayName: "Trùng",
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await request("/api/auth/login", {
          email: a.user.email,
          password: "Wrongpass123",
        })
      ).status,
    ).toBe(401);
    const token = new URL(
      (await request("/api/dev/mail", undefined, a)).body.messages[0].url,
    ).searchParams.get("verify");
    now += 86400001;
    expect((await request("/api/auth/verify", { token }, a)).status).toBe(400);
  });
  it("reset dùng một lần, thu hồi tất cả phiên và phản hồi quên mật khẩu không lộ tài khoản", async () => {
    const a = await register();
    const second = await request("/api/auth/login", {
      email: a.user.email,
      password: "Football!12345",
    });
    const b = {
      ...a,
      cookie: second.response.headers.get("set-cookie")!.split(";")[0],
    };
    const r = await request("/api/auth/forgot", { email: a.user.email }),
      unknown = await request("/api/auth/forgot", {
        email: "nobody@example.test",
      });
    expect(r.body).toEqual(unknown.body);
    const mail = await request("/api/dev/mail", undefined, a);
    const token = new URL(
      mail.body.messages.find((m: any) => m.kind === "reset").url,
    ).searchParams.get("reset");
    expect(
      (await request("/api/auth/reset", { token, password: "NewFootball!123" }))
        .status,
    ).toBe(200);
    expect((await state(a)).user).toBeNull();
    expect((await state(b)).user).toBeNull();
    expect(
      (
        await request("/api/auth/reset", {
          token,
          password: "OtherFootball!123",
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await request("/api/auth/login", {
          email: a.user.email,
          password: "Football!12345",
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await request("/api/auth/login", {
          email: a.user.email,
          password: "NewFootball!123",
        })
      ).status,
    ).toBe(200);
  });
  it("Origin, quyền sở hữu phòng và giới hạn yêu cầu được kiểm tra", async () => {
    const a = await register(),
      b = await register();
    await club(a);
    await club(b);
    expect(
      (await request("/api/rooms", {}, a, "https://evil.example")).status,
    ).toBe(403);
    expect((await request("/api/rooms", {})).status).toBe(401);
    const id = (await request("/api/rooms", {}, a)).body.roomId;
    expect((await request(`/api/rooms/${id}`, undefined, b)).status).toBe(403);
    expect(
      (await request("/api/dev/mail", undefined, b)).body.messages.every(
        (m: any) => !m.url.includes(a.user.id),
      ),
    ).toBe(true);
    for (let i = 0; i < 3; i++) await auth.limit("test-limit", 3);
    await expect(auth.limit("test-limit", 3)).rejects.toMatchObject({
      status: 429,
    });
  });
});
describe("CLB máy chủ", () => {
  it("chỉ một CLB, từ chối attrs/tiền/seed và import tùy ý", async () => {
    const a = await register();
    await club(a);
    expect((await request("/api/club", { name: "Thêm CLB" }, a)).status).toBe(
      409,
    );
    const before = await state(a),
      c = before.club!.career;
    expect(
      (await command(a, { type: "TEAM", team: { ...c.team, roster: [] } }))
        .status,
    ).toBe(400);
    expect(
      (
        await command(a, {
          type: "BEGIN",
          kind: "campaign",
          nodeId: 1,
          seed: 999,
        })
      ).status,
    ).toBe(400);
    expect((await command(a, { type: "IMPORT", money: 999999 })).status).toBe(
      400,
    );
    expect((await state(a)).club).toEqual(before.club);
  });
  it("giao dịch idempotent, command ID không đổi ý nghĩa và cập nhật đồng thời không mất tiền", async () => {
    const a = await register();
    await club(a);
    const initial = (await state(a)).club!,
      id = randomUUID(),
      buy = { type: "BUY", templateId: initial.career.market[0] };
    expect((await command(a, buy, initial.revision, id)).status).toBe(200);
    const purchased = (await state(a)).club!;
    expect(purchased.career.team.roster).toHaveLength(17);
    expect((await command(a, buy, initial.revision, id)).status).toBe(200);
    expect((await state(a)).club).toEqual(purchased);
    expect(
      (await command(a, { type: "REST" }, purchased.revision, id)).status,
    ).toBe(409);
    const replies = await Promise.all([
      command(a, { type: "REST" }, purchased.revision),
      command(a, { type: "REST" }, purchased.revision),
    ]);
    expect(replies.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await state(a)).club!.career.worldDay).toBe(
      purchased.career.worldDay + 1,
    );
  });
  it("trận NPC sinh seed phía server, quyết toán một lần, load không đổi snapshot", async () => {
    const a = await register();
    await club(a);
    expect(
      (await command(a, { type: "BEGIN", kind: "campaign", nodeId: 1 })).status,
    ).toBe(200);
    expect((await state(a)).club!.career.match!.seed).toBe(0);
    const stored = (
      await db.pool.query("SELECT career FROM online_clubs WHERE user_id=$1", [
        a.user.id,
      ])
    ).rows[0].career;
    expect(stored.match.seed).toBe(1234567);
    expect((await state(a)).club!.career.match!.events).toEqual(
      stored.match.events,
    );
    await command(a, { type: "TICK", all: true });
    const s = (await state(a)).club!.career.match!;
    await command(a, { type: "RESUME", plan: defaultPlan(s.teams[0]) });
    await command(a, { type: "TICK", all: true });
    await command(a, { type: "SETTLE" });
    const done = (await state(a)).club!;
    await command(a, { type: "SETTLE" });
    const again = (await state(a)).club!;
    expect(again.career.money).toBe(done.career.money);
    expect(again.career.settlements).toHaveLength(1);
    expect(again.career.match!.seed).toBe(1234567);
  });
});
describe("PvP hai HLV", () => {
  it("chốt một trận khi hai bên ready đồng thời, ID cầu thủ khác nhau và không cho TICK client", async () => {
    const p = await start(),
      r = await record(p.id);
    expect(r.session.tick).toBe(0);
    expect(r.phase).toBe("STARTED");
    expect(r.session.seed).toBe(1234567);
    expect((await game.view(p.a.user, p.id)).session!.seed).toBe(0);
    const ids = r.session.teams.flatMap((t: any) =>
      t.roster.map((q: any) => q.playerId),
    );
    expect(new Set(ids).size).toBe(32);
    expect(
      (await request(`/api/rooms/${p.id}`, { type: "TICK" }, p.a)).status,
    ).toBe(400);
    expect(
      (await request(`/api/rooms/${p.id}`, { type: "READY", ready: true }, p.a))
        .status,
    ).toBe(200);
    expect((await record(p.id)).session).toEqual(r.session);
    expect((await command(p.a, { type: "REST" })).status).toBe(409);
  });
  it("mỗi CLB một phòng, phòng đủ người và rời phòng giải phóng đúng chỗ", async () => {
    const p = await pair(),
      third = await register();
    await club(third);
    expect((await request("/api/rooms", {}, p.a)).status).toBe(409);
    expect(
      (
        await request(
          "/api/rooms/join",
          { code: (await game.view(p.a.user, p.id)).code },
          third,
        )
      ).status,
    ).toBe(409);
    await request(`/api/rooms/${p.id}`, { type: "READY", ready: true }, p.a);
    expect(
      (await request(`/api/rooms/${p.id}`, { type: "LEAVE" }, p.b)).status,
    ).toBe(200);
    const view = await game.view(p.a.user, p.id);
    expect(view.phase).toBe("WAITING");
    expect(view.ready).toEqual([false, false]);
    expect((await request("/api/rooms", {}, p.b)).status).toBe(201);
    await request(`/api/rooms/${p.id}`, { type: "LEAVE" }, p.a);
    expect((await state(p.a)).activeRoom).toBeUndefined();
  });
  it("hai kế hoạch người thật, không lộ lựa chọn đối thủ, đúng RNG và cấm quá 3 dự bị", async () => {
    const p = await start();
    await half(p);
    const initial = (await record(p.id)).session as MatchSession,
      planA = defaultPlan(initial.teams[0]),
      planB = defaultPlan(initial.teams[1]);
    planA.tactics.attack = "wings";
    planB.tactics.attack = "direct";
    const invalid = clone(planA);
    [0, 1, 2, 3].forEach(
      (slot, i) => (invalid.lineup[slot] = initial.teams[0].bench[i]),
    );
    expect(
      (
        await request(
          `/api/rooms/${p.id}`,
          { type: "PLAN", plan: invalid },
          p.a,
        )
      ).status,
    ).toBe(400);
    expect(
      (await request(`/api/rooms/${p.id}`, { type: "PLAN", plan: planB }, p.a))
        .status,
    ).toBe(400);
    expect(
      (await request(`/api/rooms/${p.id}`, { type: "PLAN", plan: planA }, p.a))
        .status,
    ).toBe(200);
    const other = await game.view(p.b.user, p.id);
    expect(other.ownPlan).toBeUndefined();
    expect(other.session!.teams[0].tactics.attack).toBe("possession");
    expect(JSON.stringify(other)).not.toContain('"plans"');
    expect((await game.view(p.a.user, p.id)).ownPlan).toEqual(planA);
    expect(
      (
        await request(
          `/api/rooms/${p.id}`,
          {
            type: "PLAN",
            plan: { ...planA, tactics: { ...planA.tactics, attack: "direct" } },
          },
          p.a,
        )
      ).status,
    ).toBe(409);
    await request(`/api/rooms/${p.id}`, { type: "PLAN", plan: planB }, p.b);
    const result = (await record(p.id)).session;
    expect(result).toEqual(resumePlayers(initial, [planA, planB]));
    expect(result.rngState).toBe(initial.rngState);
  });
  it("hết giờ dùng đội hiện tại, phục hồi service, cùng kết quả và không phát tài nguyên", async () => {
    const p = await start(),
      a = (await state(p.a)).club,
      b = (await state(p.b)).club;
    await half(p);
    const initial = (await record(p.id)).session as MatchSession;
    now += cfg.halftimeMs;
    const restarted = new GameServer(
      db,
      cfg,
      () => now,
      () => 999,
    );
    await restarted.pump();
    const resumed = (await record(p.id)).session as MatchSession;
    expect(resumed.halfPlans).toEqual(initial.teams.map(defaultPlan));
    now += cfg.tickMs * 45;
    await restarted.pump();
    const r = await game.view(p.a.user, p.id),
      other = await game.view(p.b.user, p.id);
    expect(r.phase).toBe("COMPLETED");
    expect(r.session).toEqual(other.session);
    expect(r.session).toEqual(
      advance(
        resumePlayers(initial, initial.teams.map(defaultPlan) as any),
        true,
      ),
    );
    await restarted.pump();
    expect((await state(p.a)).club).toEqual(a);
    expect((await state(p.b)).club).toEqual(b);
    expect((await state(p.a)).history).toHaveLength(1);
    expect((await state(p.b)).history).toHaveLength(1);
    expect((await state(p.a)).activeRoom).toBeUndefined();
    expect((await state(p.b)).activeRoom).toBeUndefined();
  });
  it("rollback cả hai lịch sử và trận nếu lỗi sau insert đầu, thử lại không nhân đôi", async () => {
    const p = await start();
    await half(p);
    now += cfg.halftimeMs;
    await game.pump();
    now += cfg.tickMs * 44;
    await game.pump();
    const before = await record(p.id);
    expect(before.session.tick).toBe(89);
    now += cfg.tickMs;
    const broken = new GameServer(
      db,
      cfg,
      () => now,
      () => 1,
      () => {
        throw new Error("Injected settlement failure");
      },
    );
    await expect(broken.pump()).rejects.toThrow("Injected");
    expect(await record(p.id)).toEqual(before);
    expect((await db.pool.query("SELECT * FROM online_history")).rowCount).toBe(
      0,
    );
    await game.pump();
    expect((await db.pool.query("SELECT * FROM online_history")).rowCount).toBe(
      2,
    );
    await game.pump();
    expect((await db.pool.query("SELECT * FROM online_history")).rowCount).toBe(
      2,
    );
  });
  it("phòng chờ hết hạn được đóng và SSE gửi snapshot cho đúng thành viên", async () => {
    const p = await pair(),
      controller = new AbortController();
    const response = await fetch(`${base}/api/events?room=${p.id}`, {
      headers: { Cookie: p.a.cookie },
      signal: controller.signal,
    });
    expect(response.headers.get("content-type")).toBe("text/event-stream");
    const reader = response.body!.getReader();
    let result = "";
    while (!result.includes("event: room"))
      result += new TextDecoder().decode((await reader.read()).value);
    expect(result).toContain(p.id);
    expect(result).not.toContain("password");
    controller.abort();
    now += cfg.roomTtlMs;
    await game.pump();
    expect((await game.view(p.a.user, p.id)).phase).toBe("CANCELLED");
    expect((await state(p.a)).activeRoom).toBeUndefined();
  });
});

import { randomBytes, randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { execute, type Command } from "../src/application/commands";
import { createCareer } from "../src/domain/career";
import { clone } from "../src/domain/team";
import { validateCareer, validateMatch } from "../src/domain/validation";
import {
  ATTRS,
  type Career,
  type Formation,
  type HalfPlan,
  type MatchSession,
  type Team,
} from "../src/domain/types";
import { CONFIG, FORMATIONS, LABELS } from "../src/content/config";
import { applyPlan, createMatch, defaultPlan, tick } from "../src/engine/match";
import type {
  Account,
  OnlineClub,
  OnlineState,
  RoomView,
  TeamSelection,
} from "../src/online/types";
import { OnlineDatabase } from "./database";
import type { ServerConfig } from "./config";
import { ApiError, digest, object, text, uuid } from "./security";
interface Room {
  id: string;
  code: string;
  phase: RoomView["phase"];
  owners: [string, string | null];
  names: [string, string | null];
  ready: [boolean, boolean];
  plans: [HalfPlan | null, HalfPlan | null];
  session?: MatchSession;
  revision: number;
  createdAt: number;
  expiresAt: number;
  deadline?: number;
  nextTickAt?: number;
  finishedAt?: number;
}
function ids(value: unknown, count: number) {
  if (
    !Array.isArray(value) ||
    value.length !== count ||
    value.some((v) => typeof v !== "string" || v.length > 199)
  )
    throw new ApiError(400, "Danh sách cầu thủ không hợp lệ");
  return [...value] as string[];
}
export function selection(
  value: unknown,
  bench = false,
): TeamSelection | HalfPlan {
  const v = object(
      value,
      bench
        ? ["formation", "lineup", "bench", "tactics"]
        : ["formation", "lineup", "tactics"],
    ),
    t = object(v.tactics, ["attack", "defense", "mentality"]);
  if (
    typeof v.formation !== "string" ||
    !Object.hasOwn(FORMATIONS, v.formation) ||
    typeof t.attack !== "string" ||
    !Object.hasOwn(LABELS.attack, t.attack) ||
    typeof t.defense !== "string" ||
    !Object.hasOwn(LABELS.defense, t.defense) ||
    typeof t.mentality !== "string" ||
    !Object.hasOwn(LABELS.mentality, t.mentality)
  )
    throw new ApiError(400, "Sơ đồ hoặc chiến thuật không hợp lệ");
  return {
    formation: v.formation as HalfPlan["formation"],
    lineup: ids(v.lineup, 11),
    tactics: t as unknown as HalfPlan["tactics"],
    ...(bench ? { bench: ids(v.bench, 5) } : {}),
  };
}
/** Namespace both clubs, including identical starter templates, without changing their career IDs. */
export function pvpTeam(team: Team, owner: string): Team {
  const t = clone(team),
    id = (s: string) => `${owner}:${s}`;
  t.clubId = `online:${owner}`;
  t.roster.forEach((p) => (p.playerId = id(p.playerId)));
  t.lineup = t.lineup.map(id);
  t.bench = t.bench.map(id);
  return t;
}
export function resumePlayers(
  session: MatchSession,
  plans: [HalfPlan, HalfPlan],
) {
  const s = clone(session);
  validateMatch(s);
  applyPlan(s, 0, plans[0]);
  applyPlan(s, 1, plans[1]);
  s.halfPlans = clone(plans);
  s.state = "STARTED";
  validateMatch(s);
  return s;
}
/** Hide entropy until the result is final. Public playback never simulates from these placeholders. */
function publicMatch(s: MatchSession): MatchSession {
  const n = clone(s);
  if (!["COMPLETED", "SETTLED"].includes(n.state)) {
    n.seed = 0;
    n.rngState = 1;
  }
  return n;
}
export class GameServer {
  constructor(
    readonly db: OnlineDatabase,
    readonly cfg: ServerConfig,
    readonly now = () => Date.now(),
    readonly entropy = () => randomBytes(4).readUInt32LE(),
    readonly afterHistoryInsert?: () => void,
  ) {}
  private verified(user: Account) {
    if (!user.verified)
      throw new ApiError(
        403,
        "Hãy xác nhận email trước khi tạo hoặc chơi CLB online",
      );
  }
  private async club(db: PoolClient, user: string): Promise<OnlineClub> {
    const row = (
      await db.query("SELECT * FROM online_clubs WHERE user_id=$1", [user])
    ).rows[0];
    if (!row) throw new ApiError(404, "Chưa có CLB online");
    return { career: row.career, revision: row.revision };
  }
  async state(user: Account | null): Promise<OnlineState> {
    if (!user)
      return {
        user: null,
        history: [],
        localMail: !this.cfg.production && this.cfg.mailMode === "local",
      };
    const [c, seat, h] = await Promise.all([
      this.db.pool.query("SELECT * FROM online_clubs WHERE user_id=$1", [
        user.id,
      ]),
      this.db.pool.query("SELECT room_id FROM online_seats WHERE user_id=$1", [
        user.id,
      ]),
      this.db.pool.query(
        "SELECT * FROM online_history WHERE user_id=$1 ORDER BY finished_at DESC,room_id LIMIT 30",
        [user.id],
      ),
    ]);
    const row = c.rows[0],
      career: Career | undefined = row && clone(row.career);
    if (career?.match) career.match = publicMatch(career.match);
    return {
      user,
      club: career ? { career, revision: row.revision } : undefined,
      activeRoom: seat.rows[0]?.room_id,
      history: h.rows.map((r) => ({
        roomId: r.room_id,
        opponent: r.opponent,
        side: r.side,
        score: r.score,
        finishedAt: Number(r.finished_at),
      })),
      localMail: !this.cfg.production && this.cfg.mailMode === "local",
    };
  }
  async createClub(user: Account, name: unknown) {
    this.verified(user);
    const career = createCareer(text(name, "Tên CLB", 2, 32), randomUUID());
    validateCareer(career);
    await this.db.transaction(async (db) => {
      if (
        (
          await db.query("SELECT user_id FROM online_clubs WHERE user_id=$1", [
            user.id,
          ])
        ).rowCount
      )
        throw new ApiError(409, "Mỗi tài khoản chỉ có một CLB online");
      await db.query("INSERT INTO online_clubs VALUES($1,$2,1)", [
        user.id,
        career,
      ]);
    });
  }
  async command(user: Account, input: unknown) {
    this.verified(user);
    const v = object(input, ["id", "revision", "command"]),
      id = uuid(v.id),
      raw = object(v.command, [
        "type",
        "templateId",
        "playerId",
        "attr",
        "tutorial",
        "team",
        "formation",
        "kind",
        "nodeId",
        "all",
        "plan",
        "tier",
        "questId",
      ]),
      fingerprint = digest(JSON.stringify(raw));
    await this.db.transaction(async (db) => {
      const previous = (
        await db.query(
          "SELECT fingerprint FROM online_commands WHERE user_id=$1 AND id=$2",
          [user.id, id],
        )
      ).rows[0];
      if (previous) {
        if (previous.fingerprint !== fingerprint)
          throw new ApiError(409, "Mã lệnh đã được dùng cho thao tác khác");
        return;
      }
      if (
        (
          await db.query("SELECT room_id FROM online_seats WHERE user_id=$1", [
            user.id,
          ])
        ).rowCount
      )
        throw new ApiError(
          409,
          "CLB đã đăng ký phòng PvP. Rời phòng hoặc hoàn tất trận để quản lý đội.",
        );
      const c = await this.club(db, user.id);
      if (v.revision !== c.revision)
        throw new ApiError(
          409,
          "CLB đã thay đổi ở thiết bị khác. Đã tải lại dữ liệu; hãy kiểm tra và thử lại.",
        );
      let cmd: Command;
      const noExtra = (allowed: string[]) => object(raw, ["type", ...allowed]);
      switch (raw.type) {
        case "BUY":
          noExtra(["templateId"]);
          cmd = {
            type: "BUY",
            templateId: text(raw.templateId, "Cầu thủ", 1, 100),
          };
          break;
        case "SELL":
          noExtra(["playerId"]);
          cmd = { type: "SELL", playerId: text(raw.playerId, "Cầu thủ") };
          break;
        case "TRAIN":
          noExtra(["playerId", "attr", "tutorial"]);
          if (
            !ATTRS.includes(raw.attr as (typeof ATTRS)[number]) ||
            (raw.tutorial !== undefined && typeof raw.tutorial !== "boolean")
          )
            throw new ApiError(400, "Bài tập không hợp lệ");
          cmd = {
            type: "TRAIN",
            playerId: text(raw.playerId, "Cầu thủ"),
            attr: raw.attr as (typeof ATTRS)[number],
            tutorial: raw.tutorial as boolean | undefined,
          };
          break;
        case "TEAM": {
          noExtra(["team"]);
          const s = selection(raw.team, true) as TeamSelection;
          cmd = { type: "TEAM", team: { ...c.career.team, ...s } };
          break;
        }
        case "AUTO":
          noExtra(["formation"]);
          if (
            raw.formation !== undefined &&
            !Object.hasOwn(FORMATIONS, String(raw.formation))
          )
            throw new ApiError(400, "Sơ đồ không hợp lệ");
          cmd = {
            type: "AUTO",
            formation: (raw.formation ?? c.career.team.formation) as Formation,
          };
          break;
        case "BEGIN":
          noExtra(["kind", "nodeId"]);
          if (!["campaign", "league"].includes(String(raw.kind)))
            throw new ApiError(400, "Loại trận không hợp lệ");
          if (
            raw.nodeId !== undefined &&
            (!Number.isInteger(raw.nodeId) ||
              Number(raw.nodeId) < 1 ||
              Number(raw.nodeId) > 20)
          )
            throw new ApiError(400, "Màn không hợp lệ");
          cmd = {
            type: "BEGIN",
            kind: raw.kind as "campaign" | "league",
            nodeId: raw.nodeId as number | undefined,
            seed: this.entropy(),
          };
          break;
        case "TICK":
          noExtra(["all"]);
          if (raw.all !== undefined && typeof raw.all !== "boolean")
            throw new ApiError(400, "Lệnh trận không hợp lệ");
          cmd = { type: "TICK", all: raw.all as boolean | undefined };
          break;
        case "RESUME":
          noExtra(["plan"]);
          cmd = { type: "RESUME", plan: selection(raw.plan) as HalfPlan };
          break;
        case "SETTLE":
          noExtra([]);
          cmd = { type: "SETTLE", commandId: `server:${id}` };
          break;
        case "NEW_SEASON":
          noExtra(["tier"]);
          if (!Number.isInteger(raw.tier))
            throw new ApiError(400, "Mức giải không hợp lệ");
          cmd = { type: "NEW_SEASON", tier: raw.tier as number };
          break;
        case "QUEST":
          noExtra(["questId"]);
          if (!["q2", "q4", "q5", "q8"].includes(String(raw.questId)))
            throw new ApiError(400, "Bước hướng dẫn không hợp lệ");
          cmd = { type: "QUEST", questId: raw.questId as "q2" };
          break;
        case "UPGRADE":
        case "REST":
        case "SKIP_TUTORIAL":
          noExtra([]);
          cmd = { type: raw.type };
          break;
        default:
          throw new ApiError(400, "Lệnh không được hỗ trợ");
      }
      let next: Career;
      try {
        next = execute(c.career, cmd);
        validateCareer(next);
      } catch (e) {
        throw new ApiError(400, (e as Error).message);
      }
      await db.query(
        "UPDATE online_clubs SET career=$1,revision=revision+1 WHERE user_id=$2",
        [next, user.id],
      );
      await db.query("INSERT INTO online_commands VALUES($1,$2,$3)", [
        user.id,
        id,
        fingerprint,
      ]);
    });
  }
  private async loadRoom(db: PoolClient, id: string): Promise<Room> {
    const row = (
      await db.query(
        "SELECT payload FROM online_rooms WHERE id=$1 FOR UPDATE",
        [id],
      )
    ).rows[0];
    if (!row) throw new ApiError(404, "Phòng không tồn tại");
    return row.payload;
  }
  private side(r: Room, user: string) {
    const side = r.owners.indexOf(user);
    if (side < 0) throw new ApiError(403, "Bạn không tham gia phòng này");
    return side;
  }
  private async store(db: PoolClient, r: Room) {
    r.revision++;
    await db.query("UPDATE online_rooms SET active=$1,payload=$2 WHERE id=$3", [
      !["COMPLETED", "CANCELLED"].includes(r.phase),
      r,
      r.id,
    ]);
  }
  async view(user: Account, id: string): Promise<RoomView> {
    const row = (
      await this.db.pool.query("SELECT payload FROM online_rooms WHERE id=$1", [
        uuid(id),
      ])
    ).rows[0];
    if (!row) throw new ApiError(404, "Phòng không tồn tại");
    const r = row.payload as Room,
      side = this.side(r, user.id);
    return {
      id: r.id,
      code: r.code,
      phase: r.phase,
      names: r.names,
      ready: r.ready,
      submitted: r.plans.map((p) => !!p) as [boolean, boolean],
      side,
      revision: r.revision,
      serverNow: this.now(),
      deadline: r.phase === "HALFTIME" ? r.deadline : undefined,
      ownPlan: r.plans[side] ?? undefined,
      session: r.session ? publicMatch(r.session) : undefined,
    };
  }
  async createRoom(user: Account) {
    this.verified(user);
    let id = "";
    await this.db.transaction(async (db) => {
      const c = await this.club(db, user.id);
      if (c.career.match && c.career.match.state !== "SETTLED")
        throw new ApiError(409, "Hãy hoàn tất trận NPC trước");
      if (
        (
          await db.query("SELECT room_id FROM online_seats WHERE user_id=$1", [
            user.id,
          ])
        ).rowCount
      )
        throw new ApiError(409, "Bạn đang ở một phòng PvP");
      id = randomUUID();
      const r: Room = {
        id,
        code: randomBytes(5).toString("hex").toUpperCase(),
        owners: [user.id, null],
        names: [c.career.team.name, null],
        ready: [false, false],
        plans: [null, null],
        phase: "WAITING",
        revision: 1,
        createdAt: this.now(),
        expiresAt: this.now() + this.cfg.roomTtlMs,
      };
      await db.query("INSERT INTO online_rooms VALUES($1,$2,true,$3)", [
        id,
        r.code,
        r,
      ]);
      await db.query("INSERT INTO online_seats VALUES($1,$2)", [user.id, id]);
    });
    return id;
  }
  async joinRoom(user: Account, code: unknown) {
    this.verified(user);
    const key = text(code, "Mã phòng", 10, 10).toUpperCase();
    let id = "";
    await this.db.transaction(async (db) => {
      const row = (
        await db.query("SELECT id FROM online_rooms WHERE code=$1", [key])
      ).rows[0];
      if (!row) throw new ApiError(404, "Không tìm thấy phòng");
      id = row.id;
      const r = await this.loadRoom(db, id);
      await this.advanceRoom(db, r);
      if (r.owners.includes(user.id)) return;
      if (r.phase !== "WAITING" || r.owners[1])
        throw new ApiError(409, "Phòng đã đủ người, hết hạn hoặc đã bắt đầu");
      if (
        (
          await db.query("SELECT room_id FROM online_seats WHERE user_id=$1", [
            user.id,
          ])
        ).rowCount
      )
        throw new ApiError(409, "Bạn đang ở phòng khác");
      const c = await this.club(db, user.id);
      if (c.career.match && c.career.match.state !== "SETTLED")
        throw new ApiError(409, "Hãy hoàn tất trận NPC trước");
      r.owners[1] = user.id;
      r.names[1] = c.career.team.name;
      r.phase = "LOBBY";
      r.ready = [false, false];
      r.expiresAt = this.now() + this.cfg.roomTtlMs;
      await db.query("INSERT INTO online_seats VALUES($1,$2)", [user.id, id]);
      await this.store(db, r);
    });
    return id;
  }
  async roomAction(user: Account, id: string, input: unknown) {
    this.verified(user);
    const v = object(input, ["type", "ready", "plan"]);
    await this.db.transaction(async (db) => {
      const r = await this.loadRoom(db, uuid(id)),
        side = this.side(r, user.id);
      await this.advanceRoom(db, r);
      if (v.type === "READY") {
        object(v, ["type", "ready"]);
        if (typeof v.ready !== "boolean")
          throw new ApiError(400, "Trạng thái sẵn sàng không hợp lệ");
        if (!["WAITING", "LOBBY"].includes(r.phase)) {
          if (r.session && v.ready === true) return;
          throw new ApiError(409, "Trận đã bắt đầu hoặc phòng đã đóng");
        }
        r.ready[side] = v.ready;
        if (r.ready.every(Boolean) && r.owners[1]) {
          const a = await this.club(db, r.owners[0]),
            b = await this.club(db, r.owners[1]);
          r.session = createMatch(
            r.id,
            "friendly",
            [
              pvpTeam(a.career.team, r.owners[0]),
              pvpTeam(b.career.team, r.owners[1]),
            ],
            this.entropy(),
          );
          r.phase = "STARTED";
          r.nextTickAt = this.now() + this.cfg.tickMs;
        }
        await this.store(db, r);
      } else if (v.type === "PLAN") {
        object(v, ["type", "plan"]);
        if (r.phase !== "HALFTIME")
          throw new ApiError(409, "Đã hết thời gian điều chỉnh giờ nghỉ");
        const plan = selection(v.plan) as HalfPlan;
        if (r.plans[side]) {
          if (JSON.stringify(r.plans[side]) === JSON.stringify(plan)) return;
          throw new ApiError(409, "Kế hoạch đã xác nhận, không thể đổi");
        }
        try {
          applyPlan(clone(r.session!), side, plan);
        } catch (e) {
          throw new ApiError(400, (e as Error).message);
        }
        r.plans[side] = plan;
        await this.advanceRoom(db, r);
        await this.store(db, r);
      } else if (v.type === "LEAVE") {
        object(v, ["type"]);
        if (r.phase === "CANCELLED") return;
        if (!["WAITING", "LOBBY"].includes(r.phase))
          throw new ApiError(
            409,
            "Trận đang chạy. Có thể rời màn hình và kết nối lại; máy chủ vẫn tiếp tục.",
          );
        if (side === 0) {
          r.phase = "CANCELLED";
          await db.query("DELETE FROM online_seats WHERE room_id=$1", [r.id]);
        } else {
          r.owners[1] = null;
          r.names[1] = null;
          r.phase = "WAITING";
          r.ready = [false, false];
          await db.query("DELETE FROM online_seats WHERE user_id=$1", [
            user.id,
          ]);
        }
        await this.store(db, r);
      } else throw new ApiError(400, "Thao tác phòng không hợp lệ");
    });
  }
  private async advanceRoom(db: PoolClient, r: Room) {
    const now = this.now();
    let changed = false;
    if (["WAITING", "LOBBY"].includes(r.phase) && now >= r.expiresAt) {
      r.phase = "CANCELLED";
      await db.query("DELETE FROM online_seats WHERE room_id=$1", [r.id]);
      changed = true;
    }
    if (
      r.phase === "HALFTIME" &&
      (r.plans.every(Boolean) || now >= r.deadline!)
    ) {
      const s = r.session!,
        plans: [HalfPlan, HalfPlan] = [
          r.plans[0] ?? defaultPlan(s.teams[0]),
          r.plans[1] ?? defaultPlan(s.teams[1]),
        ];
      r.session = resumePlayers(s, plans);
      r.phase = "STARTED";
      r.nextTickAt = now + this.cfg.tickMs;
      changed = true;
    }
    while (r.phase === "STARTED" && now >= r.nextTickAt!) {
      tick(r.session!);
      r.nextTickAt! += this.cfg.tickMs;
      changed = true;
      if (r.session!.state === "HALFTIME") {
        r.phase = "HALFTIME";
        r.deadline = now + this.cfg.halftimeMs;
      }
      if (r.session!.state === "COMPLETED") {
        r.phase = "COMPLETED";
        r.finishedAt = now;
        for (let side = 0; side < 2; side++) {
          await db.query(
            "INSERT INTO online_history VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING",
            [
              r.id,
              r.owners[side],
              r.names[1 - side],
              side,
              JSON.stringify(r.session!.score),
              now,
            ],
          );
          this.afterHistoryInsert?.();
        }
        await db.query("DELETE FROM online_seats WHERE room_id=$1", [r.id]);
      }
    }
    if (changed) await this.store(db, r);
  }
  async pump() {
    await this.db.transaction(async (db) => {
      const rows = await db.query(
        "SELECT payload FROM online_rooms WHERE active=true ORDER BY id FOR UPDATE",
      );
      for (const row of rows.rows) await this.advanceRoom(db, row.payload);
    });
  }
}

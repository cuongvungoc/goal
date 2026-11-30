import { useCallback, useEffect, useRef, useState } from "react";
import type { Command } from "../application/commands";
import { friendly } from "../application/commands";
import { advance, resume } from "../engine/match";
import { autoLineup } from "../domain/team";
import type { Attr, MatchSession, Player } from "../domain/types";
import { CONFIG } from "../content/config";
import { CAMPAIGN, campaignOpponent } from "../content/opponents";
import { TEMPLATE_BY_ID } from "../content/players";
import { api, wireCommand } from "../online/api";
import type { OnlineState, RoomView } from "../online/types";
import { OnlineAccount } from "./OnlineAccount";
import { OnlinePvp } from "./OnlinePvp";
import { ClubBadge, CampusArt } from "./ClubArt";
import { ClubHub, type MatchRequest } from "./ClubHub";
import { SquadView } from "./SquadView";
import { RecruitmentView } from "./RecruitmentView";
import { TrainingView } from "./TrainingView";
import { CampaignView } from "./CampaignView";
import { LeagueView } from "./LeagueView";
import { MatchLobby } from "./MatchLobby";
import { MatchView } from "./MatchView";
import { Profile, money } from "./shared";
import { Icon } from "./Icon";
type Page =
  | "home"
  | "squad"
  | "training"
  | "market"
  | "campaign"
  | "league"
  | "match"
  | "pvp"
  | "account";
const labels: Record<Page, string> = {
  home: "CLB online",
  squad: "Đội hình",
  training: "Huấn luyện",
  market: "Tuyển dụng",
  campaign: "Chiến dịch",
  league: "Giải quốc nội",
  match: "Trận NPC",
  pvp: "Giao hữu PvP",
  account: "Tài khoản",
};
function route() {
  const [, page = "home", roomId] = location.hash.slice(1).split("/");
  return {
    page: (Object.hasOwn(labels, page) ? page : "home") as Page,
    roomId: page === "pvp" ? roomId : undefined,
  };
}
export default function OnlineApp() {
  const [where, setWhere] = useState(route),
    [state, setState] = useState<OnlineState>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [connection, setConnection] = useState(""),
    [room, setRoom] = useState<RoomView>(),
    [name, setName] = useState("Bình Minh Online"),
    [selected, setSelected] = useState<string>(),
    [profile, setProfile] = useState<Player>(),
    [compare, setCompare] = useState<Player>(),
    [attr, setAttr] = useState<Attr>("finishing"),
    [group, setGroup] = useState("ALL"),
    [sort, setSort] = useState("default"),
    [tier, setTier] = useState(0),
    [lobby, setLobby] = useState<MatchRequest>(),
    [trial, setTrial] = useState<MatchSession>(),
    [reduced, setReduced] = useState(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [confirmation, setConfirmation] = useState<{
      command: Command;
      title: string;
      detail: string;
    }>();
  const operation = useRef(false),
    current = useRef(state);
  current.current = state;
  const refresh = useCallback(async () => {
    const next = await api<OnlineState>("/me");
    setState((old) =>
      old?.user?.id === next.user?.id &&
      old?.club &&
      next.club &&
      old.club.revision > next.club.revision
        ? { ...next, club: old.club }
        : next,
    );
  }, []);
  const go = useCallback((page: Page, id?: string) => {
    location.hash = `online/${page}${id ? `/${id}` : ""}`;
    setError("");
    setNotice("");
  }, []);
  useEffect(() => {
    void refresh().catch((e) => setError(e.message));
    const timer = setInterval(() => void refresh().catch(() => {}), 5000);
    const handler = () => setWhere(route());
    window.addEventListener("hashchange", handler);
    return () => {
      clearInterval(timer);
      window.removeEventListener("hashchange", handler);
    };
  }, [refresh]);
  useEffect(() => {
    document.getElementById("online-main")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [where.page]);
  useEffect(() => {
    if (!where.roomId || !state?.user) return;
    let alive = true;
    setRoom(undefined);
    setConnection("Đang kết nối trận…");
    void api<RoomView>(`/rooms/${where.roomId}`)
      .then((r) => {
        if (alive) setRoom(r);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    const source = new EventSource(
      `/api/events?room=${encodeURIComponent(where.roomId)}`,
    );
    source.addEventListener("room", (event) => {
      if (!alive) return;
      const r = JSON.parse((event as MessageEvent).data) as RoomView;
      setRoom((old) =>
        old?.id === r.id && old.revision > r.revision ? old : r,
      );
      setConnection("Đang kết nối với máy chủ");
      if (r.phase === "COMPLETED" || r.phase === "CANCELLED")
        void refresh().catch(() => {});
    });
    source.addEventListener("auth", () => {
      source.close();
      void refresh().catch(() => {});
    });
    source.onerror = () => {
      if (alive)
        setConnection(
          "Mất kết nối tạm thời. Đang tự kết nối lại; máy chủ vẫn giữ trận.",
        );
    };
    return () => {
      alive = false;
      source.close();
    };
  }, [where.roomId, state?.user?.id, refresh]);
  useEffect(() => {
    if (!profile && !confirmation) return;
    const previous = document.activeElement as HTMLElement,
      dialog = document.querySelector<HTMLElement>("[role=dialog]");
    if (!dialog) return;
    const all = () =>
      Array.from(
        dialog.querySelectorAll<HTMLElement>(
          "button:not(:disabled),input,select,a[href],summary",
        ),
      ).filter((el) => el.getClientRects().length);
    all()[0]?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setProfile(undefined);
        setConfirmation(undefined);
      }
      if (e.key === "Tab") {
        const items = all(),
          first = items[0],
          last = items.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      if (previous?.isConnected) previous.focus();
    };
  }, [!!profile, !!confirmation]);
  async function run(fn: () => Promise<void>) {
    if (operation.current) return false;
    operation.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
      return true;
    } catch (e) {
      setError((e as Error).message);
      await refresh().catch(() => {});
      return false;
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }
  async function send(command: Command) {
    await run(async () => {
      const club = current.current?.club;
      if (!club) throw new Error("Chưa có CLB online");
      const next = await api<OnlineState>("/club/command", {
        id: crypto.randomUUID(),
        revision: club.revision,
        command: wireCommand(command),
      });
      setState(next);
    });
  }
  function prepare(r: MatchRequest) {
    setTrial(undefined);
    setLobby(r);
    go("match");
  }
  async function start() {
    if (!state?.club || !lobby) return;
    if (lobby.kind === "friendly") {
      setTrial(
        friendly(
          state.club.career,
          crypto.getRandomValues(new Uint32Array(1))[0],
        ),
      );
      setLobby(undefined);
      return;
    }
    const request = lobby;
    const success = await run(async () => {
      const club = current.current!.club!;
      const next = await api<OnlineState>("/club/command", {
        id: crypto.randomUUID(),
        revision: club.revision,
        command: { type: "BEGIN", kind: request.kind, nodeId: request.nodeId },
      });
      setState(next);
    });
    if (success) setLobby(undefined);
  }
  async function trialSend(c: Command) {
    if (!trial) return;
    if (c.type === "TICK") setTrial(advance(trial, c.all));
    if (c.type === "RESUME") setTrial(resume(trial, c.plan));
  }
  function showProfile(p: Player, q?: Player) {
    setCompare(q);
    setProfile(p);
  }
  async function openRoom(path: string, input: unknown) {
    await run(async () => {
      const r = await api<{ roomId: string }>(path, input);
      go("pvp", r.roomId);
      await refresh();
    });
  }
  async function roomAction(input: unknown) {
    return run(async () => {
      if (!where.roomId) throw new Error("Chưa có phòng");
      const response = await api<RoomView | { left: true }>(
        `/rooms/${where.roomId}`,
        input,
      );
      if ("left" in response) {
        setRoom(undefined);
        go("pvp");
      } else setRoom(response);
      await refresh();
    });
  }
  const c = state?.club?.career,
    team = c?.team,
    official = !!c?.match && c.match.state !== "SETTLED",
    locked = official || !!state?.activeRoom,
    disabled = busy || locked,
    page = where.page;
  const opponent =
    lobby && c
      ? lobby.kind === "league"
        ? (() => {
            const f = c.season.fixtures.find(
              (f) =>
                f.round === c.season.round + 1 &&
                (f.home === "player" || f.away === "player"),
            );
            const t = c.npcTeams.find(
              (t) => t.clubId === (f?.home === "player" ? f.away : f?.home),
            );
            return t ? autoLineup(t) : undefined;
          })()
        : campaignOpponent(
            lobby.kind === "friendly"
              ? Math.max(1, Math.min(20, c.firstWins.length + 1))
              : (lobby.nodeId ?? 1),
          )
      : undefined;
  const groups: [
    string,
    Page[],
    "club" | "team" | "market" | "match" | "cup",
  ][] = [
    ["CLB", ["home"], "club"],
    ["Đội bóng", ["squad", "training"], "team"],
    ["Tuyển dụng", ["market"], "market"],
    ["Thi đấu", ["campaign", "league", "match"], "match"],
    ["PvP", ["pvp"], "cup"],
  ];
  const active = groups.find((g) => g[1].includes(page));
  const account =
    !state?.user ||
    !state.user.verified ||
    page === "account" ||
    !!new URLSearchParams(location.search).get("verify") ||
    !!new URLSearchParams(location.search).get("reset");
  return (
    <div className={`app-shell online-shell page-${page}`}>
      <aside className="sidebar" inert={!!profile || !!confirmation}>
        <a className="brand" href="#online/home">
          <Icon name="match" />
          <div>
            CẦU TRƯỜNG<small>ONLINE · HAI HLV</small>
          </div>
        </a>
        <div className="sidebar-club">
          <ClubBadge name={team?.name ?? "Online"} />
          <b>{team?.name ?? state?.user?.displayName ?? "CLB online"}</b>
          <small>
            {state?.user ? "Lưu trên máy chủ" : "Đăng nhập để thi đấu"}
          </small>
        </div>
        <nav aria-label="Điều hướng online">
          {groups.map(([label, pages, icon]) => (
            <button
              key={label}
              className={`nav-item ${pages.includes(page) ? "active" : ""}`}
              onClick={() => go(pages[0])}
            >
              <Icon name={icon} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <small>Bản online 0.5</small>
          <a className="offline-return" href="#home">
            ← Chơi đơn trên máy
          </a>
        </div>
      </aside>
      <div className="main-shell" inert={!!profile || !!confirmation}>
        <header className="topbar">
          <div>
            <span className="eyebrow">
              {state?.user?.displayName ?? "CẦU TRƯỜNG ONLINE"}
            </span>
            <strong>{labels[page]}</strong>
          </div>
          <div className="resources">
            {c && (
              <span className="wallet">
                <span className="coin">C</span>
                <b>{money(c.money)}</b>
              </span>
            )}
            <span className="online-save-state">
              {busy ? "Đang xử lý…" : "Lưu máy chủ"}
            </span>
            <button onClick={() => go("account")}>Tài khoản</button>
            <a className="text-button" href="#home">
              Chơi đơn
            </a>
          </div>
        </header>
        {active && active[1].length > 1 && (
          <nav className="page-tabs" aria-label="Các màn online">
            {active[1].map((p) => (
              <button
                className={page === p ? "active" : ""}
                key={p}
                onClick={() => go(p)}
              >
                {labels[p]}
              </button>
            ))}
          </nav>
        )}
        <main id="online-main" tabIndex={-1}>
          {error && (
            <p role="alert" className="alert">
              {error}
              <button onClick={() => setError("")} aria-label="Đóng lỗi online">
                Đóng
              </button>
            </p>
          )}
          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}
          {!state ? (
            <section className="panel">
              <h1>Đang kết nối CLB online…</h1>
              <button
                onClick={() => void refresh().catch((e) => setError(e.message))}
              >
                Thử kết nối lại
              </button>
              <a href="#home">Chơi đơn trên máy</a>
            </section>
          ) : account ? (
            <OnlineAccount
              key={state.user?.id ?? "anonymous"}
              user={state.user}
              localMail={state.localMail}
              onRefresh={refresh}
              onMessage={setNotice}
            />
          ) : !c || !team ? (
            <section className="welcome">
              <CampusArt />
              <p className="eyebrow">HLV {state.user?.displayName}</p>
              <h1>Bắt đầu CLB online.</h1>
              <p>
                16 cầu thủ, 40.000 tiền và một hành trình được lưu trên máy chủ.
              </p>
              <form
                className="create-club"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    setState(await api<OnlineState>("/club", { name }));
                  });
                }}
              >
                <label>
                  Tên CLB online
                  <input
                    required
                    minLength={2}
                    maxLength={32}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <button className="primary" disabled={busy}>
                  Tạo CLB online
                </button>
              </form>
            </section>
          ) : (
            <>
              {state.activeRoom && page !== "pvp" && (
                <p className="notice">
                  CLB đang ở phòng PvP. Đội đã đăng ký được giữ đến khi rời
                  phòng hoặc hết trận.
                  <button onClick={() => go("pvp", state.activeRoom)}>
                    Trở lại phòng PvP
                  </button>
                </p>
              )}
              {official && page !== "match" && (
                <p className="notice">
                  Trận NPC đang diễn ra. Hoàn tất trận trước khi vào PvP.
                  <button onClick={() => go("match")}>Tiếp tục trận NPC</button>
                </p>
              )}
              {page === "home" && (
                <>
                  <ClubHub
                    career={c}
                    disabled={disabled}
                    locked={official}
                    onNavigate={(p) => go(p === "saves" ? "account" : p)}
                    onPrepare={prepare}
                    onRest={() => void send({ type: "REST" })}
                  />
                  <section className="panel online-pvp-cta">
                    <Icon name="cup" />
                    <div>
                      <h2>Mời bạn bè ra sân</h2>
                      <p>
                        Giao hữu với HLV khác qua mã phòng, không tiêu hao tài
                        nguyên.
                      </p>
                    </div>
                    <button
                      className="primary"
                      onClick={() => go("pvp", state.activeRoom)}
                    >
                      Đến sảnh PvP
                    </button>
                  </section>
                </>
              )}
              {page === "squad" && (
                <SquadView
                  career={c}
                  disabled={disabled}
                  locked={locked}
                  selected={selected}
                  onSelect={setSelected}
                  onProfile={showProfile}
                  onSend={send}
                  onFriendly={() => prepare({ kind: "friendly" })}
                  onSell={(p) =>
                    setConfirmation({
                      title: `Bán ${TEMPLATE_BY_ID[p.templateId].name}?`,
                      detail: `CLB nhận ${money(Math.floor(TEMPLATE_BY_ID[p.templateId].buyPrice * CONFIG.sellRatio))} tiền.`,
                      command: { type: "SELL", playerId: p.playerId },
                    })
                  }
                />
              )}
              {page === "training" && (
                <TrainingView
                  career={c}
                  disabled={disabled}
                  selected={selected}
                  onSelect={setSelected}
                  attr={attr}
                  onAttr={setAttr}
                  onSend={send}
                  onProfile={showProfile}
                />
              )}
              {page === "market" && (
                <RecruitmentView
                  career={c}
                  disabled={disabled}
                  group={group}
                  sort={sort}
                  onGroup={setGroup}
                  onSort={setSort}
                  onProfile={showProfile}
                  onBuy={(id) =>
                    setConfirmation({
                      title: `Tuyển ${TEMPLATE_BY_ID[id].name}?`,
                      detail: `Chi phí ${money(TEMPLATE_BY_ID[id].buyPrice)}. Số dư sau tuyển: ${money(c.money - TEMPLATE_BY_ID[id].buyPrice)}.`,
                      command: { type: "BUY", templateId: id },
                    })
                  }
                />
              )}
              {page === "campaign" && (
                <CampaignView
                  career={c}
                  disabled={disabled}
                  onPrepare={(nodeId) => prepare({ kind: "campaign", nodeId })}
                  onScout={showProfile}
                />
              )}
              {page === "league" && (
                <LeagueView
                  career={c}
                  disabled={disabled}
                  nextTier={tier}
                  onTier={setTier}
                  onPrepare={() => prepare({ kind: "league" })}
                  onNewSeason={() => void send({ type: "NEW_SEASON", tier })}
                />
              )}
              {page === "match" &&
                (lobby && opponent ? (
                  <MatchLobby
                    career={c}
                    request={lobby}
                    opponent={opponent}
                    busy={busy}
                    disabled={disabled}
                    onStart={() => void start()}
                    onSquad={() => go("squad")}
                    onCancel={() => {
                      setLobby(undefined);
                      go("home");
                    }}
                  />
                ) : (trial ?? c.match) ? (
                  <MatchView
                    key={(trial ?? c.match)!.matchId}
                    session={(trial ?? c.match)!}
                    send={trial ? trialSend : send}
                    busy={busy}
                    reduced={reduced}
                    onReduced={setReduced}
                    settlement={
                      trial
                        ? undefined
                        : c.settlements.find(
                            (s) => s.matchId === c.match?.matchId,
                          )
                    }
                    onLeave={() => {
                      setTrial(undefined);
                      go("home");
                    }}
                    external={trial ? undefined : { pvp: false }}
                  />
                ) : (
                  <section className="panel">
                    <h1>Chọn thử thách kế tiếp</h1>
                    <button className="primary" onClick={() => go("campaign")}>
                      Đến chiến dịch
                    </button>
                  </section>
                ))}
              {page === "pvp" && (
                <>
                  {where.roomId && (
                    <p className="online-connection" role="status">
                      {connection}
                    </p>
                  )}
                  {!where.roomId && state.activeRoom && (
                    <p className="notice">
                      Bạn đang có một phòng đấu.
                      <button onClick={() => go("pvp", state.activeRoom)}>
                        Tiếp tục phòng hiện tại
                      </button>
                    </p>
                  )}
                  <OnlinePvp
                    room={room}
                    roomId={where.roomId}
                    history={state.history}
                    busy={busy}
                    onAction={roomAction}
                    onOpen={(id) => go("pvp", id)}
                    onCreate={() => void openRoom("/rooms", {})}
                    onJoin={(code) => void openRoom("/rooms/join", { code })}
                    onRefresh={refresh}
                    reduced={reduced}
                    onReduced={setReduced}
                  />
                </>
              )}
            </>
          )}
          <footer>
            CẦU TRƯỜNG ONLINE <span>Một CLB · Một HLV · Cùng sân cỏ</span>
            <small>Tiến trình do máy chủ lưu</small>
          </footer>
        </main>
      </div>
      {profile && (
        <Profile
          player={
            team?.roster.find((p) => p.playerId === profile.playerId) ?? profile
          }
          compare={compare}
          roster={team?.roster}
          onClose={() => setProfile(undefined)}
        />
      )}
      {confirmation && (
        <div className="modal-backdrop">
          <section
            className="modal confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Xác nhận giao dịch online"
          >
            <h2>{confirmation.title}</h2>
            <p>{confirmation.detail}</p>
            {error && (
              <p role="alert" className="alert">
                {error}
              </p>
            )}
            <div className="action-row">
              <button
                disabled={busy}
                onClick={() => setConfirmation(undefined)}
              >
                Hủy
              </button>
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const club = current.current!.club!;
                    setState(
                      await api<OnlineState>("/club/command", {
                        id: crypto.randomUUID(),
                        revision: club.revision,
                        command: wireCommand(confirmation.command),
                      }),
                    );
                    setConfirmation(undefined);
                    setNotice("Đã lưu giao dịch trên máy chủ.");
                  })
                }
              >
                Xác nhận giao dịch
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

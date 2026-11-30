import { CampusArt, ClubBadge } from "./ClubArt";
import { useCallback, useEffect, useRef, useState } from "react";
import { GameService } from "../application/service";
import { friendly, type Command } from "../application/commands";
import { CONFIG } from "../content/config";
import { autoLineup } from "../domain/team";
import { CAMPAIGN, campaignOpponent } from "../content/opponents";
import { TEMPLATE_BY_ID } from "../content/players";
import {
  type Attr,
  type MatchSession,
  type Player,
  type SaveEnvelope,
} from "../domain/types";
import { advance, resume } from "../engine/match";
import type { SaveRow } from "../storage/database";
import {
  parseImport,
  readReplay,
  verify,
  type ReplayArchive,
} from "../storage/envelope";
import { ClubHub, type MatchRequest } from "./ClubHub";
import { MatchLobby } from "./MatchLobby";
import { SquadView } from "./SquadView";
import { TutorialGuide } from "./TutorialGuide";
import { Icon } from "./Icon";
import { NAV, GROUPS, pageFromHash, type Page } from "./navigation";
import { MatchView } from "./MatchView";
import { RecruitmentView } from "./RecruitmentView";
import { TrainingView } from "./TrainingView";
import { CampaignView } from "./CampaignView";
import { LeagueView } from "./LeagueView";
import { Profile, money } from "./shared";
function savedAt(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })
    : "Chưa xác định thời gian";
}
function initialSlot() {
  try {
    const slot = sessionStorage.getItem("cau-truong-slot");
    return slot && /^slot-[123]$/.test(slot) ? slot : "slot-1";
  } catch {
    return "slot-1";
  }
}
function initialReduced() {
  try {
    const value = sessionStorage.getItem("cau-truong-reduced");
    return value === null
      ? matchMedia("(prefers-reduced-motion: reduce)").matches
      : value === "true";
  } catch {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
}
function tabOwner() {
  try {
    const current =
      sessionStorage.getItem("cau-truong-tab") ?? crypto.randomUUID();
    sessionStorage.setItem("cau-truong-tab", current);
    return current;
  } catch {
    return crypto.randomUUID();
  }
}
export default function App() {
  const [service, setService] = useState(
      () => new GameService(undefined, tabOwner()),
    ),
    [save, setSave] = useState<SaveEnvelope>(),
    [slot, setSlot] = useState(initialSlot),
    [rows, setRows] = useState<SaveRow[]>([]),
    [page, setPage] = useState<Page>(pageFromHash),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [writable, setWritable] = useState(true),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [name, setName] = useState("Bình Minh FC");
  const [selected, setSelected] = useState<string>(),
    [profile, setProfile] = useState<Player>(),
    [comparison, setComparison] = useState<Player>(),
    [attr, setAttr] = useState<Attr>("finishing"),
    [marketGroup, setMarketGroup] = useState("ALL"),
    [marketSort, setMarketSort] = useState("default"),
    [trial, setTrial] = useState<MatchSession>(),
    [reduced, setReduced] = useState(initialReduced),
    [importText, setImportText] = useState(""),
    [importPreview, setImportPreview] = useState<SaveEnvelope>(),
    [nextTier, setNextTier] = useState(0),
    [archive, setArchive] = useState<ReplayArchive>();
  const [lobby, setLobby] = useState<MatchRequest>(),
    [helpExpanded, setHelpExpanded] = useState(false),
    [confirmation, setConfirmation] = useState<{
      title: string;
      description: string;
      command?: Command;
      restore?: boolean;
    }>();
  const channel = useRef<BroadcastChannel | undefined>(undefined),
    slotRef = useRef(slot),
    serviceRef = useRef(service),
    operation = useRef(false),
    process = useRef(crypto.randomUUID());
  slotRef.current = slot;
  serviceRef.current = service;
  const refreshRows = useCallback(
    async () => setRows(await service.db.list()),
    [service],
  );
  const load = useCallback(
    async (id: string, force = false) => {
      setBusy(true);
      setError("");
      setSlot(id);
      try {
        sessionStorage.setItem("cau-truong-slot", id);
      } catch {}
      try {
        const loaded = await service.load(id, force);
        setSave(loaded.save);
        setWritable(loaded.writable);
        setSelected(undefined);
        setTrial(undefined);
        setLobby(undefined);
        await refreshRows();
        channel.current?.postMessage({ type: "UPDATE", slot: id });
      } catch (e) {
        setSave(undefined);
        setError((e as Error).message);
        setRows(await service.db.list());
        setWritable(await service.db.claim(id, service.owner, force));
      } finally {
        setBusy(false);
        setLoading(false);
      }
    },
    [service, refreshRows],
  );
  useEffect(() => {
    void load(slotRef.current);
  }, [service]);
  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const bc = new BroadcastChannel("cau-truong-saves");
    channel.current = bc;
    bc.onmessage = async ({ data }) => {
      if (
        data.type === "HELLO" &&
        data.owner === serviceRef.current.owner &&
        data.process !== process.current
      )
        bc.postMessage({ type: "DUPLICATE", target: data.process });
      if (data.type === "DUPLICATE" && data.target === process.current) {
        const owner = crypto.randomUUID();
        try {
          sessionStorage.setItem("cau-truong-tab", owner);
        } catch {}
        setService(new GameService(undefined, owner));
      }
      if (data.type === "UPDATE" && data.slot === slotRef.current) {
        try {
          const s = serviceRef.current;
          const row = await s.db.read(data.slot);
          setSave(row?.envelope);
          setWritable(await s.db.claim(data.slot, s.owner));
          setRows(await s.db.list());
        } catch (e) {
          setError((e as Error).message);
        }
      }
    };
    bc.postMessage({
      type: "HELLO",
      owner: service.owner,
      process: process.current,
    });
    return () => bc.close();
  }, [service]);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProfile(undefined);
        setImportPreview(undefined);
        setArchive(undefined);
        setConfirmation(undefined);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  useEffect(() => {
    if (!profile && !importPreview && !archive && !confirmation) return;
    const previous = document.activeElement as HTMLElement | null,
      dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"]'),
      dialog = dialogs[dialogs.length - 1];
    if (!dialog) return;
    const focusable = () =>
      Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href],summary,button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]',
        ),
      ).filter((el) => el.getClientRects().length > 0);
    focusable()[0]?.focus();
    const trap = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const all = focusable(),
        first = all[0],
        last = all.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    dialog.addEventListener("keydown", trap);
    return () => {
      dialog.removeEventListener("keydown", trap);
      if (previous?.isConnected) previous.focus();
    };
  }, [!!profile, !!importPreview, !!archive, !!confirmation]);
  const dispatch = useCallback(
    async (command: Command): Promise<boolean> => {
      if (!save || operation.current) return false;
      if (!writable) {
        setError("Tab này chỉ đọc. Dùng Chuyển quyền ghi để tiếp tục.");
        return false;
      }
      operation.current = true;
      setBusy(true);
      setError("");
      setNotice("");
      try {
        const updated = await service.command(save, command);
        setSave(updated);
        channel.current?.postMessage({ type: "UPDATE", slot });
        if (command.type !== "TICK") await refreshRows();
        return true;
      } catch (e) {
        setError((e as Error).message);
        if ((e as Error).name === "ConflictError") setWritable(false);
        return false;
      } finally {
        operation.current = false;
        setBusy(false);
      }
    },
    [save, writable, service, slot, refreshRows],
  );
  const send = useCallback(
    async (command: Command): Promise<void> => {
      await dispatch(command);
    },
    [dispatch],
  );
  const c = save?.payload,
    team = c?.team,
    locked = !!c?.match && c.match.state !== "SETTLED",
    disabled = busy || !writable || locked;
  async function create() {
    if (operation.current) return;
    operation.current = true;
    setBusy(true);
    setError("");
    try {
      const e = await service.create(slot, name);
      setSave(e);
      setWritable(true);
      navigate("home");
      await refreshRows();
      channel.current?.postMessage({ type: "UPDATE", slot });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }
  const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
  function prepare(request: MatchRequest) {
    setTrial(undefined);
    setLobby(request);
    navigate("match");
  }
  function begin(kind: "campaign" | "league", nodeId?: number) {
    prepare({ kind, nodeId });
  }
  function startFriendly() {
    prepare({ kind: "friendly" });
  }
  async function startPreparedMatch() {
    if (!c || !lobby || disabled) return;
    try {
      if (lobby.kind === "friendly") {
        setTrial(friendly(c, seed()));
        setLobby(undefined);
      } else if (
        await dispatch({
          type: "BEGIN",
          kind: lobby.kind,
          nodeId: lobby.nodeId,
          seed: seed(),
        })
      )
        setLobby(undefined);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function trialCommand(cmd: Command) {
    if (!trial) return;
    try {
      if (cmd.type === "TICK") setTrial(advance(trial, cmd.all));
      if (cmd.type === "RESUME") setTrial(resume(trial, cmd.plan));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function showProfile(p: Player, other?: Player) {
    setProfile(p);
    setComparison(other);
  }
  function navigate(p: Page) {
    setPage(p);
    location.hash = p;
    setError("");
    if (p === "training" && team) {
      const player =
          team.roster.find((p) => p.playerId === selected) ?? team.roster[0],
        group = TEMPLATE_BY_ID[player.templateId].group;
      setAttr(
        group === "GK"
          ? "reflexes"
          : group === "DEF"
            ? "tackling"
            : group === "MID"
              ? "passing"
              : "finishing",
      );
    }
  }
  async function confirmAction() {
    if (!confirmation) return;
    if (confirmation.restore) {
      if (!save || operation.current) return;
      operation.current = true;
      setBusy(true);
      setError("");
      try {
        const updated = await service.restore(save);
        setSave(updated);
        setLobby(undefined);
        setTrial(undefined);
        setSelected(undefined);
        await refreshRows();
        channel.current?.postMessage({ type: "UPDATE", slot });
        setConfirmation(undefined);
        setNotice("Đã khôi phục checkpoint trước trận.");
      } catch (e) {
        setError((e as Error).message);
      } finally {
        operation.current = false;
        setBusy(false);
      }
    } else if (confirmation.command && (await dispatch(confirmation.command))) {
      setConfirmation(undefined);
      setNotice(
        confirmation.command.type === "BUY"
          ? "Đã tuyển cầu thủ và lưu đội hình."
          : "Đã bán cầu thủ và lưu số dư.",
      );
    }
  }
  function exportSave() {
    if (!save) return;
    const blob = new Blob([JSON.stringify(save, null, 2)], {
        type: "application/json",
      }),
      url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = `cau-truong-${slot}-r${save.revision}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
  useEffect(() => {
    if (
      page === "market" &&
      c &&
      !c.tutorial.includes("q8") &&
      !busy &&
      writable
    )
      void send({ type: "QUEST", questId: "q8" });
  }, [page, c?.careerId, c?.tutorial.includes("q8"), busy, writable, send]);
  const currentMatch = trial ?? c?.match;
  const group = GROUPS.find((g) => g.pages.includes(page));
  const lobbyOpponent =
    lobby && c
      ? lobby.kind === "league"
        ? (() => {
            const f = c.season.fixtures.find(
              (f) =>
                f.round === c.season.round + 1 &&
                (f.home === "player" || f.away === "player"),
            );
            const opponent = c.npcTeams.find(
              (t) => t.clubId === (f?.home === "player" ? f.away : f?.home),
            );
            return opponent ? autoLineup(opponent) : undefined;
          })()
        : campaignOpponent(
            lobby.kind === "friendly"
              ? Math.max(1, Math.min(20, c.firstWins.length + 1))
              : (lobby.nodeId ?? 1),
          )
      : undefined;
  useEffect(() => {
    const change = () => {
      setPage(pageFromHash());
      setError("");
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    if (helpExpanded) {
      const guide = document.querySelector<HTMLElement>(".tutorial-guide");
      guide?.focus({ preventScroll: true });
      guide?.scrollIntoView({
        block: "start",
        behavior: reduced ? "auto" : "smooth",
      });
    }
  }, [helpExpanded]);
  useEffect(() => {
    document.getElementById("game-main")?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [page]);
  if (loading)
    return (
      <div className="loading">
        <span className="brand-ball">◈</span>
        <h1>Đang mở Cầu Trường…</h1>
        <p>Kiểm tra nội dung và bản lưu cục bộ.</p>
      </div>
    );
  return (
    <div className={`app-shell page-${page}`}>
      <a
        className="skip-link"
        href="#game-main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("game-main")?.focus();
        }}
      >
        Bỏ qua điều hướng
      </a>
      <aside
        className="sidebar"
        inert={!!profile || !!importPreview || !!archive || !!confirmation}
      >
        <a
          className="brand"
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            navigate("home");
          }}
        >
          <Icon name="match" />
          <div>
            CẦU TRƯỜNG<small>FOOTBALL CLUB MANAGER</small>
          </div>
        </a>
        <div className="sidebar-club">
          <ClubBadge name={team?.name ?? "Cầu Trường"} />
          <b>{team?.name ?? "CLB của bạn"}</b>
          <small>
            {c
              ? `Cấp quản lý ${c.managerLevel} · Mùa ${c.season.seasonId.replace("season-", "")}`
              : "Hành trình bắt đầu từ đây"}
          </small>
        </div>
        <nav aria-label="Điều hướng chính">
          {GROUPS.map((g) => (
            <button
              className={group?.id === g.id ? "nav-item active" : "nav-item"}
              key={g.id}
              aria-current={group?.id === g.id ? "page" : undefined}
              onClick={() => navigate(g.pages[0])}
            >
              <Icon name={g.icon} />
              <span>{g.label}</span>
              {g.id === "play" && locked && <i />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="stadium-lines" aria-hidden="true" />
          <span className="status-dot" /> Chơi đơn · Lưu trên máy
          <small>Bản hoạt hình 0.4</small>
          <button
            className={page === "saves" ? "system-nav active" : "system-nav"}
            onClick={() => navigate("saves")}
          >
            <Icon name="settings" /> Quản lý bản lưu
          </button>
        </div>
      </aside>
      <div
        className="main-shell"
        inert={!!profile || !!importPreview || !!archive || !!confirmation}
      >
        <header className="topbar">
          <div>
            <span className="eyebrow">{team?.name ?? "CHÀO MỪNG HLV"}</span>
            <strong>{NAV.find((n) => n[0] === page)?.[1]}</strong>
          </div>
          <div className="resources">
            {c && (
              <>
                <span>
                  Ngày <b>{c.worldDay}</b>
                </span>
                <span className="training-resource">
                  <Icon name="training" /> <b>{c.trainingLeft}/3</b>
                  <span className="sr-only">lượt tập</span>
                </span>
                <span className="wallet">
                  <span className="coin" aria-hidden="true">
                    C
                  </span>
                  <b data-testid="money">{money(c.money)}</b>
                </span>
              </>
            )}
            <a className="online-entry" href="#online" aria-label="Online · Tài khoản">
              Online · Tài khoản
            </a>
            <button className="save-status" onClick={() => navigate("saves")}>
              <Icon name="save" />
              <span>
                {busy
                  ? "Đang lưu…"
                  : error
                    ? "Kiểm tra thông báo"
                    : !writable
                      ? "Chỉ đọc"
                      : save
                        ? "Đã lưu"
                        : "Ô lưu"}
              </span>
            </button>
            <button
              className="icon-button"
              aria-label="Mở sổ tay HLV"
              aria-pressed={helpExpanded}
              onClick={() => setHelpExpanded((v) => !v)}
            >
              ?
            </button>
          </div>
        </header>
        {group && group.pages.length > 1 && (
          <nav className="page-tabs" aria-label={`Các màn ${group.label}`}>
            {group.pages.map((id) => (
              <button
                key={id}
                aria-current={page === id ? "page" : undefined}
                className={page === id ? "active" : ""}
                onClick={() => navigate(id)}
              >
                {NAV.find((n) => n[0] === id)![1]}
                {id === "match" && locked && <span className="status-dot" />}
              </button>
            ))}
          </nav>
        )}
        <main id="game-main" tabIndex={-1}>
          {error && (
            <div role="alert" className="alert">
              <b>Chưa thể thực hiện.</b> {error}
              <button
                onClick={() => setError("")}
                aria-label="Đóng thông báo lỗi"
              >
                ✕
              </button>
            </div>
          )}
          {notice && (
            <div role="status" className="notice">
              {notice}
            </div>
          )}
          {!writable && (
            <div className="alert">
              Tab này chỉ đọc. Tab khác giữ quyền ghi.{" "}
              <button disabled={busy} onClick={() => void load(slot, true)}>
                Chuyển quyền ghi sang tab này
              </button>
            </div>
          )}
          {locked &&
            ["market", "training", "campaign", "league"].includes(page) && (
              <p className="notice">
                <Icon name="warning" /> Các hoạt động CLB đang khóa trong trận
                chính thức.
                <button
                  onClick={() => {
                    setLobby(undefined);
                    navigate("match");
                  }}
                >
                  Tiếp tục trận đấu
                </button>
              </p>
            )}
          {!c || !team ? (
            <section className="welcome">
              <CampusArt />
              <p className="eyebrow">
                MỖI CLB LỚN ĐỀU BẮT ĐẦU TỪ MỘT QUYẾT ĐỊNH
              </p>
              <h1>
                Viết câu chuyện
                <br />
                bóng đá của bạn.
              </h1>
              <p>
                16 cầu thủ. Một sân cỏ. Và bạn trên băng ghế huấn luyện.
                <br />
                Xây đội, tìm lối chơi và chinh phục 20 thử thách.
              </p>
              <div className="create-club">
                <label>
                  Tên câu lạc bộ
                  <input
                    aria-label="Tên câu lạc bộ"
                    maxLength={32}
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <button
                  className="primary"
                  disabled={busy || !writable}
                  onClick={() => void create()}
                >
                  Thành lập CLB →
                </button>
              </div>
              <div className="welcome-facts">
                <span>
                  <b>40.000</b>Ngân sách ban đầu
                </span>
                <span>
                  <b>16</b>Cầu thủ khởi đầu
                </span>
                <span>
                  <b>14 vòng</b>Một mùa để vươn lên
                </span>
              </div>
              {page === "saves" && (
                <p>
                  Chọn một trong 3 ô phía trên. Bạn có thể nhập bản lưu ở mục
                  bên dưới.
                </p>
              )}
            </section>
          ) : (
            <>
              {team.roster.some((p) => !p.templateId.startsWith("real-")) && (
                <p className="notice">
                  Đội hình từ bản lưu cũ được giữ để bảo toàn tiến trình. Các
                  đợt tuyển mới dùng danh mục 500 cầu thủ thật.
                </p>
              )}
              {page === "home" && (
                <ClubHub
                  career={c}
                  disabled={disabled}
                  locked={locked}
                  onNavigate={navigate}
                  onPrepare={prepare}
                  onRest={() => void send({ type: "REST" })}
                />
              )}

              {page === "squad" && (
                <SquadView
                  career={c}
                  selected={selected}
                  onSelect={setSelected}
                  onProfile={showProfile}
                  onSend={send}
                  disabled={disabled}
                  locked={locked}
                  onFriendly={startFriendly}
                  onSell={(p) =>
                    setConfirmation({
                      title: `Bán ${TEMPLATE_BY_ID[p.templateId].name}?`,
                      description: `CLB nhận ${money(Math.floor(TEMPLATE_BY_ID[p.templateId].buyPrice * CONFIG.sellRatio))} tiền. Cần giữ ít nhất 16 người và 2 thủ môn.`,
                      command: { type: "SELL", playerId: p.playerId },
                    })
                  }
                />
              )}

              {page === "market" && (
                <RecruitmentView
                  career={c}
                  disabled={disabled}
                  group={marketGroup}
                  sort={marketSort}
                  onGroup={setMarketGroup}
                  onSort={setMarketSort}
                  onProfile={showProfile}
                  onBuy={(id) => {
                    const t = TEMPLATE_BY_ID[id];
                    setConfirmation({
                      title: `Tuyển ${t.name}?`,
                      description: `Chi phí ${money(t.buyPrice)} tiền. Số dư sau tuyển: ${money(c.money - t.buyPrice)}. Quân số: ${team.roster.length + 1}/22.`,
                      command: { type: "BUY", templateId: id },
                    });
                  }}
                />
              )}

              {page === "training" && (
                <TrainingView
                  career={c}
                  selected={selected}
                  attr={attr}
                  onSelect={setSelected}
                  onAttr={setAttr}
                  disabled={disabled}
                  onSend={send}
                  onProfile={showProfile}
                />
              )}

              {page === "campaign" && (
                <CampaignView
                  career={c}
                  disabled={disabled}
                  onPrepare={(nodeId) => begin("campaign", nodeId)}
                  onScout={showProfile}
                />
              )}

              {page === "league" && (
                <LeagueView
                  career={c}
                  disabled={disabled}
                  nextTier={nextTier}
                  onTier={setNextTier}
                  onPrepare={() => begin("league")}
                  onNewSeason={() =>
                    void send({ type: "NEW_SEASON", tier: nextTier })
                  }
                />
              )}

              {page === "match" &&
                (lobby && lobbyOpponent ? (
                  <MatchLobby
                    career={c}
                    request={lobby}
                    opponent={lobbyOpponent}
                    busy={busy}
                    disabled={disabled}
                    onStart={() => void startPreparedMatch()}
                    onSquad={() => navigate("squad")}
                    onCancel={() => {
                      setLobby(undefined);
                      navigate("home");
                    }}
                  />
                ) : currentMatch ? (
                  <MatchView
                    key={currentMatch.matchId}
                    session={currentMatch}
                    send={trial ? trialCommand : send}
                    busy={busy}
                    readonly={!writable && !trial}
                    reduced={reduced}
                    onReduced={(value) => {
                      setReduced(value);
                      try {
                        sessionStorage.setItem(
                          "cau-truong-reduced",
                          String(value),
                        );
                      } catch {}
                    }}
                    settlement={c.settlements.find(
                      (s) => s.matchId === currentMatch.matchId,
                    )}
                    onLeave={() => {
                      if (trial) {
                        if (trial.stats[0].shots + trial.stats[1].shots > 0)
                          void send({ type: "QUEST", questId: "q5" });
                        setTrial(undefined);
                      }
                      navigate("home");
                    }}
                  />
                ) : (
                  <section className="empty-state">
                    <span>◉</span>
                    <h1>Sân cỏ đang chờ bạn.</h1>
                    <p>Chọn một thử thách hoặc thi đấu vòng giải tiếp theo.</p>
                    <button
                      className="primary"
                      onClick={() => navigate("campaign")}
                    >
                      Đến chiến dịch →
                    </button>
                    <button disabled={disabled} onClick={startFriendly}>
                      Giao hữu thử nghiệm
                    </button>
                  </section>
                ))}
            </>
          )}
          {page === "saves" && (
            <>
              <div className="section-heading">
                <div>
                  <p className="eyebrow">TIẾN TRÌNH THUỘC VỀ BẠN</p>
                  <h1>Quản lý bản lưu</h1>
                  <p className="muted">
                    Tiến trình được tự động lưu trên máy này. Xuất tệp JSON để
                    giữ một bản sao an toàn.
                  </p>
                  <label className="save-select">
                    Ô lưu đang mở
                    <select
                      aria-label="Ô lưu"
                      value={slot}
                      disabled={busy}
                      onChange={(e) => void load(e.target.value)}
                    >
                      {[1, 2, 3].map((i) => (
                        <option key={i} value={`slot-${i}`}>
                          Ô {i}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
              <div className="save-grid">
                {[1, 2, 3].map((i) => {
                  const row = rows.find((r) => r.id === `slot-${i}`);
                  let title = "Ô trống";
                  try {
                    if (row) title = verify(row.envelope).payload.team.name;
                  } catch {
                    title = "Bản lưu hỏng · Hãy nhập bản sao tốt";
                  }
                  return (
                    <section
                      className={`panel ${slot === `slot-${i}` ? "current-save" : ""}`}
                      key={i}
                    >
                      <p className="eyebrow">
                        Ô {i} {slot === `slot-${i}` ? "· ĐANG CHỌN" : ""}
                      </p>
                      <h3>{title}</h3>
                      {row && (
                        <p>Đã lưu lúc {savedAt(row.envelope.updatedAt)}</p>
                      )}
                      <button
                        disabled={busy}
                        onClick={() => void load(`slot-${i}`)}
                      >
                        Mở ô {i}
                      </button>
                    </section>
                  );
                })}
              </div>
              <div className="split">
                <section className="panel">
                  <h3>Sao lưu JSON</h3>
                  <p>
                    Xuất tệp để sao lưu hoặc chuyển CLB sang thiết bị khác. Tệp
                    nhập được kiểm tra và cho xem trước khi thay thế.
                  </p>
                  <button
                    disabled={!save}
                    className="primary"
                    onClick={exportSave}
                  >
                    Xuất JSON ô đang chọn
                  </button>
                  <label>
                    Nhập tệp JSON (tối đa 10 MB)
                    <input
                      aria-label="Nhập tệp JSON"
                      type="file"
                      accept=".json,application/json"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          if (file.size > 10 * 1024 * 1024)
                            throw new Error("Tệp lớn hơn giới hạn 10 MB");
                          const text = await file.text();
                          setImportText(text);
                          setImportPreview(parseImport(text));
                          setError("");
                        } catch (error) {
                          setError((error as Error).message);
                        }
                        e.target.value = "";
                      }}
                    />
                  </label>
                </section>
                <section className="panel">
                  <h3>Điểm lưu trước trận</h3>
                  <p>
                    Giữ một điểm lưu gần nhất trước khi bắt đầu trận chính thức.
                    Khôi phục sẽ quay tiến trình về thời điểm đó.
                  </p>
                  <button
                    disabled={
                      busy ||
                      !writable ||
                      !save ||
                      !rows.find((r) => r.id === slot)?.checkpoint
                    }
                    onClick={() =>
                      setConfirmation({
                        title: "Khôi phục trước trận?",
                        description:
                          "Tiến trình sẽ quay về thời điểm trước trận gần nhất. Bạn có thể xuất JSON trước khi khôi phục để giữ bản hiện tại.",
                        restore: true,
                      })
                    }
                  >
                    Khôi phục checkpoint trước trận
                  </button>
                  <label>
                    Xem lại trận từ tệp JSON
                    <input
                      type="file"
                      aria-label="Đọc replay JSON"
                      accept=".json,application/json"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          if (file.size > 10 * 1024 * 1024)
                            throw new Error("Tệp lớn hơn giới hạn 10 MB");
                          setArchive(readReplay(await file.text()));
                        } catch (error) {
                          setError((error as Error).message);
                        }
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <p className="muted">
                    Xem diễn biến đã lưu. Chế độ này không thay đổi tiến trình
                    hoặc phần thưởng CLB.
                  </p>
                  <p className="muted">
                    Nếu chơi ở nhiều tab, chỉ một tab được thay đổi tiến trình.
                    Dùng Chuyển quyền ghi để tiếp tục ở tab này.
                  </p>
                  <button disabled={busy} onClick={() => void load(slot, true)}>
                    Chuyển quyền ghi sang tab này
                  </button>
                </section>
              </div>
            </>
          )}
          {c && (page !== "match" || helpExpanded) && (
            <TutorialGuide
              career={c}
              page={page}
              expanded={helpExpanded}
              onExpand={() => setHelpExpanded((v) => !v)}
              onNavigate={navigate}
              disabled={busy || !writable}
              onSkip={() => void send({ type: "SKIP_TUTORIAL" })}
            />
          )}
          <footer>
            {" "}
            CẦU TRƯỜNG{" "}
            <span>
              500 cầu thủ thật · Chỉ số do game thiết kế · CLB giả lập
            </span>
            <small>
              {save ? "Tiến trình lưu trên máy này" : "Chưa có bản lưu"}
            </small>
          </footer>
        </main>
      </div>
      {confirmation && (
        <div className="modal-backdrop">
          <section
            className="modal confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={
              confirmation.restore ? "Xác nhận khôi phục" : "Xác nhận giao dịch"
            }
          >
            <p className="eyebrow">QUYẾT ĐỊNH CỦA HLV</p>
            <h2>{confirmation.title}</h2>
            <p>{confirmation.description}</p>
            {error && (
              <p className="alert" role="alert">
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
                disabled={
                  busy || !writable || (!confirmation.restore && locked)
                }
                onClick={() => void confirmAction()}
              >
                {busy
                  ? "Đang lưu…"
                  : confirmation.restore
                    ? "Xác nhận khôi phục"
                    : confirmation.command?.type === "BUY"
                      ? "Xác nhận tuyển"
                      : "Xác nhận bán"}
              </button>
            </div>
          </section>
        </div>
      )}
      {profile && (
        <Profile
          player={
            team?.roster.find((p) => p.playerId === profile.playerId) ?? profile
          }
          compare={comparison}
          roster={team?.roster}
          onClose={() => {
            setProfile(undefined);
            setComparison(undefined);
          }}
        />
      )}
      {importPreview && (
        <div className="modal-backdrop">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Xem trước bản nhập"
          >
            <p className="eyebrow">XEM TRƯỚC NHẬP JSON</p>
            <h2>{importPreview.payload.team.name}</h2>
            {error && (
              <p className="alert" role="alert">
                {error}
              </p>
            )}
            <p>
              Ngày {importPreview.payload.worldDay} ·{" "}
              {money(importPreview.payload.money)} tiền ·{" "}
              {importPreview.payload.team.roster.length} cầu thủ
            </p>
            <p>
              Đích: <b>{slot}</b>.{" "}
              {rows.some((r) => r.id === slot)
                ? "Bản lưu hiện có trong ô này sẽ được thay thế."
                : "Ô đang trống."}
            </p>
            <div className="action-row">
              <button onClick={() => setImportPreview(undefined)}>Hủy</button>
              <button
                className="primary"
                disabled={busy || !writable}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const e = await service.import(slot, importText, true);
                    setSave(e);
                    setLobby(undefined);
                    setTrial(undefined);
                    setSelected(undefined);
                    setImportPreview(undefined);
                    setNotice("Nhập bản lưu thành công.");
                    await refreshRows();
                    channel.current?.postMessage({ type: "UPDATE", slot });
                  } catch (e) {
                    setError((e as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Xác nhận nhập vào {slot}
              </button>
            </div>
          </section>
        </div>
      )}
      {archive && (
        <div className="modal-backdrop">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="Replay từ tệp"
          >
            <button className="close" onClick={() => setArchive(undefined)}>
              Đóng replay ✕
            </button>
            <p className="eyebrow">NHẬT KÝ ĐÃ LƯU · CHỈ ĐỌC</p>
            <h2>
              {archive.names[0]} {archive.score.join(" : ")} {archive.names[1]}
            </h2>
            <p>
              Phút {archive.tick} · Engine {archive.engine} · Seed{" "}
              {archive.seed}
            </p>
            <p>
              Không chạy lại mô phỏng và không sửa ô lưu. Mã người tham gia được
              giữ nguyên kể cả khi nội dung cũ không còn hỗ trợ.
            </p>
            <ol className="event-log">
              {archive.events.map((e, i) => (
                <li key={i}>
                  <time>{e.tick}′</time>
                  <div>
                    <b>
                      {
                        (
                          {
                            CHANCE_STARTED: "Bắt đầu cơ hội",
                            BUILDUP_LOST: "Mất bóng",
                            SHOT_OFF_TARGET: "Sút ra ngoài",
                            SAVE: "Cứu thua",
                            GOAL: "Bàn thắng",
                            HALFTIME: "Giờ nghỉ",
                            SUBSTITUTION: "Thay người",
                            FULLTIME: "Kết thúc",
                          } as Record<string, string>
                        )[e.type]
                      }
                    </b>
                    <small>
                      {e.teamId} · {e.actorIds.join(" / ")}
                    </small>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </div>
  );
}

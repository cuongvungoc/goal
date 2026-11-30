import { LockerArt, ClubBadge } from "./ClubArt";
import { PlayerAvatar } from "./PlayerAvatar";
import { useEffect, useRef, useState } from "react";
import { overall } from "../domain/overall";
import type { HalfPlan, MatchEvent, MatchSession, Team } from "../domain/types";
import { CONFIG, FORMATIONS, LABELS } from "../content/config";
import { TEMPLATE_BY_ID } from "../content/players";
import { defaultPlan } from "../engine/match";
import { validateLineup } from "../domain/team";
import { FormationPitch, MatchPitch } from "./Pitch";
import { Rating, TacticsEditor, money } from "./shared";
import { Icon } from "./Icon";
import type { Command } from "../application/commands";
const EVENT_LABELS = {
  CHANCE_STARTED: "Bắt đầu cơ hội",
  BUILDUP_LOST: "Mất bóng khi triển khai",
  SHOT_OFF_TARGET: "Sút ra ngoài",
  SAVE: "Thủ môn cứu thua",
  GOAL: "VÀO! Bàn thắng",
  HALFTIME: "Nghỉ giữa hiệp",
  SUBSTITUTION: "Thay người",
  FULLTIME: "Kết thúc trận",
};
function initialSpeed() {
  try {
    const n = Number(sessionStorage.getItem("cau-truong-speed"));
    return [1, 2, 4].includes(n) ? n : 1;
  } catch {
    return 1;
  }
}
export function MatchView({
  session,
  send,
  busy,
  reduced,
  onReduced,
  settlement,
  onLeave,
  readonly = false,
  external,
}: {
  session: MatchSession;
  send: (c: Command) => Promise<void>;
  busy: boolean;
  reduced: boolean;
  onReduced: (v: boolean) => void;
  settlement?: { walletDelta: number; xpDelta: number };
  onLeave: () => void;
  readonly?: boolean;
  external?: { pvp: boolean; submitted?: boolean; plan?: HalfPlan };
}) {
  const [audioEnabled, setAudioEnabled] = useState(false),
    [audioError, setAudioError] = useState(""),
    audio = useRef<AudioContext | null>(null),
    played = useRef("");
  const [speed, setSpeed] = useState(initialSpeed),
    [playing, setPlaying] = useState(false),
    [textOnly, setTextOnly] = useState(false),
    [tab, setTab] = useState<"highlights" | "stats" | "log">("highlights"),
    [plan, setPlan] = useState<HalfPlan>(() => defaultPlan(session.teams[0])),
    [selected, setSelected] = useState<string>();
  const [celebrating, setCelebrating] = useState<MatchEvent>();
  const pageHeading = useRef<HTMLHeadingElement>(null);
  const halfHeading = useRef<HTMLHeadingElement>(null),
    lastGoal = session.events.filter((e) => e.type === "GOAL").at(-1),
    seenGoal = useRef(lastGoal?.eventId);
  useEffect(() => {
    if (session.state === "HALFTIME") {
      setPlan(defaultPlan(session.teams[0]));
      setSelected(undefined);
      setPlaying(false);
      halfHeading.current?.focus({ preventScroll: true });
      halfHeading.current?.scrollIntoView({ block: "start", behavior: "auto" });
    }
  }, [session.state, session.matchId]);
  useEffect(() => {
    if (
      external?.pvp ||
      !playing ||
      busy ||
      readonly ||
      session.state !== "STARTED"
    )
      return;
    const timer = setTimeout(() => void send({ type: "TICK" }), 750 / speed);
    return () => clearTimeout(timer);
  }, [
    playing,
    busy,
    readonly,
    session.tick,
    session.state,
    speed,
    send,
    external?.pvp,
  ]);
  useEffect(() => {
    if (external?.submitted && external.plan) setPlan(external.plan);
  }, [external?.submitted, external?.plan]);
  useEffect(() => {
    if (!lastGoal || seenGoal.current === lastGoal.eventId) return;
    seenGoal.current = lastGoal.eventId;
    if (session.tick !== lastGoal.tick) return;
    setCelebrating(lastGoal);
    const timer = setTimeout(() => setCelebrating(undefined), 2600);
    return () => clearTimeout(timer);
  }, [lastGoal?.eventId]);
  useEffect(() => {
    const event = session.events.at(-1);
    if (
      !audioEnabled ||
      !audio.current ||
      !event ||
      event.eventId === played.current ||
      !["GOAL", "FULLTIME"].includes(event.type)
    )
      return;
    played.current = event.eventId;
    const ctx = audio.current,
      osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = event.type === "GOAL" ? 880 : 440;
    gain.gain.setValueAtTime(0.045, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.23);
  }, [session.events, audioEnabled]);
  useEffect(
    () => () => {
      void audio.current?.close();
    },
    [],
  );
  const sideNames = session.teams.map((t) => t.name),
    isHalf = session.state === "HALFTIME",
    done = ["COMPLETED", "SETTLED"].includes(session.state);
  useEffect(() => {
    if (done) {
      pageHeading.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [done]);
  const actor = (id: string) => {
    for (const team of session.teams) {
      const p = team.roster.find((p) => p.playerId === id);
      if (p) return TEMPLATE_BY_ID[p.templateId].name;
    }
    return id;
  };
  const incoming = plan.lineup.filter(
      (id) => !session.teams[0].lineup.includes(id),
    ),
    outgoing = session.teams[0].lineup.filter(
      (id) => !plan.lineup.includes(id),
    );
  const planTeam: Team = {
    ...session.teams[0],
    ...plan,
    bench: [
      ...session.teams[0].bench.filter((id) => !incoming.includes(id)),
      ...outgoing,
    ],
  };
  const changes = incoming.length;
  let planError = "";
  if (isHalf) {
    try {
      if (changes > CONFIG.maxSubs)
        throw new Error(
          `Chỉ được thay tối đa ${CONFIG.maxSubs} người. Hoàn tác hoặc chọn lại đội.`,
        );
      validateLineup(planTeam);
    } catch (e) {
      planError = (e as Error).message;
    }
  }
  const outcome =
    session.score[0] > session.score[1]
      ? "Chiến thắng"
      : session.score[0] === session.score[1]
        ? "Chia điểm"
        : "Thất bại";
  function assign(id: string, slot: number) {
    if (![...session.teams[0].lineup, ...session.teams[0].bench].includes(id))
      return;
    const lineup = [...plan.lineup],
      old = lineup[slot],
      existing = lineup.indexOf(id);
    lineup[slot] = id;
    if (existing >= 0) lineup[existing] = old;
    setPlan({ ...plan, lineup });
  }
  function changeSpeed(n: number) {
    setSpeed(n);
    try {
      sessionStorage.setItem("cau-truong-speed", String(n));
    } catch {}
  }
  async function toggleAudio() {
    try {
      if (!audio.current) audio.current = new AudioContext();
      await audio.current.resume();
      setAudioEnabled((v) => !v);
      setAudioError("");
    } catch {
      setAudioError(
        "Trình duyệt chưa bật được âm thanh. Bạn vẫn có thể theo dõi trận bằng hình ảnh và nhật ký.",
      );
    }
  }
  const goals = session.events.filter((e) => e.type === "GOAL");
  const visibleEvents = [...session.events]
    .reverse()
    .filter(
      (e) =>
        tab === "log" || !["CHANCE_STARTED", "BUILDUP_LOST"].includes(e.type),
    );
  return (
    <div className={`match-experience ${reduced ? "motion-reduced" : ""}`}>
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            {session.type === "friendly"
              ? "GIAO HỮU · KHÔNG TIÊU HAO"
              : session.type === "league"
                ? "GIẢI QUỐC NỘI"
                : `CHIẾN DỊCH · MÀN ${session.nodeId}`}
          </p>
          <h1 ref={pageHeading} tabIndex={-1}>
            {done ? "Sau trận đấu" : isHalf ? "Phòng thay đồ" : "Ngày thi đấu"}
          </h1>
        </div>
        <span className="match-clock">
          <span
            className={
              !done && !isHalf && (external?.pvp || playing) ? "status-dot" : ""
            }
          />
          {isHalf
            ? "Giờ nghỉ"
            : done
              ? "90′ · Toàn trận"
              : `${session.tick}′ · ${session.tick < 45 ? "Hiệp 1" : "Hiệp 2"}`}
        </span>
      </div>
      <section
        className={`scoreboard ${done ? "fulltime-score" : ""}`}
        aria-label="Bảng tỷ số"
      >
        <div>
          <ClubBadge className="small" name={sideNames[0]} />
          <h2>{sideNames[0]}</h2>
          <small>
            {LABELS.attack[session.teams[0].tactics.attack]} /{" "}
            {LABELS.defense[session.teams[0].tactics.defense]}
          </small>
        </div>
        <div className="score-center">
          <span className="eyebrow">
            {done
              ? outcome
              : isHalf
                ? "HẾT HIỆP 1"
                : external?.pvp || playing
                  ? "ĐANG THI ĐẤU"
                  : "SẴN SÀNG KHI BẠN MUỐN"}
          </span>
          <strong>
            {session.score[0]} <span>:</span> {session.score[1]}
          </strong>
          <small>
            {goals.length
              ? `${goals.length} bàn thắng trong trận`
              : "Mọi cơ hội đều có thể tạo khác biệt"}
          </small>
        </div>
        <div>
          <ClubBadge className="small" name={sideNames[1]} away />
          <h2>{sideNames[1]}</h2>
          <small>
            {LABELS.attack[session.teams[1].tactics.attack]} /{" "}
            {LABELS.defense[session.teams[1].tactics.defense]}
          </small>
        </div>
      </section>
      {isHalf && (
        <section className="panel halftime" aria-label="Điều chỉnh giờ nghỉ">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">CHỈ ĐẠO TRONG PHÒNG THAY ĐỒ</p>
              <h2 ref={halfHeading} tabIndex={-1}>
                45 phút để tạo khác biệt
              </h2>
            </div>
            <span className={changes > 3 ? "pill negative" : "pill"}>
              Đã chọn {changes} / {CONFIG.maxSubs} thay người
            </span>
          </div>
          <LockerArt />
          <div className="halftime-grid">
            <div>
              <label>
                Sơ đồ giờ nghỉ
                <select
                  aria-label="Sơ đồ giờ nghỉ"
                  disabled={readonly || busy}
                  value={plan.formation}
                  onChange={(e) =>
                    setPlan({
                      ...plan,
                      formation: e.target.value as HalfPlan["formation"],
                    })
                  }
                >
                  {Object.keys(FORMATIONS).map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
              <FormationPitch
                team={planTeam}
                selected={selected}
                disabled={busy || readonly}
                onSlot={(slot) => {
                  if (selected) assign(selected, slot);
                }}
                onDropPlayer={assign}
              />
              <Rating team={planTeam} />
              <p className="muted">
                Người rời sân không quay lại. Chỉ dùng dự bị đã đăng ký.
              </p>
            </div>
            <div>
              <label>
                Người đá chính / dự bị
                <select
                  aria-label="Người đá chính / dự bị"
                  value={selected ?? ""}
                  disabled={readonly || busy}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  <option value="">Chọn cầu thủ để gán</option>
                  {[...session.teams[0].lineup, ...session.teams[0].bench].map(
                    (id) => {
                      const p = session.teams[0].roster.find(
                        (p) => p.playerId === id,
                      )!;
                      return (
                        <option key={id} value={id}>
                          {actor(id)} ·{" "}
                          {TEMPLATE_BY_ID[p.templateId].positions.join("/")} ·
                          OVR {overall(p)} · {Math.round(p.stamina)}%
                        </option>
                      );
                    },
                  )}
                </select>
              </label>
              <div className="halftime-bench">
                {session.teams[0].bench.map((id) => {
                  const p = session.teams[0].roster.find(
                    (p) => p.playerId === id,
                  )!;
                  return (
                    <button
                      key={id}
                      disabled={readonly || busy}
                      aria-pressed={selected === id}
                      onClick={() => setSelected(id)}
                    >
                      <PlayerAvatar
                        identity={p.templateId}
                        number={TEMPLATE_BY_ID[p.templateId].positions[0]}
                        kit={
                          TEMPLATE_BY_ID[p.templateId].group === "GK"
                            ? "keeper"
                            : "home"
                        }
                      />
                      <span>
                        {actor(id)}
                        <small>
                          {Math.round(p.stamina)}% thể lực{" "}
                          {incoming.includes(id) ? "· Đã chọn vào sân" : ""}
                        </small>
                      </span>
                    </button>
                  );
                })}
              </div>
              <TacticsEditor
                value={plan.tactics}
                disabled={readonly || busy}
                onChange={(tactics) => setPlan({ ...plan, tactics })}
              />
              {planError && (
                <p role="alert" className="warning">
                  <Icon name="warning" />
                  {planError}
                </p>
              )}
              <div className="half-actions">
                <button
                  disabled={busy || readonly}
                  onClick={() => setPlan(defaultPlan(session.teams[0]))}
                >
                  Hoàn tác
                </button>
                <button
                  className="primary"
                  disabled={busy || readonly || !!planError}
                  onClick={() => {
                    setPlaying(true);
                    void send({ type: "RESUME", plan });
                  }}
                >
                  {external?.pvp
                    ? external.submitted
                      ? "Đã gửi — chờ đối thủ"
                      : "Xác nhận kế hoạch PvP"
                    : "Xác nhận & bắt đầu hiệp 2"}{" "}
                  <Icon name="arrow" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
      {done && (
        <section
          className={`result-box panel ${settlement ? "settled-result" : ""}`}
          aria-label="Kết quả và phần thưởng"
        >
          <div className="result-team" aria-hidden="true">
            {session.teams[0].lineup.slice(0, 3).map((id, i) => {
              const p = session.teams[0].roster.find((p) => p.playerId === id)!;
              return (
                <PlayerAvatar
                  key={id}
                  identity={p.templateId}
                  number={String(i + 1)}
                  expression={
                    session.score[0] > session.score[1]
                      ? "happy"
                      : session.score[0] < session.score[1]
                        ? "sad"
                        : "neutral"
                  }
                />
              );
            })}
          </div>
          <div>
            <p className="eyebrow">
              {session.type === "friendly"
                ? "THỬ NGHIỆM HOÀN TẤT"
                : settlement
                  ? "KẾT QUẢ ĐÃ ĐƯỢC LƯU"
                  : "KẾT QUẢ TRẬN ĐẤU"}
            </p>
            <h2>
              {session.type === "friendly"
                ? "Giao hữu hoàn tất"
                : settlement
                  ? "Đã nhận thưởng & lưu"
                  : "Hoàn tất trận đấu"}
            </h2>
            <p className="muted">
              {session.type === "friendly"
                ? "Tiền, XP, thể lực và ngày của CLB được giữ nguyên."
                : settlement
                  ? "Tiếp tục hành trình với đội bóng của bạn."
                  : "Lưu kết quả để nhận thưởng và cập nhật hành trình CLB."}
            </p>
          </div>
          {settlement ? (
            <>
              <div className="reward-metrics">
                <span>
                  Tiền ròng
                  <b>
                    {settlement.walletDelta >= 0 ? "+" : ""}
                    {money(settlement.walletDelta)}
                  </b>
                </span>
                <span>
                  Kinh nghiệm<b>+{settlement.xpDelta} XP</b>
                </span>
                <span>
                  Lượt huấn luyện<b>3 / 3</b>
                </span>
              </div>
              <button className="primary" onClick={onLeave}>
                Về CLB <Icon name="arrow" />
              </button>
            </>
          ) : session.type === "friendly" ? (
            <button className="primary" onClick={onLeave}>
              {external?.pvp ? "Về sảnh PvP" : "Về CLB"} <Icon name="arrow" />
            </button>
          ) : (
            <button
              className="primary large"
              disabled={busy || readonly}
              onClick={() =>
                void send({
                  type: "SETTLE",
                  commandId: `ui:${session.matchId}`,
                })
              }
            >
              {busy ? "Đang lưu kết quả…" : "Nhận thưởng & tiếp tục"}{" "}
              <Icon name="arrow" />
            </button>
          )}
        </section>
      )}
      <div className="match-layout">
        <section className="panel match-main">
          <div className="panel-heading">
            <h2>
              <Icon name="match" />
              {isHalf
                ? "Diễn biến hiệp 1"
                : done
                  ? "Toàn cảnh trận đấu"
                  : "Sân thi đấu"}
            </h2>
            <label className="check">
              <input
                type="checkbox"
                checked={textOnly}
                onChange={(e) => {
                  setTextOnly(e.target.checked);
                  if (e.target.checked) setTab("log");
                }}
              />{" "}
              Chỉ nhật ký
            </label>
          </div>
          <div className="broadcast-pitch">
            {!textOnly && <MatchPitch session={session} reduced={reduced} />}
            <div className="goal-announcement" role="status">
              {celebrating && (
                <div key={celebrating.eventId}>
                  <span>VÀO!</span>
                  <b>{actor(celebrating.actorIds[0])}</b>
                  <small>
                    {celebrating.tick}′ ·{" "}
                    {
                      session.teams.find((t) => t.clubId === celebrating.teamId)
                        ?.name
                    }
                  </small>
                </div>
              )}
            </div>
          </div>
          {!external?.pvp && !done && !isHalf && (
            <div className="match-controls" aria-label="Điều khiển trận đấu">
              <button
                className="primary"
                disabled={busy || readonly || session.state !== "STARTED"}
                onClick={() => setPlaying((v) => !v)}
              >
                <Icon name="play" />
                {playing
                  ? "Tạm dừng"
                  : session.tick === 0
                    ? "Bắt đầu diễn biến"
                    : "Phát diễn biến"}
              </button>
              <div className="segmented" aria-label="Tốc độ trận">
                {[1, 2, 4].map((s) => (
                  <button
                    aria-pressed={speed === s}
                    key={s}
                    onClick={() => changeSpeed(s)}
                  >
                    {s}×
                  </button>
                ))}
              </div>
              <button
                disabled={busy || session.state !== "STARTED" || readonly}
                onClick={() => void send({ type: "TICK", all: true })}
              >
                Bỏ qua đến {session.tick < 45 ? "giờ nghỉ" : "kết thúc"}{" "}
                <Icon name="arrow" />
              </button>
            </div>
          )}
          {isHalf && !external?.pvp && (
            <div className="segmented" aria-label="Tốc độ trận">
              {[1, 2, 4].map((s) => (
                <button
                  aria-pressed={speed === s}
                  key={s}
                  onClick={() => changeSpeed(s)}
                >
                  {s}×
                </button>
              ))}
            </div>
          )}
          <div className="momentum">
            {session.teams.map((t, i) => (
              <label key={t.clubId}>
                {t.name} · Nhịp {session.momentum[i].toFixed(0)}
                <progress
                  aria-label={`Nhịp tấn công ${t.name}`}
                  value={session.momentum[i]}
                  max="100"
                />
              </label>
            ))}
          </div>
          <details className="match-options">
            <summary>Tùy chọn theo dõi</summary>
            <button
              className="text-button"
              aria-pressed={audioEnabled}
              onClick={() => void toggleAudio()}
            >
              {audioEnabled ? "Tắt âm thanh" : "Bật âm thanh"}
            </button>
            <label className="check">
              <input
                type="checkbox"
                checked={reduced}
                onChange={(e) => onReduced(e.target.checked)}
              />{" "}
              Giảm chuyển động
            </label>
            {audioError && <p className="warning">{audioError}</p>}
          </details>
        </section>
        <section className="panel broadcast-sidebar">
          <div className="segmented broadcast-tabs" aria-label="Thông tin trận">
            <button
              aria-pressed={tab === "highlights"}
              onClick={() => setTab("highlights")}
            >
              Nổi bật
            </button>
            <button
              aria-pressed={tab === "stats"}
              onClick={() => setTab("stats")}
            >
              Thống kê
            </button>
            <button aria-pressed={tab === "log"} onClick={() => setTab("log")}>
              Nhật ký đầy đủ
            </button>
          </div>
          {tab === "stats" ? (
            <>
              <h2>Thống kê trận</h2>
              <table className="stats-table">
                <thead>
                  <tr>
                    <th scope="col">CLB</th>
                    <th scope="col">Thống kê</th>
                    <th scope="col">Đối thủ</th>
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      "chances",
                      "buildup",
                      "shots",
                      "onTarget",
                      "saves",
                      "goals",
                    ] as const
                  ).map((key, i) => (
                    <tr key={key}>
                      <td>{session.stats[0][key]}</td>
                      <th scope="row">
                        {
                          [
                            "Cơ hội",
                            "Triển khai",
                            "Cú sút",
                            "Trúng đích",
                            "Cứu thua",
                            "Bàn thắng",
                          ][i]
                        }
                      </th>
                      <td>{session.stats[1][key]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="muted">
                {session.stats[0].shots < 4
                  ? "Mẫu cú sút còn nhỏ. Hãy thử thêm vài trận trước khi kết luận."
                  : session.stats[0].onTarget / session.stats[0].shots < 0.5
                    ? "Nhiều cú sút chưa trúng đích. Xem dứt điểm và chọn vị trí để lên kế hoạch tập."
                    : "So sánh triển khai và sút trúng đích để chọn mục tiêu huấn luyện."}
              </p>
            </>
          ) : (
            <>
              <div className="panel-heading">
                <h2>{tab === "log" ? "Nhật ký trận" : "Diễn biến chính"}</h2>
                <span className="pill">{visibleEvents.length} sự kiện</span>
              </div>
              <ol className="event-log">
                {visibleEvents.length === 0 && (
                  <li className="empty-log">
                    <Icon name="match" />
                    <p>
                      {session.tick === 0
                        ? "Sân cỏ đã sẵn sàng. Bắt đầu diễn biến khi bạn muốn."
                        : "Trận đấu đang diễn ra. Các tình huống đáng chú ý sẽ xuất hiện tại đây."}
                    </p>
                  </li>
                )}
                {visibleEvents.map((e) => (
                  <li
                    key={e.eventId}
                    className={e.type === "GOAL" ? "goal" : ""}
                  >
                    <time>{e.tick}′</time>
                    <div>
                      <b>{EVENT_LABELS[e.type]}</b>
                      {e.teamId && (
                        <small>
                          {
                            session.teams.find((t) => t.clubId === e.teamId)
                              ?.name
                          }{" "}
                          {e.shotType === "header" ? "· Đánh đầu" : ""}
                        </small>
                      )}
                      {e.actorIds.length > 0 && (
                        <small>
                          {e.type === "SUBSTITUTION"
                            ? `${actor(e.actorIds[0])} → ${actor(e.actorIds[1])}`
                            : `${actor(e.actorIds[0])}${e.actorIds[1] ? ` · ${actor(e.actorIds[1])}` : ""}`}
                        </small>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      </div>
      {!external && (
        <details>
          <summary>Thông tin bản mô phỏng</summary>
          <p>
            Seed {session.seed} · RNG {session.rngState} · Engine{" "}
            {session.versions.engine} · Balance {session.versions.balance} ·
            Content {session.versions.content}
          </p>
        </details>
      )}
    </div>
  );
}

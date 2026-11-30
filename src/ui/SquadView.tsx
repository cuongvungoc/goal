import { PlayerAvatar } from "./PlayerAvatar";
import { useEffect, useState } from "react";
import { CONFIG, FORMATIONS, LABELS } from "../content/config";
import { TEMPLATE_BY_ID } from "../content/players";
import { assignSlot, autoLineup, positionFactor } from "../domain/team";
import { effectiveOverall, overall } from "../domain/overall";
import {
  ATTRS,
  type Career,
  type Formation,
  type Player,
  type Team,
} from "../domain/types";
import type { Command } from "../application/commands";
import { FormationPitch } from "./Pitch";
import { Rating, TacticsEditor, money } from "./shared";
import { Icon } from "./Icon";

export function SquadView({
  career: c,
  selected,
  onSelect,
  onProfile,
  onSend,
  onSell,
  onFriendly,
  disabled,
  locked,
}: {
  career: Career;
  selected?: string;
  onSelect: (id: string) => void;
  onProfile: (p: Player, other?: Player) => void;
  onSend: (cmd: Command) => Promise<void>;
  onSell: (p: Player) => void;
  onFriendly: () => void;
  disabled: boolean;
  locked: boolean;
}) {
  const [draft, setDraft] = useState<Team>(),
    [tab, setTab] = useState<"player" | "tactics">("player"),
    [sort, setSort] = useState("roster");
  const live = c.team,
    team = draft ?? live,
    active =
      team.roster.find((p) => p.playerId === selected) ??
      team.roster.find((p) => p.playerId === team.lineup[0])!,
    template = TEMPLATE_BY_ID[active.templateId];
  const slot = team.lineup.indexOf(active.playerId),
    pos = slot < 0 ? template.positions[0] : FORMATIONS[team.formation][slot];
  const roster = [...team.roster].sort((a, b) =>
    sort === "ovr"
      ? overall(b) - overall(a) || a.playerId.localeCompare(b.playerId)
      : sort === "stamina"
        ? b.stamina - a.stamina
        : sort === "name"
          ? TEMPLATE_BY_ID[a.templateId].name.localeCompare(
              TEMPLATE_BY_ID[b.templateId].name,
            )
          : 0,
  );
  function assign(id: string, index: number) {
    try {
      const next = assignSlot(team, id, index);
      if (draft) setDraft(next);
      else void onSend({ type: "TEAM", team: next });
    } catch (error) {
      setAssignmentError((error as Error).message);
    }
  }
  const [assignmentError, setAssignmentError] = useState("");
  const liveSignature = JSON.stringify(live);
  useEffect(() => {
    setDraft(undefined);
    setAssignmentError("");
    if (selected && !live.roster.some((p) => p.playerId === selected))
      onSelect(live.lineup[0]);
  }, [liveSignature]);
  function pick(id: string) {
    onSelect(id);
    setTab("player");
    setAssignmentError("");
  }
  function setBench(index: number) {
    const bench = [...team.bench],
      old = bench.indexOf(active.playerId);
    if (old >= 0) [bench[old], bench[index]] = [bench[index], bench[old]];
    else bench[index] = active.playerId;
    const next = { ...team, bench };
    if (draft) setDraft(next);
    else void onSend({ type: "TEAM", team: next });
  }
  const forwards = team.roster.filter(
    (p) => TEMPLATE_BY_ID[p.templateId].group === "FWD",
  );
  return (
    <>
      <div className="section-heading">
        <div>
          <p className="eyebrow">PHÒNG CHIẾN THUẬT</p>
          <h1>Đội hình & chiến thuật</h1>
          <p className="muted">
            Chọn cầu thủ, rồi gán vào sân. Bạn cũng có thể kéo thả hoặc dùng bàn
            phím.
          </p>
        </div>
        <button disabled={disabled} onClick={() => setDraft(autoLineup(live))}>
          <Icon name="team" /> Trợ lý xếp đội
        </button>
      </div>
      {locked && (
        <p className="notice">
          <Icon name="warning" /> Đội hình đang khóa cho trận chính thức. Thông
          số dưới đây là đội đăng ký trước trận. Mở Trận đấu để xem thể lực hiện
          tại và điều chỉnh tại giờ nghỉ.
        </p>
      )}
      {draft && !disabled && (
        <div className="draft-notice" role="status">
          <div>
            <b>Đang xem trước đội hình</b>
            <small>
              Chưa thay đổi đội đã lưu. Kiểm tra rồi áp dụng khi bạn sẵn sàng.
            </small>
          </div>
          <button onClick={() => setDraft(undefined)}>Hủy xem trước</button>
          <button
            className="primary"
            onClick={() => {
              void onSend({ type: "TEAM", team: draft });
              setDraft(undefined);
            }}
          >
            Áp dụng đội hình
          </button>
        </div>
      )}
      {assignmentError && (
        <div className="alert" role="alert">
          {assignmentError}
          <button onClick={() => setAssignmentError("")}>Đóng</button>
        </div>
      )}
      <div className="squad-workspace">
        <section className="panel roster-panel">
          <div className="panel-heading">
            <h2>
              Quân số <span className="pill">{team.roster.length}/22</span>
            </h2>
          </div>
          <label>
            Sắp xếp đội hình
            <select
              aria-label="Sắp xếp đội hình"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="roster">Theo danh sách</option>
              <option value="ovr">OVR giảm dần</option>
              <option value="stamina">Thể lực giảm dần</option>
              <option value="name">Tên A–Z</option>
            </select>
          </label>
          <div className="roster-scroll">
            <table className="roster-table">
              <thead>
                <tr>
                  <th scope="col">Cầu thủ</th>
                  <th scope="col">OVR</th>
                  <th scope="col">Thể lực</th>
                </tr>
              </thead>
              <tbody>
                {roster.map((p) => {
                  const t = TEMPLATE_BY_ID[p.templateId],
                    chosen = active.playerId === p.playerId;
                  return (
                    <tr
                      key={p.playerId}
                      className={chosen ? "selected-row" : ""}
                      draggable={!disabled}
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          "application/x-cau-truong-player",
                          p.playerId,
                        );
                        e.dataTransfer.effectAllowed = "move";
                        pick(p.playerId);
                      }}
                    >
                      <td>
                        <label className="roster-pick">
                          <input
                            type="radio"
                            name="player"
                            aria-label={`Chọn ${t.name}`}
                            checked={chosen}
                            onChange={() => pick(p.playerId)}
                          />
                          <span>
                            <b>{t.name}</b>
                            <small>
                              {t.positions.join("/")} ·{" "}
                              {team.lineup.includes(p.playerId)
                                ? "Đá chính"
                                : team.bench.includes(p.playerId)
                                  ? "Dự bị"
                                  : "Ngoài danh sách"}
                            </small>
                          </span>
                        </label>
                      </td>
                      <td>
                        <b className="ovr-badge">{overall(p)}</b>
                      </td>
                      <td>
                        <span className={p.stamina < 50 ? "negative" : ""}>
                          {Math.round(p.stamina)}%
                        </span>
                        <progress
                          aria-label={`Thể lực ${t.name}`}
                          max="100"
                          value={p.stamina}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <button
            className="text-button"
            onClick={() => {
              if (forwards.length > 1) {
                onProfile(forwards[0], forwards[1]);
                void onSend({ type: "QUEST", questId: "q2" });
              }
            }}
          >
            So sánh hai tiền đạo <Icon name="arrow" />
          </button>
        </section>
        <section className="panel lineup-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">11 CẦU THỦ XUẤT PHÁT</p>
              <h2>Sân chiến thuật</h2>
            </div>
            <label className="formation-select">
              <span className="sr-only">Sơ đồ</span>
              <select
                aria-label="Sơ đồ"
                value={team.formation}
                disabled={disabled}
                onChange={(e) =>
                  setDraft(autoLineup(team, e.target.value as Formation))
                }
              >
                {Object.keys(FORMATIONS).map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
          </div>
          <FormationPitch
            team={team}
            selected={selected}
            disabled={disabled}
            onSlot={(i) => assign(active.playerId, i)}
            onDropPlayer={assign}
          />
          <div className="fit-legend">
            <span className="fit-natural">Tự nhiên</span>
            <span className="fit-secondary">Vị trí phụ</span>
            <span className="fit-other">Lệch vị trí</span>
          </div>
          <Rating team={team} />
          <div className="panel-heading bench-heading">
            <h3>Ghế dự bị</h3>
            <span className="muted">5 người đăng ký</span>
          </div>
          <div className="bench-strip">
            {team.bench.map((id, i) => {
              const p = team.roster.find((p) => p.playerId === id)!,
                t = TEMPLATE_BY_ID[p.templateId];
              return (
                <button
                  key={id}
                  className={
                    active.playerId === id
                      ? "bench-player selected"
                      : "bench-player"
                  }
                  onClick={() => pick(id)}
                >
                  <span className="position-tag">{t.positions[0]}</span>
                  <PlayerAvatar
                    identity={p.templateId}
                    number={String(i + 12)}
                    kit={t.group === "GK" ? "keeper" : "home"}
                  />
                  <b>{t.name}</b>
                  <small>
                    OVR {overall(p)} · {Math.round(p.stamina)}%
                  </small>
                </button>
              );
            })}
          </div>
          {team.lineup.some(
            (id, i) =>
              positionFactor(
                team.roster.find((p) => p.playerId === id)!,
                FORMATIONS[team.formation][i],
              ) < 1,
          ) && (
            <p className="warning">
              <Icon name="warning" /> Có người ở vị trí phụ hoặc lệch vị trí.
              Chọn cầu thủ để xem năng lực hiệu dụng.
            </p>
          )}
        </section>
        <section className="panel squad-inspector">
          <div className="segmented" aria-label="Chi tiết đội hình">
            <button
              aria-pressed={tab === "player"}
              onClick={() => setTab("player")}
            >
              Cầu thủ
            </button>
            <button
              aria-pressed={tab === "tactics"}
              onClick={() => setTab("tactics")}
            >
              Chiến thuật
            </button>
          </div>
          {tab === "player" ? (
            <>
              <div className="inspector-identity">
                <span className="position-tag">
                  {template.positions.join(" / ")}
                </span>
                <PlayerAvatar
                  identity={active.templateId}
                  number={slot >= 0 ? String(slot + 1) : "—"}
                  kit={template.group === "GK" ? "keeper" : "home"}
                  expression={active.stamina < 50 ? "sad" : "focused"}
                />
                <h2>{template.name}</h2>
                <p className="muted">{template.style}</p>
                <div className="player-ratings">
                  <div>
                    <b>{overall(active)}</b>
                    <span>OVR</span>
                  </div>
                  <div>
                    <b>{effectiveOverall(active, pos)}</b>
                    <span>Hiệu dụng · {pos}</span>
                  </div>
                </div>
              </div>
              <p
                className={
                  positionFactor(active, pos) < 1 ? "warning" : "positive"
                }
              >
                {positionFactor(active, pos) === 1
                  ? "Đúng vị trí tự nhiên"
                  : positionFactor(active, pos) === CONFIG.position.secondary
                    ? "Vị trí phụ · 90% năng lực vị trí"
                    : "Lệch vị trí · 75% năng lực vị trí"}
              </p>
              <p className="muted">
                Thể lực {Math.round(active.stamina)}% · {active.trainingPoints}{" "}
                điểm huấn luyện (TP)
              </p>
              <div className="inspector-attrs">
                {ATTRS.filter(
                  (a) =>
                    !["reflexes", "handling", "aerial"].includes(a) ||
                    template.group === "GK",
                )
                  .sort((a, b) => active.attrs[b] - active.attrs[a])
                  .slice(0, 4)
                  .map((a) => (
                    <div key={a}>
                      <span>{LABELS.attrs[a]}</span>
                      <b>
                        {active.attrs[a]}
                        <small>/{template.caps[a]}</small>
                      </b>
                      <progress
                        aria-label={LABELS.attrs[a]}
                        max="100"
                        value={active.attrs[a]}
                      />
                    </div>
                  ))}
              </div>
              <button onClick={() => onProfile(active)}>
                Chi tiết 12 thuộc tính <Icon name="arrow" />
              </button>
              <label>
                Gán dự bị
                <select
                  aria-label="Gán dự bị"
                  value=""
                  disabled={disabled || team.lineup.includes(active.playerId)}
                  onChange={(e) => setBench(Number(e.target.value))}
                >
                  <option value="">Chọn ghế dự bị</option>
                  {team.bench.map((id, i) => (
                    <option key={id} value={i}>
                      Ghế {i + 1}:{" "}
                      {
                        TEMPLATE_BY_ID[
                          team.roster.find((p) => p.playerId === id)!.templateId
                        ].name
                      }
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="danger-button"
                disabled={
                  disabled ||
                  team.roster.length <= CONFIG.minRoster ||
                  (template.group === "GK" &&
                    team.roster.filter(
                      (p) => TEMPLATE_BY_ID[p.templateId].group === "GK",
                    ).length <= 2)
                }
                onClick={() => onSell(active)}
              >
                Bán cầu thủ ·{" "}
                {money(Math.floor(template.buyPrice * CONFIG.sellRatio))}
              </button>
              {(team.roster.length <= 16 || template.group === "GK") && (
                <small className="muted">
                  Cần giữ ít nhất 16 người và 2 thủ môn.
                </small>
              )}
            </>
          ) : (
            <>
              <h2>Chỉ đạo của HLV</h2>
              <TacticsEditor
                disabled={disabled}
                value={team.tactics}
                onChange={(tactics) => {
                  const next = { ...team, tactics };
                  if (draft) setDraft(next);
                  else void onSend({ type: "TEAM", team: next });
                }}
              />
              <details>
                <summary>Độ thuần thục chiến thuật</summary>
                {Object.entries({ ...LABELS.attack, ...LABELS.defense }).map(
                  ([k, v]) => (
                    <div className="mastery" key={k}>
                      <span>{v}</span>
                      <b>Cấp {team.mastery[k as keyof Team["mastery"]]}</b>
                      <small>
                        {team.mastery[k as keyof Team["mastery"]] >= 5
                          ? "Tối đa"
                          : `${c.tacticProgress[k as keyof Team["mastery"]] % 5}/5 trận`}
                      </small>
                    </div>
                  ),
                )}
              </details>
              <button disabled={disabled} onClick={onFriendly}>
                Giao hữu thử nghiệm
              </button>
            </>
          )}
        </section>
      </div>
    </>
  );
}

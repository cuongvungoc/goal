import { ClubBadge } from "./ClubArt";
import { useState } from "react";
import { CONFIG } from "../content/config";
import type { Career } from "../domain/types";
import { standings } from "../domain/season";
import { Icon } from "./Icon";
import { money } from "./shared";
export function LeagueView({
  career: c,
  disabled,
  nextTier,
  onTier,
  onPrepare,
  onNewSeason,
}: {
  career: Career;
  disabled: boolean;
  nextTier: number;
  onTier: (v: number) => void;
  onPrepare: () => void;
  onNewSeason: () => void;
}) {
  const [tab, setTab] = useState<"table" | "fixtures" | "history">("table"),
    table = standings(c.season),
    rank = table.findIndex((r) => r.clubId === "player") + 1,
    player = table[rank - 1],
    next = c.season.fixtures.find(
      (f) =>
        f.round === c.season.round + 1 &&
        (f.home === "player" || f.away === "player"),
    );
  const name = (id: string) =>
      id === "player"
        ? c.team.name
        : (c.npcTeams.find((t) => t.clubId === id)?.name ?? id),
    other = next && (next.home === "player" ? next.away : next.home);
  return (
    <>
      <div className="section-heading">
        <div>
          <p className="eyebrow">8 CLB · 14 VÒNG · 56 TRẬN</p>
          <h1>Giải quốc nội</h1>
          <p className="muted">
            Mùa {c.season.seasonId.replace("season-", "")} · Mức giải{" "}
            {c.season.tier + 1} · Hành trình đến ngôi vô địch
          </p>
        </div>
        <span className="season-stamp">
          <Icon name="cup" />
          {c.season.round}/14 vòng
        </span>
      </div>
      <div className="league-overview">
        <section className="panel league-next">
          <p className="eyebrow">
            {next
              ? `TRẬN TIẾP THEO · VÒNG ${c.season.round + 1}`
              : "MÙA GIẢI ĐÃ KẾT THÚC"}
          </p>
          {next ? (
            <>
              <div className="league-versus">
                <ClubBadge className="small" name={c.team.name} />
                <h2>
                  {c.team.name}
                  <small>gặp</small>
                  {name(other!)}
                </h2>
                <ClubBadge className="small" name={name(other!)} away />
              </div>
              <button
                className="primary"
                disabled={disabled}
                onClick={onPrepare}
              >
                Thi đấu vòng {c.season.round + 1} →
              </button>
            </>
          ) : (
            <>
              <h2>Khép lại mùa giải ở hạng {rank}.</h2>
              <p className="muted">
                Thưởng mùa được ghi cùng kết quả vòng cuối. Chọn mức giải để bắt
                đầu hành trình tiếp theo.
              </p>
              <div className="action-row">
                <label>
                  Mức giải mùa mới
                  <select
                    aria-label="Mức giải mùa mới"
                    value={nextTier}
                    onChange={(e) => onTier(Number(e.target.value))}
                  >
                    {[0, 1, 2].map((t) => (
                      <option key={t} value={t} disabled={t > c.unlockedTier}>
                        Mức {t + 1}
                        {t > c.unlockedTier ? " · Cần top 3 mức trước" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="primary"
                  disabled={disabled || !c.season.rewardClaimed}
                  onClick={onNewSeason}
                >
                  Bắt đầu mùa mới
                </button>
              </div>
            </>
          )}
        </section>
        <section className="panel league-position">
          <p className="eyebrow">VỊ TRÍ CỦA {c.team.name}</p>
          <div>
            <span>
              <b>{c.season.round ? `#${rank}` : "—"}</b>
              <small>
                {c.season.round ? "Trên bảng xếp hạng" : "Chưa khởi tranh"}
              </small>
            </span>
            <span>
              <b>{player.points}</b>
              <small>Điểm</small>
            </span>
            <span>
              <b>
                {player.gf - player.ga >= 0 ? "+" : ""}
                {player.gf - player.ga}
              </b>
              <small>Hiệu số</small>
            </span>
          </div>
          <p className="muted">
            {c.season.tier < 2
              ? "Top 3 mở mức giải kế tiếp."
              : "Bạn đang thi đấu mức giải cao nhất."}{" "}
            Mỗi đội thi đấu một trận mỗi vòng.
          </p>
        </section>
      </div>
      <section className="panel league-details">
        <div className="segmented league-tabs" aria-label="Thông tin giải">
          <button
            aria-pressed={tab === "table"}
            onClick={() => setTab("table")}
          >
            Bảng xếp hạng
          </button>
          <button
            aria-pressed={tab === "fixtures"}
            onClick={() => setTab("fixtures")}
          >
            Lịch & kết quả
          </button>
          <button
            aria-pressed={tab === "history"}
            onClick={() => setTab("history")}
          >
            Lịch sử mùa
          </button>
        </div>
        {tab === "table" ? (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">CLB</th>
                    <th scope="col">Trận</th>
                    <th scope="col">BT</th>
                    <th scope="col">BB</th>
                    <th scope="col">HS</th>
                    <th scope="col">Điểm</th>
                  </tr>
                </thead>
                <tbody>
                  {table.map((row, i) => (
                    <tr
                      key={row.clubId}
                      className={row.clubId === "player" ? "selected-row" : ""}
                    >
                      <td>
                        <span
                          className={i < 3 ? "rank-badge top" : "rank-badge"}
                        >
                          {i + 1}
                        </span>
                      </td>
                      <td>
                        <b>{name(row.clubId)}</b>
                        {row.clubId === "player" && <small>CLB của bạn</small>}
                      </td>
                      <td>{row.played}</td>
                      <td>{row.gf}</td>
                      <td>{row.ga}</td>
                      <td>{row.gf - row.ga}</td>
                      <td>
                        <strong>{row.points}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted league-rules">
              Xếp theo điểm → hiệu số → bàn thắng → mã CLB. Thưởng hạng 1 / 2 /
              3 / 4–8: {CONFIG.seasonRewards.map((v) => money(v)).join(" / ")}{" "}
              tiền.
            </p>
          </>
        ) : tab === "fixtures" ? (
          <div className="fixtures">
            {Array.from({ length: 14 }, (_, i) => (
              <details key={i} open={i === Math.min(c.season.round, 13)}>
                <summary>
                  Vòng {i + 1} {i < c.season.round ? "· Đã hoàn thành" : ""}
                </summary>
                {c.season.fixtures
                  .filter((f) => f.round === i + 1)
                  .map((f) => (
                    <div
                      className={`fixture ${[f.home, f.away].includes("player") ? "player-fixture" : ""}`}
                      key={f.id}
                    >
                      <span>{name(f.home)}</span>
                      <b>{f.score ? f.score.join(" : ") : "—"}</b>
                      <span>{name(f.away)}</span>
                    </div>
                  ))}
              </details>
            ))}
          </div>
        ) : c.seasonHistory.length ? (
          <div className="season-history">
            {c.seasonHistory.map((s) => (
              <div key={s.seasonId}>
                <Icon name="cup" />
                <span>
                  Mùa {s.seasonId.replace("season-", "")}
                  <small>Mức giải {s.tier + 1}</small>
                </span>
                <b>Hạng {s.rank}</b>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-history">
            <Icon name="cup" />
            <h2>Mùa đầu tiên đang chờ bạn</h2>
            <p className="muted">
              Hoàn thành đủ 14 vòng để lưu thành tích CLB vào lịch sử.
            </p>
          </div>
        )}
      </section>
    </>
  );
}

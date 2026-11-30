import { PlayerAvatar } from "./PlayerAvatar";
import { useState } from "react";
import { CONFIG, LABELS } from "../content/config";
import { instance, TEMPLATE_BY_ID } from "../content/players";
import type { Career, Player } from "../domain/types";
import { overall } from "../domain/overall";
import { PlayerCatalog } from "./PlayerCatalog";
import { Icon } from "./Icon";
import { money } from "./shared";
export function RecruitmentView({
  career: c,
  disabled,
  group,
  sort,
  onGroup,
  onSort,
  onProfile,
  onBuy,
}: {
  career: Career;
  disabled: boolean;
  group: string;
  sort: string;
  onGroup: (v: string) => void;
  onSort: (v: string) => void;
  onProfile: (p: Player, other?: Player) => void;
  onBuy: (id: string) => void;
}) {
  const [tab, setTab] = useState<"current" | "catalog">("current");
  function comparison(p: Player) {
    const t = TEMPLATE_BY_ID[p.templateId],
      natural = c.team.roster.filter(
        (q) => TEMPLATE_BY_ID[q.templateId].positions[0] === t.positions[0],
      );
    return [
      ...(natural.length
        ? natural
        : c.team.roster.filter(
            (q) => TEMPLATE_BY_ID[q.templateId].group === t.group,
          )),
    ].sort((a, b) => overall(b) - overall(a))[0];
  }
  const results = c.market
    .filter((id) => group === "ALL" || TEMPLATE_BY_ID[id].group === group)
    .sort((a, b) =>
      sort === "ovr"
        ? overall(instance(b, "b")) - overall(instance(a, "a"))
        : sort === "price"
          ? TEMPLATE_BY_ID[a].buyPrice - TEMPLATE_BY_ID[b].buyPrice
          : 0,
    );
  return (
    <>
      <div className="section-heading">
        <div>
          <p className="eyebrow">PHÒNG TUYỂN TRẠCH</p>
          <h1>Thị trường tuyển dụng</h1>
          <p className="muted">
            Tìm mảnh ghép phù hợp với lối chơi và ngân sách của bạn.
          </p>
        </div>
        <span className="pill">
          <Icon name="team" />
          {c.team.roster.length}/22 người
        </span>
      </div>
      <div className="recruitment-toolbar">
        <div className="segmented" aria-label="Khu tuyển dụng">
          <button
            aria-pressed={tab === "current"}
            onClick={() => setTab("current")}
          >
            Ứng viên hiện tại
          </button>
          <button
            aria-pressed={tab === "catalog"}
            onClick={() => setTab("catalog")}
          >
            Danh mục 500 cầu thủ
          </button>
        </div>
        <p>
          <Icon name="market" /> Đợt {c.marketEpoch + 1} · Làm mới sau{" "}
          <b>
            {CONFIG.marketEvery - (c.rewardedMatchCount % CONFIG.marketEvery)}{" "}
            trận có thưởng
          </b>
        </p>
      </div>
      <div hidden={tab !== "current"}>
        <div className="recruitment-filters">
          <label>
            Nhóm vị trí
            <select
              aria-label="Lọc vị trí"
              value={group}
              onChange={(e) => onGroup(e.target.value)}
            >
              <option value="ALL">Tất cả vị trí</option>
              {Object.entries(LABELS.groups).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Sắp xếp tuyển dụng
            <select
              aria-label="Sắp xếp tuyển dụng"
              value={sort}
              onChange={(e) => onSort(e.target.value)}
            >
              <option value="default">Theo đợt</option>
              <option value="ovr">OVR giảm dần</option>
              <option value="price">Giá tăng dần</option>
            </select>
          </label>
          <p className="muted">
            Giá bán cầu thủ bằng {Math.round(CONFIG.sellRatio * 100)}% giá tuyển
            cố định. Xem trần thuộc tính trước khi đầu tư.
          </p>
        </div>
        {c.market.length < 6 && (
          <p className="notice">
            Chỉ còn {c.market.length} ứng viên hợp lệ ở cấp hiện tại.
          </p>
        )}
        {results.length === 0 && (
          <section className="panel">
            <h2>Chưa có ứng viên ở nhóm này</h2>
            <p className="muted">
              Thử nhóm khác hoặc thi đấu đủ số trận để làm mới đợt tuyển.
            </p>
            <button onClick={() => onGroup("ALL")}>Xem tất cả vị trí</button>
          </section>
        )}
        <div className="market-grid">
          {results.map((id) => {
            const t = TEMPLATE_BY_ID[id],
              p = instance(id, `preview:${id}`),
              bought = c.bought.includes(id),
              current = comparison(p),
              delta = current ? overall(p) - overall(current) : undefined,
              important =
                t.group === "GK"
                  ? "reflexes"
                  : t.group === "DEF"
                    ? "tackling"
                    : t.group === "MID"
                      ? "passing"
                      : "finishing",
              full = c.team.roster.length >= CONFIG.maxRoster;
            return (
              <section className="panel recruit-card" key={id}>
                <div className="recruit-top">
                  <span className="position-tag">{t.positions[0]}</span>
                  <span className="ovr-badge">OVR {overall(p)}</span>
                  <small>Cấp {t.unlockLevel}</small>
                </div>
                <div className="player-avatar">
                  <PlayerAvatar
                    identity={p.templateId}
                    number={t.positions[0]}
                    portrait
                    kit={t.group === "GK" ? "keeper" : "home"}
                  />
                </div>
                <h2>{t.name}</h2>
                <p className="muted">
                  {t.style} · {t.positions.join(" / ")}
                </p>
                <div className="recruit-stats">
                  <span>
                    {LABELS.attrs[important]}
                    <b>{p.attrs[important]}</b>
                  </span>
                  <span>
                    Trần phát triển<b>{t.caps[important]}</b>
                  </span>
                  <span>
                    Giá tuyển<b>{money(t.buyPrice)}</b>
                  </span>
                </div>
                {current && (
                  <p className="candidate-comparison">
                    So với {TEMPLATE_BY_ID[current.templateId].name}:{" "}
                    <b className={delta! >= 0 ? "positive" : "muted"}>
                      OVR {delta! >= 0 ? "+" : ""}
                      {delta}
                    </b>
                  </p>
                )}
                <div className="action-row">
                  <button onClick={() => onProfile(p, current)}>So sánh</button>
                  <button
                    className="primary"
                    disabled={
                      disabled || bought || c.money < t.buyPrice || full
                    }
                    onClick={() => onBuy(id)}
                  >
                    {bought ? (
                      <>
                        <Icon name="check" />
                        Đã tuyển
                      </>
                    ) : (
                      "Tuyển cầu thủ"
                    )}
                  </button>
                </div>
                {full && !bought && (
                  <small className="warning">
                    CLB đã đủ 22 người. Bán cầu thủ trước khi tuyển thêm.
                  </small>
                )}
                {c.money < t.buyPrice && !bought && (
                  <small className="negative">
                    Thiếu {money(t.buyPrice - c.money)} tiền; thi đấu để kiếm
                    thêm.
                  </small>
                )}
              </section>
            );
          })}
        </div>
      </div>
      <div hidden={tab !== "catalog"}>
        <PlayerCatalog
          standalone
          managerLevel={c.managerLevel}
          onProfile={(p) => onProfile(p, comparison(p))}
        />
      </div>
    </>
  );
}

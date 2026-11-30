import { PlayerAvatar } from "./PlayerAvatar";
import { Icon } from "./Icon";
import { useState } from "react";
import { overall, effectiveOverall } from "../domain/overall";
import { CONFIG, LABELS, MENTALITY, HEADER_RATE } from "../content/config";
import { TEMPLATE_BY_ID } from "../content/players";
import { ATTRS, type Player, type Tactics, type Team } from "../domain/types";
import { teamRatings } from "../domain/team";
export const money = (n: number) => n.toLocaleString("vi-VN");
export function Rating({ team }: { team: Team }) {
  const r = teamRatings(team);
  return (
    <div className="rating">
      <span>
        Công <b>{r.attack.toFixed(1)}</b>
      </span>
      <span>
        Thủ <b>{r.defense.toFixed(1)}</b>
      </span>
      <span>
        Thể lực{" "}
        <b>
          {Math.round(
            team.roster
              .filter((p) => team.lineup.includes(p.playerId))
              .reduce((s, p) => s + p.stamina, 0) / 11,
          )}
          %
        </b>
      </span>
    </div>
  );
}
export function TacticsEditor({
  value,
  onChange,
  disabled = false,
}: {
  value: Tactics;
  onChange: (t: Tactics) => void;
  disabled?: boolean;
}) {
  return (
    <div className="tactics">
      <label>
        Tấn công
        <select
          disabled={disabled}
          aria-label="Tấn công"
          value={value.attack}
          onChange={(e) =>
            onChange({ ...value, attack: e.target.value as Tactics["attack"] })
          }
        >
          {Object.entries(LABELS.attack).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label>
        Phòng ngự
        <select
          disabled={disabled}
          aria-label="Phòng ngự"
          value={value.defense}
          onChange={(e) =>
            onChange({
              ...value,
              defense: e.target.value as Tactics["defense"],
            })
          }
        >
          {Object.entries(LABELS.defense).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label>
        Chủ động
        <select
          disabled={disabled}
          aria-label="Chủ động"
          value={value.mentality}
          onChange={(e) =>
            onChange({
              ...value,
              mentality: e.target.value as Tactics["mentality"],
            })
          }
        >
          {Object.entries(LABELS.mentality).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <div className="tactic-explanation">
        <b>
          {value.attack === "wings"
            ? "Tạo cơ hội từ hai cánh"
            : value.attack === "possession"
              ? "Kiên nhẫn giữ và luân chuyển bóng"
              : "Đưa bóng nhanh lên phía trước"}
        </b>
        <p>
          {Math.round(HEADER_RATE[value.attack] * 100)}% cú dứt điểm là đánh
          đầu. Đá đủ trận hao {MENTALITY[value.mentality].drain} thể lực.
        </p>
        <small>
          Chủ động hơn làm trận đấu có nhiều nhịp tấn công cho cả hai đội.
        </small>
      </div>
    </div>
  );
}
export function Profile({
  player,
  compare,
  roster = [],
  onClose,
}: {
  player: Player;
  compare?: Player;
  roster?: Player[];
  onClose: () => void;
}) {
  const [compareId, setCompareId] = useState(compare?.playerId ?? "");
  const chosen =
    roster.find((p) => p.playerId === compareId) ??
    (compareId === compare?.playerId ? compare : undefined);
  const template = TEMPLATE_BY_ID[player.templateId],
    other = chosen && TEMPLATE_BY_ID[chosen.templateId];
  const highlights = [...ATTRS]
    .sort((a, b) => player.attrs[b] - player.attrs[a])
    .slice(0, 3);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        className="modal player-profile"
        role="dialog"
        aria-modal="true"
        aria-label="Hồ sơ cầu thủ"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="close" onClick={onClose} aria-label="Đóng hồ sơ">
          <Icon name="close" /> Đóng
        </button>
        <header className="profile-identity">
          <PlayerAvatar
            identity={player.templateId}
            number={template.positions[0]}
            portrait
            kit={template.group === "GK" ? "keeper" : "home"}
          />
          <div>
            <p className="eyebrow">
              HỒ SƠ CẦU THỦ · {template.positions.join(" / ")}
            </p>
            <h2>{template.name}</h2>
            <p>
              {template.style} ·{" "}
              {template.provenance?.country ?? "Cầu thủ từ bản lưu cũ"}
            </p>
            <div className="profile-tags">
              <span className="pill">
                Thể lực {Math.round(player.stamina)}%
              </span>
              <span className="pill">{player.trainingPoints} TP</span>
              <span className="pill">Mở cấp {template.unlockLevel}</span>
            </div>
          </div>
          <div className="profile-ovr">
            <b>{overall(player)}</b>
            <span>OVR năng lực</span>
            <small>
              OVR hiệu dụng tại {template.positions[0]}:{" "}
              <strong>{effectiveOverall(player, template.positions[0])}</strong>
            </small>
          </div>
        </header>
        <p className="portrait-note">
          Nhân vật minh họa · Chỉ số do game thiết kế
        </p>
        <div className="profile-highlights">
          {highlights.map((a) => (
            <div key={a}>
              <span>{LABELS.attrs[a]}</span>
              <b>{player.attrs[a]}</b>
              <small>Trần {template.caps[a]}</small>
            </div>
          ))}
        </div>
        <div className="profile-comparison">
          <label>
            So sánh với
            <select
              aria-label="Chọn cầu thủ so sánh"
              value={compareId}
              onChange={(e) => setCompareId(e.target.value)}
            >
              <option value="">Chọn trong đội của bạn</option>
              {compare &&
                !roster.some((p) => p.playerId === compare.playerId) && (
                  <option value={compare.playerId}>
                    {TEMPLATE_BY_ID[compare.templateId].name}
                  </option>
                )}
              {roster
                .filter((p) => p.playerId !== player.playerId)
                .map((p) => (
                  <option value={p.playerId} key={p.playerId}>
                    {TEMPLATE_BY_ID[p.templateId].name} · OVR {overall(p)}
                  </option>
                ))}
            </select>
          </label>
          {other && (
            <p>
              So sánh với <b>{other.name}</b> · OVR {overall(chosen!)}
              <small>
                Chênh OVR: {overall(player) - overall(chosen!) >= 0 ? "+" : ""}
                {overall(player) - overall(chosen!)} (cầu thủ đang xem so với
                người được chọn)
              </small>
            </p>
          )}
        </div>
        <div className="table-scroll">
          <table className="attrs">
            <thead>
              <tr>
                <th scope="col">Thuộc tính</th>
                <th scope="col">Hiện tại / Trần</th>
                <th scope="col">Phát triển</th>
                {other && <th scope="col">{other.name}</th>}
              </tr>
            </thead>
            <tbody>
              {ATTRS.map((a) => (
                <tr key={a}>
                  <th scope="row">{LABELS.attrs[a]}</th>
                  <td>
                    <b>{player.attrs[a]}</b>
                    <span className="muted"> / {template.caps[a]}</span>
                  </td>
                  <td>
                    <div className="attr-bar" aria-hidden="true">
                      <i style={{ width: `${player.attrs[a]}%` }} />
                      <em style={{ left: `${template.caps[a]}%` }} />
                    </div>
                  </td>
                  {chosen && (
                    <td>
                      {chosen.attrs[a]}{" "}
                      <span
                        className={
                          player.attrs[a] >= chosen.attrs[a]
                            ? "positive"
                            : "negative"
                        }
                      >
                        ({player.attrs[a] - chosen.attrs[a] >= 0 ? "+" : ""}
                        {player.attrs[a] - chosen.attrs[a]})
                      </span>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="profile-value">
          <span>
            Giá tuyển <b>{money(template.buyPrice)}</b>
          </span>
          <span>
            Giá bán{" "}
            <b>{money(Math.floor(template.buyPrice * CONFIG.sellRatio))}</b>
          </span>
        </div>
        <details>
          <summary>Cách đọc chỉ số và nguồn cầu thủ</summary>
          <p className="muted">
            Chân dung là nhân vật minh họa, không mô phỏng chính xác ngoại hình
            cầu thủ thật. Vạch vàng là trần của từng thuộc tính. OVR tính từ
            thuộc tính hiện tại theo vị trí tự nhiên; hiệu dụng áp dụng vị trí
            và thể lực. Tập luyện tăng nhỏ có thể chưa thay đổi OVR sau làm
            tròn. Chỉ số do game thiết kế, không phải điểm UEFA/EA.
          </p>
          {template.provenance ? (
            <p>
              CLB trên nguồn: {template.provenance.sourceClub} ·{" "}
              <a
                href={template.provenance.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Danh tính trên UEFA
              </a>{" "}
              ({template.provenance.observedAt})
            </p>
          ) : (
            <p>Cầu thủ giả lập được giữ nguyên từ bản lưu cũ.</p>
          )}
        </details>
      </section>
    </div>
  );
}

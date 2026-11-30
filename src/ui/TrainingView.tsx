import { TrainingArt } from "./ClubArt";
import { PlayerAvatar } from "./PlayerAvatar";
import { CONFIG, LABELS } from "../content/config";
import { TEMPLATE_BY_ID } from "../content/players";
import {
  ATTRS,
  type Attr,
  type Career,
  type Group,
  type Player,
} from "../domain/types";
import { trainingPreview } from "../domain/career";
import { overall } from "../domain/overall";
import type { Command } from "../application/commands";
import { Icon } from "./Icon";
import { money } from "./shared";
const priorities: Record<Group, Attr[]> = {
  GK: ["reflexes", "handling", "aerial"],
  DEF: ["tackling", "marking", "passing"],
  MID: ["passing", "dribbling", "positioning"],
  FWD: ["finishing", "heading", "pace"],
};
export function TrainingView({
  career: c,
  selected,
  attr,
  disabled,
  onSelect,
  onAttr,
  onSend,
  onProfile,
}: {
  career: Career;
  selected?: string;
  attr: Attr;
  disabled: boolean;
  onSelect: (id: string) => void;
  onAttr: (attr: Attr) => void;
  onSend: (cmd: Command) => Promise<void>;
  onProfile: (p: Player) => void;
}) {
  const player =
      c.team.roster.find((p) => p.playerId === selected) ?? c.team.roster[0],
    template = TEMPLATE_BY_ID[player.templateId],
    preview = trainingPreview(player, attr, c.facility),
    cap = template.caps[attr],
    trained = c.trained.includes(player.playerId),
    free = !c.claimed.includes("quest:training");
  const freeExtra = Math.max(
      0,
      3 +
        Math.floor(player.attrs[attr] / 20) -
        player.trainingPoints -
        CONFIG.tp[c.facility],
    ),
    freePreview = trainingPreview(player, attr, c.facility, freeExtra);
  const blocked =
    disabled || trained || c.trainingLeft === 0 || player.attrs[attr] >= cap;
  function select(id: string) {
    onSelect(id);
    const p = c.team.roster.find((p) => p.playerId === id)!;
    onAttr(priorities[TEMPLATE_BY_ID[p.templateId].group][0]);
  }
  return (
    <>
      <div className="section-heading">
        <div>
          <p className="eyebrow">TRUNG TÂM PHÁT TRIỂN CẦU THỦ</p>
          <h1>Sân tập CLB</h1>
          <p className="muted">
            Chọn người, chọn mục tiêu và nhìn rõ hiệu quả trước khi tập.
          </p>
        </div>
        <span className="pill">
          <Icon name="training" />
          {c.trainingLeft}/3 lượt còn lại
        </span>
      </div>
      <div className="training-workspace">
        <section className="panel trainees-panel">
          <div className="panel-heading">
            <h2>Đội hình huấn luyện</h2>
            <span className="pill">{c.team.roster.length} người</span>
          </div>
          <label>
            Cầu thủ huấn luyện
            <select
              aria-label="Cầu thủ huấn luyện"
              value={player.playerId}
              onChange={(e) => select(e.target.value)}
            >
              {c.team.roster.map((p) => (
                <option key={p.playerId} value={p.playerId}>
                  {TEMPLATE_BY_ID[p.templateId].name} · OVR {overall(p)} ·{" "}
                  {p.trainingPoints} TP
                </option>
              ))}
            </select>
          </label>
          <div className="trainee-grid">
            {c.team.roster.map((p) => {
              const t = TEMPLATE_BY_ID[p.templateId];
              return (
                <button
                  key={p.playerId}
                  className={
                    player.playerId === p.playerId
                      ? "trainee-card active"
                      : "trainee-card"
                  }
                  aria-pressed={player.playerId === p.playerId}
                  onClick={() => select(p.playerId)}
                >
                  <PlayerAvatar
                    identity={p.templateId}
                    number={t.positions[0]}
                    portrait
                    kit={t.group === "GK" ? "keeper" : "home"}
                    expression={
                      c.trained.includes(p.playerId) ? "happy" : "neutral"
                    }
                  />
                  <span>
                    <b>{t.name}</b>
                    <small>
                      OVR {overall(p)} · {p.trainingPoints} TP
                    </small>
                    <small
                      className={
                        c.trained.includes(p.playerId) ? "positive" : "muted"
                      }
                    >
                      {c.trained.includes(p.playerId)
                        ? "Đã tập chu kỳ này"
                        : t.style}
                    </small>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
        <div className="training-plan">
          <section className="panel">
            <div className="panel-heading training-identity">
              <PlayerAvatar
                className="training-selected"
                identity={player.templateId}
                number={template.positions[0]}
                expression={trained ? "happy" : "focused"}
                kit={template.group === "GK" ? "keeper" : "home"}
              />

              <div>
                <p className="eyebrow">KẾ HOẠCH CÁ NHÂN</p>
                <h2>{template.name}</h2>
              </div>
              <span className="ovr-badge">OVR {overall(player)}</span>
            </div>
            <p className="muted">
              {template.positions.join(" / ")} · {player.trainingPoints} điểm
              huấn luyện (TP) đang tích lũy
            </p>
            <div
              className="training-targets"
              aria-label="Mục tiêu theo vai trò"
            >
              {priorities[template.group].map((a) => (
                <button
                  key={a}
                  aria-pressed={attr === a}
                  onClick={() => onAttr(a)}
                >
                  <span>{LABELS.attrs[a]}</span>
                  <b>
                    {player.attrs[a]}
                    <small>/{template.caps[a]}</small>
                  </b>
                </button>
              ))}
            </div>
            <label>
              Thuộc tính mục tiêu
              <select
                aria-label="Thuộc tính mục tiêu"
                value={attr}
                onChange={(e) => onAttr(e.target.value as Attr)}
              >
                {ATTRS.map((a) => (
                  <option key={a} value={a}>
                    {LABELS.attrs[a]} · {player.attrs[a]}/{template.caps[a]}
                  </option>
                ))}
              </select>
            </label>
            <div
              className="training-preview"
              key={`${player.playerId}:${attr}:${player.attrs[attr]}`}
            >
              <span>{LABELS.attrs[attr]} · Xem trước buổi tập</span>
              <strong>
                {player.attrs[attr]} <span>→</span> {preview.attribute}
              </strong>
              <p>
                <b>
                  {preview.gain
                    ? `+${preview.gain} điểm thuộc tính`
                    : `Tích lũy thêm ${CONFIG.tp[c.facility]} TP`}
                </b>{" "}
                · Trần {cap}
              </p>
              <p>
                OVR {overall(player)} →{" "}
                {overall({
                  ...player,
                  attrs: { ...player.attrs, [attr]: preview.attribute },
                })}
              </p>
              <p>
                Nhận {CONFIG.tp[c.facility]} TP · Dư sau tập: {preview.tp} TP ·
                Chi phí {money(CONFIG.trainingFee)} tiền
              </p>
              {preview.gain === 0 && player.attrs[attr] < cap && (
                <small>
                  TP được giữ lại. Cần đủ{" "}
                  {3 + Math.floor(player.attrs[attr] / 20)} TP để tăng điểm tiếp
                  theo.
                </small>
              )}
            </div>
            {trained && (
              <p className="warning">
                <Icon name="check" /> Đã tập trong chu kỳ này. Thi đấu trận có
                thưởng để cấp lại lượt.
              </p>
            )}
            {c.trainingLeft === 0 && (
              <p className="warning">
                Đã dùng hết 3 lượt. Thi đấu một trận có thưởng để nhận chu kỳ
                mới.
              </p>
            )}
            {player.attrs[attr] >= cap && (
              <p className="warning">
                Thuộc tính đã chạm trần. Chọn mục tiêu khác để tiếp tục phát
                triển.
              </p>
            )}
            {c.money < CONFIG.trainingFee && (
              <p className="warning">
                Cần thêm {money(CONFIG.trainingFee - c.money)} tiền. Bạn vẫn có
                thể thi đấu miễn phí để kiếm thưởng.
              </p>
            )}
            <div className="action-row">
              <button
                className="primary"
                disabled={blocked || c.money < CONFIG.trainingFee}
                onClick={() =>
                  void onSend({
                    type: "TRAIN",
                    playerId: player.playerId,
                    attr,
                  })
                }
              >
                <Icon name="training" /> Huấn luyện ·{" "}
                {money(CONFIG.trainingFee)} tiền
              </button>
              {free && (
                <button
                  disabled={blocked}
                  onClick={() =>
                    void onSend({
                      type: "TRAIN",
                      playerId: player.playerId,
                      attr,
                      tutorial: true,
                    })
                  }
                >
                  Lượt hướng dẫn miễn phí
                </button>
              )}
            </div>
            {free && (
              <p className="free-training-hint">
                Lượt hướng dẫn: {LABELS.attrs[attr]} {player.attrs[attr]} →{" "}
                {freePreview.attribute}, miễn phí một lần; cấp bù TP nếu cần.
              </p>
            )}
            <button className="text-button" onClick={() => onProfile(player)}>
              Xem 12 thuộc tính và trần <Icon name="arrow" />
            </button>
            <details>
              <summary>Điểm huấn luyện hoạt động thế nào?</summary>
              <p>
                TP cần tăng một điểm = 3 + floor(thuộc tính / 20). TP dư được
                giữ lại. Mỗi cầu thủ chỉ tập một lần trong chu kỳ; nghỉ ngày
                không cấp thêm lượt. Tăng nhỏ có thể chưa thay đổi OVR sau làm
                tròn.
              </p>
            </details>
          </section>
          <section className="panel facility">
            <div className="panel-heading">
              <h2>
                <Icon name="training" /> Cơ sở huấn luyện
              </h2>
              <span className="pill">Cấp {c.facility}/2</span>
            </div>
            <TrainingArt />
            <div className="facility-levels">
              {CONFIG.tp.map((tp, i) => (
                <div key={i} className={i <= c.facility ? "unlocked" : ""}>
                  <span>{i === 0 ? "Cơ bản" : `Cấp ${i}`}</span>
                  <b>+{tp} TP</b>
                  <small>
                    {i === c.facility
                      ? "Đang sử dụng"
                      : i < c.facility
                        ? "Đã mở"
                        : "Chưa mở"}
                  </small>
                </div>
              ))}
            </div>
            {c.facility < 2 ? (
              <>
                <p>
                  Nâng sân để mỗi lượt nhận {CONFIG.tp[c.facility + 1]} TP. Vẫn
                  giữ 3 lượt mỗi chu kỳ.
                </p>
                <button
                  disabled={
                    disabled || c.money < CONFIG.facilityCosts[c.facility + 1]
                  }
                  onClick={() => void onSend({ type: "UPGRADE" })}
                >
                  Nâng cấp · {money(CONFIG.facilityCosts[c.facility + 1])} tiền
                </button>
                {c.money < CONFIG.facilityCosts[c.facility + 1] && (
                  <small className="warning">
                    Cần thêm{" "}
                    {money(CONFIG.facilityCosts[c.facility + 1] - c.money)}{" "}
                    tiền.
                  </small>
                )}
              </>
            ) : (
              <p className="positive">
                <Icon name="check" /> Sân tập đã đạt cấp tối đa.
              </p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

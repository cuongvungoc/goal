import { ClubBadge } from "./ClubArt";
import type { Career, Team } from "../domain/types";
import { FORMATIONS, LABELS, CONFIG } from "../content/config";
import { positionFactor } from "../domain/team";
import { FormationPitch } from "./Pitch";
import { Rating } from "./shared";
import { Icon } from "./Icon";
import type { MatchRequest } from "./ClubHub";
export function MatchLobby({
  career,
  opponent,
  request,
  busy,
  disabled,
  onStart,
  onSquad,
  onCancel,
}: {
  career: Career;
  opponent: Team;
  request: MatchRequest;
  busy: boolean;
  disabled: boolean;
  onStart: () => void;
  onSquad: () => void;
  onCancel: () => void;
}) {
  const team = career.team,
    tired = team.lineup.filter(
      (id) => team.roster.find((p) => p.playerId === id)!.stamina < 65,
    ).length,
    misplaced = team.lineup.filter(
      (id, i) =>
        positionFactor(
          team.roster.find((p) => p.playerId === id)!,
          FORMATIONS[team.formation][i],
        ) < 1,
    ).length;
  return (
    <>
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            {request.kind === "friendly"
              ? "GIAO HỮU · KHÔNG TIÊU HAO"
              : request.kind === "league"
                ? `GIẢI QUỐC NỘI · VÒNG ${career.season.round + 1}`
                : `CHIẾN DỊCH · MÀN ${request.nodeId}`}
          </p>
          <h1>Chuẩn bị trận đấu</h1>
          <p className="muted">
            Kiểm tra lần cuối. Trận chỉ bắt đầu khi bạn sẵn sàng.
          </p>
        </div>
        <button onClick={onCancel}>Về CLB</button>
      </div>
      <section className="scoreboard preflight">
        <div>
          <ClubBadge name={team.name} />
          <h2>{team.name}</h2>
          <small>{team.formation}</small>
        </div>
        <strong>VS</strong>
        <div>
          <ClubBadge name={opponent.name} away />
          <h2>{opponent.name}</h2>
          <small>{opponent.formation}</small>
        </div>
      </section>
      <div className="split">
        <section className="panel">
          <div className="panel-heading">
            <h2>Đội hình xuất phát</h2>
            <button onClick={onSquad}>Điều chỉnh đội</button>
          </div>
          <FormationPitch team={team} onSlot={onSquad} />
          <Rating team={team} />
        </section>
        <section className="panel preflight-checks">
          <p className="eyebrow">HỒ SƠ ĐỐI THỦ</p>
          <h2>{opponent.name}</h2>
          <Rating team={opponent} />
          <p>
            {LABELS.attack[opponent.tactics.attack]} ·{" "}
            {LABELS.defense[opponent.tactics.defense]}
          </p>
          <hr />
          <h3>Trước giờ bóng lăn</h3>
          <p>
            <Icon name="check" /> Đã đăng ký 11 đá chính và 5 dự bị.
          </p>
          <p>
            <Icon name={tired ? "warning" : "check"} />
            {tired
              ? `${tired} cầu thủ đá chính dưới 65% thể lực.`
              : "Đội hình đã sẵn sàng thể lực."}
          </p>
          <p>
            <Icon name={misplaced ? "warning" : "check"} />
            {misplaced
              ? `${misplaced} người ở vị trí phụ hoặc lệch vị trí.`
              : "Các cầu thủ đá đúng vị trí tự nhiên."}
          </p>
          <p className="muted">
            {request.kind === "friendly"
              ? "Giao hữu dùng bản sao đội bóng, không thay đổi tiền, XP hoặc thể lực."
              : `Trận chính thức có phí ${CONFIG.matchFee}, được trừ khi hoàn thành; không cần trả trước. Sau trận nhận thưởng theo kết quả.`}
          </p>
          <button
            className="primary large"
            disabled={busy || disabled}
            onClick={onStart}
          >
            <Icon name="play" />
            {busy ? "Đang chuẩn bị…" : "Vào trận"}
          </button>
          <small>Giờ nghỉ ở phút 45 · Tối đa 3 lần thay người.</small>
        </section>
      </div>
    </>
  );
}

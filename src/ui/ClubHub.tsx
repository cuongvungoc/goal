import { CampusArt } from "./ClubArt";
import { PlayerAvatar } from "./PlayerAvatar";
import type { Career } from "../domain/types";
import { FORMATIONS, LABELS, CONFIG, REGIONS } from "../content/config";
import { CAMPAIGN } from "../content/opponents";
import { canPlayNode } from "../application/commands";
import { positionFactor } from "../domain/team";
import { standings } from "../domain/season";
import { FormationPitch } from "./Pitch";
import { Rating } from "./shared";
import { Icon } from "./Icon";
import type { Page } from "./navigation";
export interface MatchRequest {
  kind: "campaign" | "league" | "friendly";
  nodeId?: number;
}
export function ClubHub({
  career: c,
  disabled,
  locked,
  onNavigate,
  onPrepare,
  onRest,
}: {
  career: Career;
  disabled: boolean;
  locked: boolean;
  onNavigate: (p: Page) => void;
  onPrepare: (r: MatchRequest) => void;
  onRest: () => void;
}) {
  const team = c.team,
    nextNode = Math.min(20, c.firstWins.length + 1),
    campaignReady = c.firstWins.length < 20 && !canPlayNode(c, nextNode);
  const fixture = c.season.fixtures.find(
    (f) =>
      f.round === c.season.round + 1 &&
      (f.home === "player" || f.away === "player"),
  );
  const opponent =
    fixture &&
    c.npcTeams.find(
      (t) =>
        t.clubId === (fixture.home === "player" ? fixture.away : fixture.home),
    );
  const tired = team.lineup.filter(
    (id) => team.roster.find((p) => p.playerId === id)!.stamina < 65,
  ).length;
  const misplaced = team.lineup.filter(
    (id, i) =>
      positionFactor(
        team.roster.find((p) => p.playerId === id)!,
        FORMATIONS[team.formation][i],
      ) < 1,
  ).length;
  const rank = standings(c.season).findIndex((r) => r.clubId === "player") + 1;
  const request: MatchRequest = campaignReady
    ? { kind: "campaign", nodeId: nextNode }
    : { kind: "league" };
  const available = campaignReady || !!opponent;
  return (
    <>
      <div className="section-heading">
        <div>
          <p className="eyebrow">NGÔI NHÀ BÓNG ĐÁ / {team.name}</p>
          <h1>Chào mừng trở lại, HLV.</h1>
          <p className="muted">
            Một đội bóng. Một hành trình. Quyết định tiếp theo là của bạn.
          </p>
        </div>
        <span className="season-stamp">
          <Icon name="cup" /> Mùa {c.season.seasonId.replace("season-", "")}
        </span>
      </div>
      <div className="hub-lead">
        <section className="match-hero">
          <CampusArt />
          <div className="hero-content">
            <span className="live-label">
              <span className="status-dot" />
              {locked ? "TRẬN ĐẤU ĐANG DỞ" : "THỬ THÁCH TIẾP THEO"}
            </span>
            <p className="eyebrow">
              {locked
                ? "Trở lại băng ghế huấn luyện"
                : campaignReady
                  ? `Chiến dịch · Màn ${nextNode} · ${REGIONS[Math.floor((nextNode - 1) / 5)]}`
                  : opponent
                    ? `Giải quốc nội · Vòng ${c.season.round + 1}`
                    : "Mùa giải đã kết thúc"}
            </p>
            <h2>
              {locked ? (
                `${team.name} ${c.match!.score.join(" : ")} ${c.match!.teams[1].name}`
              ) : available ? (
                <>
                  Sẵn sàng đối đầu
                  <br />
                  <em>
                    {campaignReady
                      ? CAMPAIGN[nextNode - 1].name
                      : opponent!.name}
                    ?
                  </em>
                </>
              ) : (
                "Viết tiếp mùa giải mới."
              )}
            </h2>
            <p>
              {locked
                ? `Phút ${c.match!.tick} · Đội bóng đang chờ chỉ đạo của bạn.`
                : tired
                  ? `${tired} cầu thủ đá chính cần hồi phục. Kiểm tra đội trước khi ra sân.`
                  : "Xem đối thủ, kiểm tra đội hình và chọn lối chơi của bạn."}
            </p>
            <button
              className="primary large"
              disabled={locked ? false : disabled}
              onClick={() =>
                locked
                  ? onNavigate("match")
                  : available
                    ? onPrepare(request)
                    : onNavigate("league")
              }
            >
              {locked
                ? "Tiếp tục trận đấu"
                : available
                  ? "Chuẩn bị trận đấu"
                  : "Đến giải quốc nội"}{" "}
              <Icon name="arrow" />
            </button>
          </div>
        </section>
        <section className="panel coach-card">
          <PlayerAvatar
            className="coach-avatar"
            identity="coach-cau-truong"
            number="HLV"
            portrait
            expression="happy"
            kit="keeper"
          />
          <div className="panel-heading">
            <h2>
              <Icon name="team" /> Góc trợ lý
            </h2>
            <span className="pill">Gợi ý cho bạn</span>
          </div>
          {locked ? (
            <>
              <h3>Tập trung vào trận đấu.</h3>
              <p>
                Đội hình và các hoạt động CLB đang khóa. Bạn có thể điều chỉnh
                tại giờ nghỉ.
              </p>
              <button onClick={() => onNavigate("match")}>
                Trở lại trận đấu <Icon name="arrow" />
              </button>
            </>
          ) : (
            <>
              <div
                className={`coach-message ${tired ? "needs-attention" : ""}`}
              >
                <Icon name={tired ? "warning" : "check"} />
                <div>
                  <b>
                    {tired
                      ? `${tired} người cần hồi phục`
                      : "Đội hình sẵn sàng thể lực"}
                  </b>
                  <p>
                    {tired
                      ? `Nghỉ một ngày hồi ${CONFIG.restRecovery} thể lực cho cả đội.`
                      : "Bạn có thể thử chiến thuật bằng một trận giao hữu miễn phí."}
                  </p>
                </div>
              </div>
              <button disabled={disabled} onClick={onRest}>
                <Icon name="moon" /> Nghỉ một ngày · +{CONFIG.restRecovery} thể
                lực
              </button>
              {misplaced > 0 && (
                <button
                  className="coach-link"
                  onClick={() => onNavigate("squad")}
                >
                  <span>{misplaced} vị trí chưa tự nhiên</span>
                  <Icon name="arrow" />
                </button>
              )}
              <button
                className="coach-link"
                onClick={() => onNavigate("training")}
              >
                <span>
                  {c.trainingLeft
                    ? `Còn ${c.trainingLeft} lượt huấn luyện`
                    : "Thi đấu để nhận lại lượt tập"}
                </span>
                <Icon name="arrow" />
              </button>
              <small>Nghỉ không cấp tiền, XP hoặc lượt tập.</small>
            </>
          )}
        </section>
      </div>
      <div className="hub-stats">
        <button className="panel" onClick={() => onNavigate("squad")}>
          <Icon name="team" />
          <span>
            Quân số CLB
            <strong>
              {team.roster.length}
              <small> / 22</small>
            </strong>
          </span>
          <span className="muted">11 đá chính · 5 dự bị</span>
        </button>
        <button className="panel" onClick={() => onNavigate("training")}>
          <Icon name="training" />
          <span>
            Sân tập<strong>Cấp {c.facility}</strong>
          </span>
          <span className="muted">{c.trainingLeft}/3 lượt còn lại</span>
        </button>
        <div className="panel manager-progress">
          <span>
            Cấp quản lý <b>{c.managerLevel} / 20</b>
          </span>
          <progress
            aria-label="Tiến độ cấp quản lý"
            value={c.managerLevel === 20 ? 1 : c.managerXP}
            max={c.managerLevel === 20 ? 1 : 100 + 40 * (c.managerLevel - 1)}
          />
          <small>
            {c.managerLevel === 20
              ? "Đã đạt cấp tối đa"
              : `${c.managerXP} / ${100 + 40 * (c.managerLevel - 1)} XP tới cấp tiếp`}
          </small>
        </div>
      </div>
      <section className="campus-destinations" aria-label="Khám phá CLB">
        <button onClick={() => onNavigate("squad")}>
          <Icon name="team" />
          <span>
            Phòng thay đồ<small>{team.formation} · 11 đá chính</small>
          </span>
          <Icon name="arrow" />
        </button>
        <button onClick={() => onNavigate("training")}>
          <Icon name="training" />
          <span>
            Sân tập CLB
            <small>
              Cấp {c.facility} · {c.trainingLeft} lượt tập
            </small>
          </span>
          <Icon name="arrow" />
        </button>
        <button onClick={() => onNavigate("league")}>
          <Icon name="cup" />
          <span>
            Sân vận động
            <small>
              Mùa {c.season.seasonId.replace("season-", "")} · {c.season.round}
              /14 vòng
            </small>
          </span>
          <Icon name="arrow" />
        </button>
      </section>
      <div className="hub-bottom">
        <section className="panel squad-preview">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">
                {locked ? "ĐỘI HÌNH ĐĂNG KÝ TRƯỚC TRẬN" : "ĐỘI BÓNG CỦA BẠN"}
              </p>
              <h2>
                {team.formation}{" "}
                <small>{LABELS.attack[team.tactics.attack]}</small>
              </h2>
            </div>
            <button className="text-button" onClick={() => onNavigate("squad")}>
              Xếp đội <Icon name="arrow" />
            </button>
          </div>
          <div className="preview-content">
            <FormationPitch team={team} onSlot={() => onNavigate("squad")} />
            <div>
              <Rating team={team} />
              <p className="muted">
                {LABELS.defense[team.tactics.defense]} ·{" "}
                {LABELS.mentality[team.tactics.mentality]}
              </p>
              <button
                disabled={disabled}
                onClick={() => onPrepare({ kind: "friendly" })}
              >
                Giao hữu thử nghiệm <Icon name="arrow" />
              </button>
              <small className="muted">
                Không tiêu hao thể lực hay tài nguyên.
              </small>
            </div>
          </div>
        </section>
        <section className="panel competition-card">
          <div className="panel-heading">
            <h2>
              <Icon name="cup" /> Hành trình CLB
            </h2>
          </div>
          <button
            className="competition-link"
            onClick={() => onNavigate("campaign")}
          >
            <div>
              <span className="eyebrow">CHIẾN DỊCH</span>
              <h3>{c.firstWins.length}/20 màn đã chinh phục</h3>
              <progress
                aria-label="Tiến độ chiến dịch"
                value={c.firstWins.length}
                max="20"
              />
            </div>
            <Icon name="arrow" />
          </button>
          <button
            className="competition-link"
            onClick={() => onNavigate("league")}
          >
            <div>
              <span className="eyebrow">
                GIẢI QUỐC NỘI · MỨC {c.season.tier + 1}
              </span>
              <h3>
                {c.season.round
                  ? `Hạng ${rank} · Đã đá ${c.season.round}/14 vòng`
                  : "Mùa giải đang chờ khai cuộc"}
              </h3>
              <p>
                {opponent
                  ? `Trận tiếp theo: ${opponent.name}`
                  : "Hoàn thành mùa giải và bắt đầu hành trình mới."}
              </p>
            </div>
            <Icon name="arrow" />
          </button>
        </section>
      </div>
    </>
  );
}

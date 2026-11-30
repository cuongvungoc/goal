import { useState } from "react";
import { CONFIG, COUNTER, LABELS, REGIONS } from "../content/config";
import { CAMPAIGN, campaignOpponent } from "../content/opponents";
import { TEMPLATE_BY_ID } from "../content/players";
import { canPlayNode } from "../application/commands";
import type { Career, Player } from "../domain/types";
import { Icon, StadiumArt } from "./Icon";
import { money } from "./shared";
function RegionScene({ region }: { region: number }) {
  if (region === 3) return <StadiumArt />;
  return (
    <svg className="region-scene" viewBox="0 0 500 180" aria-hidden="true">
      <circle cx="390" cy="45" r="24" fill="currentColor" opacity=".22" />
      {region === 2 ? (
        <>
          <path
            d="m0 180 135-160 115 140 90-118 160 138"
            fill="currentColor"
            opacity=".15"
          />
          <path d="m200 180 100-105 75 105" fill="currentColor" opacity=".15" />
        </>
      ) : region === 1 ? (
        <>
          <path
            d="M0 125q62-35 125 0t125 0 125 0 125 0v55H0Z"
            fill="currentColor"
            opacity=".2"
          />
          <path
            d="M0 150q62-35 125 0t125 0 125 0 125 0"
            fill="none"
            stroke="currentColor"
            opacity=".35"
            strokeWidth="3"
          />
        </>
      ) : (
        <>
          <path
            d="M0 140q100-110 240-25T500 90v90H0Z"
            fill="currentColor"
            opacity=".14"
          />
          <path
            d="M0 160q180-90 350-20l150 40H0Z"
            fill="currentColor"
            opacity=".17"
          />
          <path
            d="M355 110V80h50v30"
            fill="none"
            stroke="currentColor"
            opacity=".5"
            strokeWidth="3"
          />
        </>
      )}
    </svg>
  );
}
export function CampaignView({
  career: c,
  disabled,
  onPrepare,
  onScout,
}: {
  career: Career;
  disabled: boolean;
  onPrepare: (node: number) => void;
  onScout: (p: Player) => void;
}) {
  const [region, setRegion] = useState(() =>
      Math.min(3, Math.floor(c.firstWins.length / 5)),
    ),
    nodes = CAMPAIGN.filter((n) => n.region === region),
    wins = nodes.filter((n) => c.firstWins.includes(n.nodeId)).length;
  return (
    <>
      <div className="section-heading">
        <div>
          <p className="eyebrow">HÀNH TRÌNH TỪ SÂN CỎ ĐẾN VINH QUANG</p>
          <h1>Chinh phục bản đồ</h1>
          <p className="muted">
            20 thử thách, bốn miền sân cỏ. Mỗi chiến thắng mở ra một chặng mới.
          </p>
        </div>
        <span className="pill">
          <Icon name="cup" />
          {c.firstWins.length}/20 đã thắng
        </span>
      </div>
      <nav className="region-tabs" aria-label="Khu vực chiến dịch">
        {REGIONS.map((name, i) => {
          const done = CAMPAIGN.filter(
            (n) => n.region === i && c.firstWins.includes(n.nodeId),
          ).length;
          return (
            <button
              key={name}
              aria-current={region === i ? "step" : undefined}
              className={region === i ? "active" : ""}
              onClick={() => setRegion(i)}
            >
              <span className="region-tab-number">0{i + 1}</span>
              <span>
                <b>{name}</b>
                <small>
                  {done}/5 màn · Cấp {CONFIG.regionLevels[i]}
                </small>
              </span>
              {done === 5 && <Icon name="check" />}
            </button>
          );
        })}
      </nav>
      <section className={`campaign-landscape landscape-${region}`}>
        <RegionScene region={region} />
        <div>
          <p className="eyebrow">
            KHU VỰC 0{region + 1} / CẤP QUẢN LÝ {CONFIG.regionLevels[region]}
          </p>
          <h2>{REGIONS[region]}</h2>
          <p>
            {
              [
                "Những bước chạy đầu tiên. Tìm bản sắc cho đội bóng của bạn.",
                "Tiến ra bờ biển, đối đầu những đội bóng giàu tốc độ.",
                "Vượt qua các thử thách trên hành trình chinh phục đỉnh cao.",
                "Ánh đèn thành phố đang chờ một nhà vô địch mới.",
              ][region]
            }
          </p>
          <div className="landscape-progress">
            <progress
              aria-label={`Tiến độ ${REGIONS[region]}`}
              value={wins}
              max="5"
            />
            <span>{wins}/5 màn đã thắng</span>
          </div>
        </div>
      </section>
      <div className="campaign-grid campaign-path">
        {nodes.map((n) => {
          const reason = canPlayNode(c, n.nodeId),
            won = c.firstWins.includes(n.nodeId),
            counter = COUNTER[c.team.tactics.attack][n.defense];
          return (
            <section
              className={`panel node ${won ? "won" : reason ? "locked" : "available"}`}
              key={n.nodeId}
            >
              <div className="panel-heading">
                <span className="node-number">
                  {String(n.nodeId).padStart(2, "0")}
                </span>
                <span>
                  {won ? (
                    <>
                      <Icon name="check" />
                      Đã thắng
                    </>
                  ) : reason ? (
                    "Chưa mở"
                  ) : (
                    "Sẵn sàng"
                  )}
                </span>
              </div>
              <h3>{n.name}</h3>
              <p className="muted">
                Chỉ số mục tiêu <b>{n.strength}</b>
                <br />
                {LABELS.attack[n.attack]} · {LABELS.defense[n.defense]}
              </p>
              <p
                className={
                  counter > 0 ? "positive" : counter < 0 ? "warning" : "muted"
                }
              >
                {counter > 0
                  ? "Thuận lợi"
                  : counter < 0
                    ? "Cần lưu ý"
                    : "Trung tính"}{" "}
                · Khắc chế {counter > 0 ? "+" : ""}
                {Math.round(counter * 100)}% nhịp
              </p>
              <p className="node-reward">
                <Icon name="cup" />
                {won
                  ? "50% tiền / XP khi đấu lại"
                  : `+${money(CONFIG.firstWinMoney)} tiền / +${CONFIG.firstWinXP} XP thắng đầu`}
              </p>
              <button
                className="text-button"
                onClick={() => {
                  const op = campaignOpponent(n.nodeId);
                  onScout(
                    op.roster.find(
                      (p) => TEMPLATE_BY_ID[p.templateId].group === "FWD",
                    )!,
                  );
                }}
              >
                Do thám cầu thủ
              </button>
              {reason ? (
                <small className="lock-reason">{reason}</small>
              ) : (
                <button
                  className="primary"
                  disabled={disabled}
                  onClick={() => onPrepare(n.nodeId)}
                >
                  {won ? "Đấu lại" : "Thi đấu"} →
                </button>
              )}
            </section>
          );
        })}
      </div>
      <p className="campaign-help">
        <Icon name="check" /> Không trả phí trước. Thua vẫn có thưởng; thắng lần
        đầu mỗi màn nhận thêm phần thưởng một lần.
      </p>
    </>
  );
}

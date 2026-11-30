import { QUESTS } from "../content/config";
import type { Career } from "../domain/types";
import type { Page } from "./navigation";
import { Icon } from "./Icon";
const labels = QUESTS.map((label, i) =>
  i === 4 ? "Thử một trận giao hữu" : i === 6 ? "Nhận thưởng trận đầu" : label,
);
const destinations: Page[] = [
  "home",
  "squad",
  "squad",
  "squad",
  "home",
  "training",
  "campaign",
  "market",
];
const tips = [
  "Đặt tên CLB và bắt đầu với 16 cầu thủ cùng ngân sách ban đầu.",
  "So sánh hai tiền đạo: xem dứt điểm, đánh đầu và khả năng phát triển.",
  "Chọn cầu thủ rồi gán vị trí trên sân. Trợ lý cho bạn xem trước đội hình.",
  "Mở tab Chiến thuật để chọn cách tấn công, phòng ngự và mức chủ động.",
  "Thử một trận giao hữu để làm quen mà không tiêu hao tài nguyên.",
  "Chọn lượt hướng dẫn miễn phí để thử tăng thuộc tính bằng điểm huấn luyện (TP).",
  "Chơi màn chiến dịch đầu tiên, sau trận bấm Nhận thưởng & tiếp tục để lưu tiến trình.",
  "Xem ứng viên hiện tại và so sánh với cầu thủ cùng vai trò trong đội.",
];
export function TutorialGuide({
  career: c,
  page,
  expanded,
  onExpand,
  onNavigate,
  onSkip,
  disabled,
}: {
  career: Career;
  page: Page;
  expanded: boolean;
  onExpand: () => void;
  onNavigate: (p: Page) => void;
  onSkip: () => void;
  disabled: boolean;
}) {
  const complete = c.tutorial.length,
    local =
      page === "home"
        ? -1
        : destinations.findIndex(
            (p, i) => p === page && !c.tutorial.includes(`q${i + 1}`),
          ),
    next =
      local >= 0
        ? local
        : QUESTS.findIndex((_, i) => !c.tutorial.includes(`q${i + 1}`));
  if (!expanded && (c.tutorialSkipped || next < 0)) return null;
  return (
    <section
      tabIndex={-1}
      className={`tutorial-guide ${expanded ? "expanded" : ""}`}
      aria-label="Hướng dẫn HLV"
    >
      <div className="guide-overview">
        <Icon name="club" />
        <div>
          <b>{expanded ? "Sổ tay HLV" : `Bước ${next + 1}: ${labels[next]}`}</b>
          <p>
            {expanded
              ? `${complete}/8 bước đã hoàn thành. Có thể xem lại bất cứ lúc nào.`
              : tips[next]}
          </p>
        </div>
        <button className="text-button" onClick={onExpand}>
          {expanded ? "Thu gọn" : "8 bước làm quen"}
        </button>
        {!c.tutorialSkipped && (
          <button className="text-button" disabled={disabled} onClick={onSkip}>
            Bỏ qua hướng dẫn
          </button>
        )}
      </div>
      {expanded && (
        <div className="quests">
          {labels.map((label, i) => (
            <button
              key={label}
              className={c.tutorial.includes(`q${i + 1}`) ? "complete" : ""}
              onClick={() => onNavigate(destinations[i])}
            >
              <span>
                {c.tutorial.includes(`q${i + 1}`) ? (
                  <Icon name="check" />
                ) : (
                  i + 1
                )}
              </span>
              <div>
                <b>{label}</b>
                <small>{tips[i]}</small>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

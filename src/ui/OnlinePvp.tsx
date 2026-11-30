import { useEffect, useState } from "react";
import type { Command } from "../application/commands";
import type { MatchSession } from "../domain/types";
import { clone } from "../domain/team";
import type { HistoryEntry, RoomView } from "../online/types";
import { ClubBadge } from "./ClubArt";
import { MatchView } from "./MatchView";
function ownView(session: MatchSession, side: number): MatchSession {
  if (!side) return session;
  const s = clone(session);
  for (const key of [
    "initial",
    "teams",
    "score",
    "stats",
    "momentum",
    "tacticTicks",
    "substitutions",
    "removed",
  ] as const)
    (s[key] as unknown[]).reverse();
  s.halfPlans?.reverse();
  s.events.forEach((e) => e.scoreAfter?.reverse());
  return s;
}
export function OnlinePvp({
  room,
  roomId,
  history,
  busy,
  onAction,
  onOpen,
  onCreate,
  onJoin,
  onRefresh,
  reduced,
  onReduced,
}: {
  room?: RoomView;
  roomId?: string;
  history: HistoryEntry[];
  busy: boolean;
  onAction: (input: unknown) => Promise<boolean>;
  onOpen: (id?: string) => void;
  onCreate: () => void;
  onJoin: (code: string) => void;
  onRefresh: () => Promise<void>;
  reduced: boolean;
  onReduced: (v: boolean) => void;
}) {
  const [code, setCode] = useState(""),
    [seconds, setSeconds] = useState(0),
    [copy, setCopy] = useState("");
  useEffect(() => {
    if (!room) return;
    const offset = room.serverNow - Date.now();
    const update = () =>
      setSeconds(
        Math.max(
          0,
          Math.ceil(((room.deadline ?? 0) - (Date.now() + offset)) / 1000),
        ),
      );
    update();
    const timer = setInterval(update, 500);
    return () => clearInterval(timer);
  }, [room?.deadline]);
  async function command(c: Command) {
    if (c.type === "RESUME") await onAction({ type: "PLAN", plan: c.plan });
  }
  if (roomId && !room)
    return (
      <section className="panel">
        <h1>Đang mở phòng đấu…</h1>
        <p>Kết nối lại sẽ tải trạng thái mới nhất từ máy chủ.</p>
        <button onClick={() => onOpen()}>Về sảnh PvP</button>
      </section>
    );
  return (
    <>
      <div className="section-heading">
        <div>
          <p className="eyebrow">HAI HLV · MỘT TRẬN ĐẤU</p>
          <h1>Giao hữu PvP</h1>
          <p className="muted">
            Không tiêu hao thể lực, không nhận tiền hoặc XP. Kết quả lưu cho cả
            hai CLB.
          </p>
        </div>
        {room && <button onClick={() => onOpen()}>Về sảnh PvP</button>}
      </div>
      {room ? (
        <>
          <div className="pvp-room-bar">
            <span>
              Phòng <b data-testid="room-code">{room.code}</b>
            </span>
            <button
              onClick={() =>
                void navigator.clipboard
                  .writeText(room.code)
                  .then(() => setCopy("Đã sao chép mã phòng"))
                  .catch(() => setCopy(`Mã phòng: ${room.code}`))
              }
            >
              Sao chép mã
            </button>
            <span className="muted">
              {room.session
                ? "CLB của bạn ở bên trái"
                : "Chia sẻ mã để mời một HLV"}
            </span>
            {copy && <small role="status">{copy}</small>}
          </div>
          {room.phase === "CANCELLED" ? (
            <section className="panel">
              <h2>Phòng đã đóng</h2>
              <p>Phòng có thể đã hết hạn chờ hoặc chủ phòng đã rời.</p>
              <button
                onClick={() => {
                  onOpen();
                  void onRefresh();
                }}
              >
                Trở lại sảnh
              </button>
            </section>
          ) : ["WAITING", "LOBBY"].includes(room.phase) ? (
            <section className="panel pvp-lobby" aria-label="Phòng chờ PvP">
              <div className="pvp-versus">
                {room.names.map((name, i) => (
                  <div key={i}>
                    <ClubBadge name={name ?? "?"} away={i === 1} />
                    <h2>{name ?? "Đang chờ đối thủ"}</h2>
                    <span className="pill">
                      {room.ready[i]
                        ? "Đã sẵn sàng"
                        : name
                          ? "Đang chuẩn bị"
                          : "Chưa tham gia"}
                    </span>
                    {i === room.side && <small>CLB của bạn</small>}
                  </div>
                ))}
              </div>
              <p>
                Đội hình đã đăng ký sẽ được chốt khi cả hai sẵn sàng. Mỗi HLV có
                60 giây điều chỉnh tại giờ nghỉ.
              </p>
              <div className="action-row">
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    void onAction({
                      type: "READY",
                      ready: !room.ready[room.side],
                    })
                  }
                >
                  {room.ready[room.side] ? "Hủy sẵn sàng" : "Sẵn sàng thi đấu"}
                </button>
                <button
                  disabled={busy}
                  onClick={() =>
                    void onAction({ type: "LEAVE" }).then((ok) => {
                      if (ok) onOpen();
                    })
                  }
                >
                  Rời phòng
                </button>
              </div>
            </section>
          ) : room.session ? (
            <>
              <p className="notice">
                {room.phase === "HALFTIME"
                  ? `Giờ nghỉ · Còn ${seconds} giây. ${room.submitted[room.side] ? "Đã khóa kế hoạch của bạn." : "Xác nhận kế hoạch trước khi hết giờ."}`
                  : room.phase === "COMPLETED"
                    ? "Kết quả đã được máy chủ lưu cho cả hai HLV."
                    : "Máy chủ đang điều khiển trận. Bạn có thể kết nối lại nếu mất mạng."}
              </p>
              <MatchView
                key={room.id}
                session={ownView(room.session, room.side)}
                send={command}
                busy={busy}
                readonly={
                  room.submitted[room.side] && room.phase === "HALFTIME"
                }
                reduced={reduced}
                onReduced={onReduced}
                onLeave={() => {
                  onOpen();
                  void onRefresh();
                }}
                external={{
                  pvp: true,
                  submitted: room.submitted[room.side],
                  plan: room.ownPlan,
                }}
              />
              {room.phase === "COMPLETED" && (
                <button
                  onClick={() => {
                    const url = URL.createObjectURL(
                      new Blob(
                        [
                          JSON.stringify(
                            {
                              format: "goal-pvp-replay",
                              version: 1,
                              roomId: room.id,
                              session: room.session,
                            },
                            null,
                            2,
                          ),
                        ],
                        { type: "application/json" },
                      ),
                    );
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `pvp-${room.code}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  Tải replay JSON
                </button>
              )}
            </>
          ) : null}
        </>
      ) : (
        <>
          <div className="split">
            <section className="panel">
              <h2>Mời bạn bè vào sân</h2>
              <p>
                Tạo phòng rồi gửi mã mời. Mỗi CLB tham gia một phòng tại một
                thời điểm.
              </p>
              <button className="primary" disabled={busy} onClick={onCreate}>
                Tạo phòng giao hữu
              </button>
            </section>
            <form
              className="panel"
              onSubmit={(e) => {
                e.preventDefault();
                onJoin(code);
              }}
            >
              <h2>Tham gia bằng mã</h2>
              <label>
                Mã phòng
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  required
                  minLength={10}
                  maxLength={10}
                  autoComplete="off"
                />
              </label>
              <button className="primary" disabled={busy}>
                Vào phòng
              </button>
            </form>
          </div>
          <section className="panel">
            <h2>Lịch sử PvP & replay</h2>
            {history.length ? (
              <div className="pvp-history">
                {history.map((h) => (
                  <button key={h.roomId} onClick={() => onOpen(h.roomId)}>
                    <span>
                      Gặp {h.opponent}
                      <small>
                        {new Date(h.finishedAt).toLocaleString("vi-VN")}
                      </small>
                    </span>
                    <strong>
                      {h.score[h.side]} : {h.score[1 - h.side]}
                    </strong>
                    <span>Xem lại →</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="muted">
                Chưa có trận PvP. Một lời mời có thể bắt đầu cuộc đối đầu đầu
                tiên.
              </p>
            )}
          </section>
        </>
      )}
    </>
  );
}

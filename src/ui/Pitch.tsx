import { useEffect, useRef } from "react";
import { positionFactor } from "../domain/team";
import { effectiveOverall } from "../domain/overall";
import { CONFIG, FORMATIONS } from "../content/config";
import { TEMPLATE_BY_ID } from "../content/players";
import type { MatchSession, Position, Team } from "../domain/types";
export function coordinates(positions: Position[]): [number, number][] {
  const three = positions.filter((p) => p === "CB").length === 3;
  const lines: Record<string, number> = {
    GK: 0.09,
    LB: three ? 0.4 : 0.28,
    CB: three ? 0.22 : 0.25,
    RB: three ? 0.4 : 0.28,
    CDM: 0.4,
    LM: three ? 0.61 : 0.54,
    CM: three ? 0.58 : 0.54,
    RM: three ? 0.61 : 0.54,
    LW: 0.76,
    ST: 0.86,
    RW: 0.76,
  };
  return positions.map((p, i) => {
    const peers = positions
        .map((q, j) => (q === p ? j : -1))
        .filter((j) => j >= 0),
      rank = peers.indexOf(i);
    const y =
      p === "LB" || p === "LM" || p === "LW"
        ? 0.13
        : p === "RB" || p === "RM" || p === "RW"
          ? 0.87
          : peers.length === 2
            ? rank === 0
              ? 0.37
              : 0.63
            : (rank + 1) / (peers.length + 1);
    return [lines[p], y];
  });
}
export function FormationPitch({
  team,
  selected,
  onSlot,
  onDropPlayer,
  disabled = false,
}: {
  team: Team;
  selected?: string;
  onSlot: (slot: number) => void;
  onDropPlayer?: (id: string, slot: number) => void;
  disabled?: boolean;
}) {
  const pos = FORMATIONS[team.formation],
    coords = coordinates(pos);
  return (
    <div className="formation-pitch" aria-label="Sân đội hình">
      <div className="center-line" />
      <div className="center-circle" />
      <div className="penalty left" />
      <div className="penalty right" />
      {coords.map(([x, y], i) => {
        const p = team.roster.find((p) => p.playerId === team.lineup[i])!,
          template = TEMPLATE_BY_ID[p.templateId];
        const wrong = !template.positions.includes(pos[i]),
          candidate = team.roster.find((p) => p.playerId === selected),
          fit = candidate ? positionFactor(candidate, pos[i]) : undefined;
        return (
          <button
            key={i}
            disabled={disabled}
            className={`player-dot ${wrong ? "wrong" : ""} ${selected === p.playerId ? "selected" : ""} ${fit === 1 ? "fit-natural" : fit === CONFIG.position.secondary ? "fit-secondary" : fit !== undefined ? "fit-other" : ""}`}
            style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
            onClick={() => onSlot(i)}
            onDragOver={(e) => {
              if (onDropPlayer && !disabled) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (!disabled) {
                const id = e.dataTransfer.getData(
                  "application/x-cau-truong-player",
                );
                if (id) onDropPlayer?.(id, i);
              }
            }}
            title={
              candidate
                ? `${candidate.playerId === p.playerId ? "Đang xếp" : TEMPLATE_BY_ID[candidate.templateId].name} tại ${pos[i]}: ${fit === 1 ? "tự nhiên" : fit === CONFIG.position.secondary ? "vị trí phụ" : "lệch vị trí"}`
                : template.name
            }
            aria-label={`Gán vị trí ${i + 1} ${pos[i]}: ${template.name}`}
          >
            <span>{pos[i]}</span>
            <b>{template.name.split(" ").slice(-2).join(" ")}</b>
            <small>
              OVR {effectiveOverall(p, pos[i])} · {Math.round(p.stamina)}%{" "}
              {wrong ? "⚠ Sai vị trí" : ""}
            </small>
          </button>
        );
      })}
    </div>
  );
}
export function MatchPitch({
  session,
  reduced,
}: {
  session: MatchSession;
  reduced: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current,
      ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    let animation = 0;
    const started = performance.now();
    const css = getComputedStyle(el),
      palette = {
        dark: css.getPropertyValue("--pitch-dark").trim(),
        light: css.getPropertyValue("--pitch-light").trim(),
        lines: css.getPropertyValue("--pitch-lines").trim(),
        home: css.getPropertyValue("--home-shirt").trim(),
        away: css.getPropertyValue("--away-shirt").trim(),
      };
    const last = session.events
      .filter((e) =>
        [
          "CHANCE_STARTED",
          "BUILDUP_LOST",
          "SHOT_OFF_TARGET",
          "SAVE",
          "GOAL",
        ].includes(e.type),
      )
      .at(-1);
    const actorPoints = new Map<string, [number, number]>();
    session.teams.forEach((t, side) =>
      coordinates(FORMATIONS[t.formation]).forEach(([x, y], i) =>
        actorPoints.set(t.lineup[i], [
          32 + (side ? 1 - x : x) * (el.width - 64),
          32 + y * (el.height - 64),
        ]),
      ),
    );
    function draw(time: number) {
      if (!ctx || !el) return;
      const w = el.width,
        h = el.height,
        pad = 32;
      ctx.fillStyle = "#0c2426";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#345044";
      for (let x = 15; x < w; x += 18) {
        ctx.fillRect(x, 9, 8, 3);
        ctx.fillRect(x, h - 12, 8, 3);
      }
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = i % 2 ? palette.light : palette.dark;
        ctx.fillRect(
          pad + (i * (w - 2 * pad)) / 10,
          pad,
          (w - 2 * pad) / 10,
          h - 2 * pad,
        );
      }
      ctx.strokeStyle = palette.lines;
      ctx.lineWidth = 2;
      ctx.strokeRect(pad, pad, w - 2 * pad, h - 2 * pad);
      ctx.beginPath();
      ctx.moveTo(w / 2, pad);
      ctx.lineTo(w / 2, h - pad);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 57, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(pad, h / 2 - 100, 110, 200);
      ctx.strokeRect(w - pad - 110, h / 2 - 100, 110, 200);
      ctx.strokeRect(pad - 14, h / 2 - 35, 14, 70);
      ctx.strokeRect(w - pad, h / 2 - 35, 14, 70);
      session.teams.forEach((t, side) => {
        coordinates(FORMATIONS[t.formation]).forEach(([x, y], i) => {
          const px = pad + (side ? 1 - x : x) * (w - 2 * pad),
            py = pad + y * (h - 2 * pad),
            id = t.lineup[i],
            active = last?.actorIds.includes(id);
          ctx.fillStyle = "#0004";
          ctx.beginPath();
          ctx.ellipse(px, py + 12, 11, 4, 0, 0, Math.PI * 2);
          ctx.fill();
          if (active) {
            ctx.strokeStyle = side ? palette.away : palette.home;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(px, py, 17, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.fillStyle = side ? palette.away : palette.home;
          ctx.beginPath();
          ctx.moveTo(px - 5, py - 10);
          ctx.lineTo(px - 15, py - 5);
          ctx.lineTo(px - 11, py + 2);
          ctx.lineTo(px - 7, py);
          ctx.lineTo(px - 7, py + 11);
          ctx.lineTo(px + 7, py + 11);
          ctx.lineTo(px + 7, py);
          ctx.lineTo(px + 11, py + 2);
          ctx.lineTo(px + 15, py - 5);
          ctx.lineTo(px + 5, py - 10);
          ctx.lineTo(px, py - 7);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#17372c";
          ctx.font = "bold 11px system-ui";
          ctx.textAlign = "center";
          ctx.fillText(String(i + 1), px, py + 5);
          if (active) {
            const p = t.roster.find((p) => p.playerId === id)!;
            ctx.font = "11px system-ui";
            ctx.fillStyle = "#f3f6ec";
            ctx.fillText(
              TEMPLATE_BY_ID[p.templateId].name.split(" ").slice(-2).join(" "),
              px,
              py + 28,
            );
          }
        });
      });
      const side = last?.teamId === session.teams[1].clubId ? 1 : 0,
        progress = reduced ? 1 : Math.min(1, (time - started) / 550);
      const shooter = actorPoints.get(last?.actorIds[0] ?? "") ?? [
          w / 2,
          h / 2,
        ],
        passer = actorPoints.get(last?.actorIds[1] ?? "") ?? [w / 2, h / 2];
      const start =
        last?.type === "CHANCE_STARTED" || last?.type === "BUILDUP_LOST"
          ? passer
          : shooter;
      const end =
        last?.type === "GOAL"
          ? [side ? pad : w - pad, h / 2]
          : last?.type === "SAVE"
            ? (actorPoints.get(last.actorIds[3]) ?? [w / 2, h / 2])
            : last?.type === "SHOT_OFF_TARGET"
              ? [side ? pad : w - pad, h * 0.25]
              : last?.type === "BUILDUP_LOST"
                ? (actorPoints.get(last.actorIds[2]) ?? shooter)
                : shooter;
      const bx = start[0] + (end[0] - start[0]) * progress,
        by =
          start[1] +
          (end[1] - start[1]) * progress -
          (last?.shotType === "header" ? Math.sin(progress * Math.PI) * 35 : 0);
      ctx.fillStyle = "#fff";
      ctx.shadowColor = "#000";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (progress < 1) animation = requestAnimationFrame(draw);
    }
    draw(started);
    return () => cancelAnimationFrame(animation);
  }, [session, reduced]);
  return (
    <canvas
      ref={canvas}
      width={940}
      height={470}
      aria-label={`Sân 2D phút ${session.tick}, tỷ số ${session.score.join("–")}`}
      role="img"
    />
  );
}

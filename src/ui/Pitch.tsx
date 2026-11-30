import { PlayerAvatar } from "./PlayerAvatar";
import { drawCharacter } from "./drawCharacter";
import { ART } from "./appearance";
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
            <PlayerAvatar
              identity={p.templateId}
              number={String(i + 1)}
              kit={template.group === "GK" ? "keeper" : "home"}
              expression={selected === p.playerId ? "happy" : "neutral"}
            />
            <span>{pos[i]}</span>
            <b>{template.name.split(" ").slice(-2).join(" ")}</b>
            <small>
              OVR {effectiveOverall(p, pos[i])} · {Math.round(p.stamina)}%{" "}
              {wrong ? "· Lệch" : ""}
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
    let frame = 0;
    const started = performance.now(),
      w = el.width,
      h = el.height,
      pad = 48;
    const events = session.events.filter((e) =>
      [
        "CHANCE_STARTED",
        "BUILDUP_LOST",
        "SHOT_OFF_TARGET",
        "SAVE",
        "GOAL",
      ].includes(e.type),
    );
    const last = events.at(-1),
      current = last?.tick === session.tick,
      chance = [...events].reverse().find((e) => e.type === "CHANCE_STARTED");
    const animate = !reduced && current && session.state === "STARTED";
    const points = new Map<string, [number, number]>();
    session.teams.forEach((team, side) =>
      coordinates(FORMATIONS[team.formation]).forEach(([x, y], i) =>
        points.set(team.lineup[i], [
          pad + (side ? 1 - x : x) * (w - 2 * pad),
          pad + y * (h - 2 * pad),
        ]),
      ),
    );
    const point = (id?: string): [number, number] =>
      points.get(id ?? "") ?? [w / 2, h / 2];
    function draw(now: number) {
      if (!ctx) return;
      const progress = animate ? Math.min(1, (now - started) / 650) : 1,
        side = last?.teamId === session.teams[1].clubId ? 1 : 0;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#e4d1a1";
      ctx.fillRect(0, 0, w, h);
      for (let row = 0; row < 2; row++)
        for (let x = 28; x < w - 15; x += 17) {
          ctx.fillStyle = [ART.kit, ART.cream, ART.away, "#e7b85c"][
            ((x - 28) / 17 + row) % 4
          ];
          ctx.beginPath();
          ctx.arc(x, row ? h - 13 : 13, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = i % 2 ? ART.grass : ART.grassLight;
        ctx.fillRect(
          pad + (i * (w - 2 * pad)) / 10,
          pad,
          (w - 2 * pad) / 10,
          h - 2 * pad,
        );
      }
      ctx.strokeStyle = ART.cream;
      ctx.lineWidth = 3;
      ctx.strokeRect(pad, pad, w - 2 * pad, h - 2 * pad);
      ctx.beginPath();
      ctx.moveTo(w / 2, pad);
      ctx.lineTo(w / 2, h - pad);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = ART.cream;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeRect(pad, h / 2 - 85, 100, 170);
      ctx.strokeRect(w - pad - 100, h / 2 - 85, 100, 170);
      for (const gx of [pad - 20, w - pad]) {
        ctx.fillStyle = "#fff9e8aa";
        ctx.fillRect(gx, h / 2 - 36, 20, 72);
        ctx.strokeStyle = ART.ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(gx, h / 2 - 36, 20, 72);
        ctx.lineWidth = 1;
        for (let gy = h / 2 - 28; gy < h / 2 + 36; gy += 9) {
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx + 20, gy);
          ctx.stroke();
        }
      }
      const shooter = point(last?.actorIds[0]),
        passer = point(last?.actorIds[1]);
      session.teams.forEach((team, index) =>
        team.lineup.forEach((id, i) => {
          const p = team.roster.find((p) => p.playerId === id)!,
            base = point(id),
            active = current && last?.actorIds.includes(id),
            moving = active && animate && progress < 1,
            offset = moving ? Math.sin(progress * Math.PI) * 10 : 0;
          const px = base[0] + (index ? -offset : offset),
            py = base[1];
          let pose: "run" | "idle" | "celebrate" | "save" = moving
            ? "run"
            : "idle";
          if (
            current &&
            last?.type === "GOAL" &&
            id === last.actorIds[0] &&
            progress > 0.75
          )
            pose = "celebrate";
          if (
            current &&
            last?.type === "SAVE" &&
            id === last.actorIds[3] &&
            progress > 0.65
          )
            pose = "save";
          if (active) {
            ctx.strokeStyle = index ? ART.away : ART.kit;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(px, py + 21, 17, 6, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          drawCharacter(
            ctx,
            p.templateId,
            px,
            py,
            TEMPLATE_BY_ID[p.templateId].group === "GK"
              ? ART.keeper
              : index
                ? ART.away
                : ART.kit,
            i + 1,
            progress,
            pose,
          );
          if (active) {
            ctx.font = "bold 10px system-ui";
            ctx.textAlign = "center";
            const name = TEMPLATE_BY_ID[p.templateId].name
                .split(" ")
                .slice(-2)
                .join(" "),
              width = ctx.measureText(name).width;
            ctx.fillStyle = ART.cream;
            ctx.fillRect(px - width / 2 - 4, py + 29, width + 8, 15);
            ctx.fillStyle = ART.ink;
            ctx.fillText(name, px, py + 40);
          }
        }),
      );
      let start: [number, number] = [w / 2, h / 2],
        end: [number, number] = start,
        t = progress;
      if (current && last) {
        if (progress < 0.4 && chance && chance.tick === last.tick) {
          start = passer;
          end = shooter;
          t = progress / 0.4;
        } else {
          start = shooter;
          t = Math.max(0, (progress - 0.4) / 0.6);
          end =
            last.type === "GOAL"
              ? [side ? pad - 10 : w - pad + 10, h / 2]
              : last.type === "SAVE"
                ? point(last.actorIds[3])
                : last.type === "SHOT_OFF_TARGET"
                  ? [side ? pad : w - pad, h / 2 - 57]
                  : last.type === "BUILDUP_LOST"
                    ? point(last.actorIds[2])
                    : shooter;
        }
      }
      const bx = start[0] + (end[0] - start[0]) * t,
        by =
          start[1] +
          (end[1] - start[1]) * t -
          (last?.shotType === "header" && current
            ? Math.sin(t * Math.PI) * 30
            : 0);
      ctx.fillStyle = "#243e3540";
      ctx.beginPath();
      ctx.ellipse(bx, by + 10, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ART.cream;
      ctx.strokeStyle = ART.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ART.ink;
      ctx.fillRect(bx - 2, by - 2, 4, 4);
      if (progress < 1) frame = requestAnimationFrame(draw);
    }
    draw(started);
    return () => cancelAnimationFrame(frame);
  }, [session, reduced]);
  return (
    <canvas
      ref={canvas}
      width={940}
      height={500}
      aria-label={`Sân 2D phút ${session.tick}, tỷ số ${session.score.join("–")}`}
      role="img"
    />
  );
}

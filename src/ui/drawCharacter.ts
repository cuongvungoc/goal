import { appearance, ART } from "./appearance";
/** Canvas counterpart of PlayerAvatar, used only to replay already committed events. */
export function drawCharacter(
  ctx: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number,
  kit: string,
  number: number,
  phase: number,
  pose: "run" | "idle" | "celebrate" | "save",
) {
  const a = appearance(id),
    step = pose === "run" ? Math.sin(phase * Math.PI * 6) * 4 : 0;
  ctx.save();
  ctx.translate(x, y);
  if (pose === "save") ctx.rotate(-0.7);
  ctx.lineWidth = 1.8;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = ART.ink;
  const line = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    width: number,
  ) => {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  ctx.fillStyle = "#243e3533";
  ctx.beginPath();
  ctx.ellipse(0, 21, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  line(-4, 10, -5 - step, 19, ART.cream, 4);
  line(4, 10, 5 + step, 19, ART.cream, 4);
  line(-7 - step, 20, -2 - step, 20, ART.ink, 4);
  line(4 + step, 20, 9 + step, 20, ART.ink, 4);
  const arms = pose === "celebrate" ? -10 : 7;
  line(-7, -2, -13, arms - step / 2, a.skin, 4);
  line(7, -2, 13, arms + step / 2, a.skin, 4);
  ctx.strokeStyle = ART.ink;
  ctx.lineWidth = 1.7;
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.moveTo(-6, -5);
  ctx.lineTo(6, -5);
  ctx.lineTo(9, 1);
  ctx.lineTo(6, 4);
  ctx.lineTo(6, 13);
  ctx.lineTo(-6, 13);
  ctx.lineTo(-6, 4);
  ctx.lineTo(-9, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ART.ink;
  ctx.fillRect(-6, 10, 12, 5);
  ctx.fillStyle = a.skin;
  ctx.beginPath();
  ctx.ellipse(0, -11, 10, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = a.hair;
  ctx.beginPath();
  ctx.arc(0, -14, 10, Math.PI, Math.PI * 2);
  ctx.lineTo(9, -10);
  ctx.lineTo(5, -17 + (a.style % 3) * 2);
  ctx.lineTo(-8, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (a.style === 1 || a.style === 3) {
    ctx.beginPath();
    ctx.moveTo(-7, -20);
    ctx.lineTo(-2, -26);
    ctx.lineTo(2, -21);
    ctx.lineTo(7, -24);
    ctx.lineTo(9, -17);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = ART.ink;
  ctx.beginPath();
  ctx.arc(-3, -10, 1, 0, Math.PI * 2);
  ctx.arc(4, -10, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-2, -5);
  ctx.quadraticCurveTo(1, pose === "celebrate" ? 0 : -3, 4, -5);
  ctx.stroke();
  ctx.fillStyle = kit === ART.keeper ? ART.ink : ART.cream;
  ctx.font = "bold 8px system-ui";
  ctx.textAlign = "center";
  ctx.fillText(String(number), 0, 7);
  ctx.restore();
}

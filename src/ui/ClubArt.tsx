import { ART, appearance } from "./appearance";
/** Project-authored vector scenery; never connected to simulation state. */
export function CampusArt({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`campus-art ${className}`}
      viewBox="0 0 760 400"
      aria-hidden="true"
    >
      <path d="M0 0h760v400H0Z" fill={ART.sky} />
      <circle cx="639" cy="63" r="30" fill="#f6d56e" />
      <g fill="#fffef5">
        <path d="M68 75q-10-25 14-28 15-24 31-4 28-2 26 24H68Z" />
        <path d="M435 53q-8-25 15-25 20-24 34 2 22 0 23 23Z" />
      </g>
      <path d="M0 165q120-69 240-20t260-16 260 12v259H0Z" fill="#b9d6a1" />
      <path d="M0 206q180-54 360 5t400-20v209H0Z" fill="#92bf80" />
      <g stroke={ART.ink} strokeWidth="3" strokeLinejoin="round">
        <path d="m45 174 107-51 123 43-107 54Z" fill="#daac66" />
        <path d="m45 174 123 46v60L45 234Z" fill="#fff5d9" />
        <path d="m168 220 107-54v61l-107 53Z" fill="#e3d2a9" />
        <path d="m34 167 120-59 132 46-11 15-123-42-107 52Z" fill="#d67e53" />
        <path
          d="m81 194 33 12v30l-33-12Zm64 24 14 5v41l-14-5Z"
          fill="#7aaca1"
        />
        <path d="m280 205 265-80 167 100-269 104Z" fill="#e2c47f" />
        <path d="m299 207 244-68 147 86-247 88Z" fill={ART.grass} />
        <path
          d="m327 211 214-59 125 72-221 76ZM439 180l118 80"
          fill="none"
          stroke="#fffde9"
          strokeWidth="2"
        />
        <ellipse
          cx="498"
          cy="222"
          rx="27"
          ry="17"
          fill="none"
          stroke="#fffde9"
          strokeWidth="2"
        />
        <path
          d="m325 222 38-11 28 18-39 14Zm283-43-38 11 28 18 40-14Z"
          fill="none"
          stroke="#fffde9"
          strokeWidth="2"
        />
        <path d="m290 170 221-62 23 12-226 66Z" fill="#f6df9e" />
        <path d="m308 186 226-66v20l-226 66Z" fill="#cb9964" />
        <path d="m585 298 104-38 48 31-105 40Z" fill="#f2cf79" />
        <path d="m594 298 94-32v15l-94 32Z" fill="#dd9a4b" />
        <path d="M603 313v14m105-42v14" fill="none" />
        {[36, 690, 729].map((x, i) => (
          <g key={x} transform={`translate(${x} ${290 - i * 14})`}>
            <path d="M0 0v-64" strokeWidth="7" />
            <path
              d="M-21-54q-15-32 4-36-5-28 20-30 25 9 17 30 24 14 8 36Z"
              fill="#528f60"
            />
          </g>
        ))}
      </g>
      <path d="m68 322 193-35 88 113H170Z" fill="#e8d7af" />
      <g fill={ART.cream} stroke={ART.ink} strokeWidth="2">
        <circle cx="511" cy="330" r="17" />
        <path d="m507 318 12 4-1 12-12 3-7-9Z" fill={ART.ink} />
      </g>
    </svg>
  );
}
export function TrainingArt() {
  return (
    <svg className="training-art" viewBox="0 0 440 150" aria-hidden="true">
      <path d="M0 125q170-80 440-12v37H0Z" fill="#b3d99b" />
      <g fill="#f1a965" stroke={ART.ink} strokeWidth="2">
        {[40, 110, 180].map((x, i) => (
          <path key={x} d={`m${x} ${118 - i * 8} 11-28 11 28Z`} />
        ))}
      </g>
      <g fill="none" stroke={ART.ink} strokeWidth="3">
        <path d="M272 126V27h133v99m-125-91h117v90" />
        <path
          d="M280 49h116m-116 20h116m-116 20h116m-116 20h116m-90-73v90m24-90v90m24-90v90m24-90v90"
          opacity=".22"
        />
      </g>
      <circle
        cx="234"
        cy="119"
        r="13"
        fill={ART.cream}
        stroke={ART.ink}
        strokeWidth="2"
      />
      <path d="m231 109 9 6-3 9h-9l-3-9Z" fill={ART.ink} />
    </svg>
  );
}
export function LockerArt() {
  return (
    <svg className="locker-art" viewBox="0 0 550 140" aria-hidden="true">
      <g stroke={ART.ink} strokeWidth="2.5">
        {[30, 135, 240, 345, 450].map((x, i) => (
          <g key={x}>
            <rect x={x} y="8" width="80" height="112" rx="7" fill="#e4d4ac" />
            <path d={`M${x + 12} 20h56m-56 6h56m-56 6h56`} opacity=".3" />
            <path
              d={`m${x + 24} 45-12 8 6 17 9-4v30h27V66l9 4 6-17-14-8q-15 13-31 0Z`}
              fill={i % 2 ? ART.away : ART.kit}
            />
          </g>
        ))}
        <path d="M18 121h524v9H18Zm17 9v10m489-10v10" fill="#cb965f" />
      </g>
    </svg>
  );
}
export function ClubBadge({
  name,
  className = "",
  away = false,
}: {
  name: string;
  className?: string;
  away?: boolean;
}) {
  const a = appearance(name);
  return (
    <svg
      className={`club-badge ${className}`}
      viewBox="0 0 80 94"
      aria-hidden="true"
    >
      <path
        d="M5 5h70v48Q72 73 40 89 8 73 5 53Z"
        fill={away ? ART.away : ART.kit}
        stroke={ART.ink}
        strokeWidth="3"
      />
      <path
        d="M12 12h56v40Q66 67 40 81 14 67 12 52Z"
        fill="none"
        stroke={ART.cream}
        strokeWidth="2"
      />
      <path
        d={a.style % 2 ? "M17 22h46L17 68h46" : "M28 14h12v60H28m20-60h8v54h-8"}
        fill={ART.cream}
        opacity=".12"
      />
      <text
        x="40"
        y="56"
        textAnchor="middle"
        fill={ART.cream}
        fontFamily="system-ui"
        fontSize="32"
        fontWeight="900"
      >
        {name.trim()[0]?.toUpperCase() ?? "C"}
      </text>
      <path d="m35 66 5-4 5 4-2 6h-6Z" fill="#f1cc73" />
    </svg>
  );
}

import type { ReactNode } from "react";
export type IconName =
  | "club"
  | "team"
  | "market"
  | "match"
  | "save"
  | "arrow"
  | "cup"
  | "training"
  | "check"
  | "warning"
  | "settings"
  | "play"
  | "moon"
  | "close";
const paths: Record<IconName, ReactNode> = {
  club: (
    <>
      <path d="M4 21V8l8-5 8 5v13M2 21h20M9 21v-6h6v6M8 9h1m6 0h1M8 12h1m6 0h1" />
    </>
  ),
  team: (
    <>
      <circle cx="9" cy="7" r="3" />
      <path d="M3 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m3 11v-3a6 6 0 0 0-2-4" />
    </>
  ),
  market: (
    <>
      <path d="M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4" />
    </>
  ),
  match: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M12 5v14M2 9h4v6H2m20-6h-4v6h4" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  save: (
    <>
      <path d="m4 3 13 0 3 3v15H4zM8 3v6h8V3M8 21v-7h8v7" />
    </>
  ),
  arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
  cup: (
    <>
      <path d="M7 3h10v5a5 5 0 0 1-10 0V3ZM7 5H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5M12 13v6m-5 2h10m-8-2h6" />
    </>
  ),
  training: (
    <>
      <path d="M3 17h4V7H3zm14 0h4V7h-4zM7 12h10M1 10v4m22-4v4" />
    </>
  ),
  check: <path d="m5 12 4 4L19 6" />,
  warning: (
    <>
      <path d="m12 3 10 18H2L12 3Z" />
      <path d="M12 9v5m0 3v.1" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h16M4 17h16" />
      <circle cx="9" cy="7" r="3" />
      <circle cx="15" cy="17" r="3" />
    </>
  ),
  play: <path d="m8 4 12 8-12 8V4Z" />,
  moon: <path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
};
export function Icon({
  name,
  className = "",
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      className={`icon ${className}`}
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
export function Shirt({
  number = "",
  className = "",
}: {
  number?: string;
  className?: string;
}) {
  return (
    <svg
      className={`shirt ${className}`}
      viewBox="0 0 80 86"
      aria-hidden="true"
    >
      <path
        d="m25 8-19 9 7 21 12-5v44h30V33l12 5 7-21-19-9c-4 12-26 12-30 0Z"
        fill="currentColor"
      />
      <path
        d="M25 8c4 12 26 12 30 0M31 23v54m18-54v54"
        fill="none"
        stroke="var(--shirt-stripe)"
        strokeWidth="5"
      />
      <text
        x="40"
        y="54"
        textAnchor="middle"
        fill="var(--shirt-ink)"
        fontSize="24"
        fontWeight="900"
      >
        {number}
      </text>
    </svg>
  );
}
export function StadiumArt() {
  return (
    <svg
      className="stadium-art"
      viewBox="0 0 620 340"
      fill="none"
      aria-hidden="true"
    >
      <path d="m38 178 98-95h363l87 95-52 131H91Z" fill="#1a3435" />
      <path d="m97 179 68-58h309l64 58-34 98H128Z" fill="#356355" />
      <path d="m135 180 50-37h265l48 37-26 71H158Z" fill="#245748" />
      <path
        d="M137 183h360M316 145v103m-145-75h51l-2 55h-53m307-55h-51l2 55h53"
        stroke="#b5dfbc"
        strokeOpacity=".45"
      />
      <ellipse
        cx="316"
        cy="197"
        rx="39"
        ry="28"
        stroke="#b5dfbc"
        strokeOpacity=".45"
      />
      <path
        d="M91 178 53 39m477 139L569 39M181 122l-4-91m296 91 6-91"
        stroke="#5c7e74"
        strokeWidth="4"
      />
      <path
        d="M31 39h47m468 0h47M158 31h40m262 0h40"
        stroke="#e0f8c2"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="m53 44 105 179H-8Zm517 0L468 223h165Z"
        fill="#c4e994"
        fillOpacity=".04"
      />
      <path
        d="m177 35 102 184H78Zm302 0L380 219h202Z"
        fill="#c4e994"
        fillOpacity=".035"
      />
    </svg>
  );
}

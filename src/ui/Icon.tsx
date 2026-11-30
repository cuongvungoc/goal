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
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
export { CampusArt as StadiumArt } from "./ClubArt";

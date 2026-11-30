import type { IconName } from "./Icon";
export const NAV = [
  ["home", "Tổng quan CLB"],
  ["squad", "Đội hình"],
  ["market", "Tuyển dụng"],
  ["training", "Huấn luyện"],
  ["campaign", "Chiến dịch"],
  ["league", "Giải quốc nội"],
  ["match", "Trận đấu"],
  ["saves", "Quản lý bản lưu"],
] as const;
export type Page = (typeof NAV)[number][0];
export const GROUPS: {
  id: string;
  label: string;
  icon: IconName;
  pages: Page[];
}[] = [
  { id: "club", label: "CLB", icon: "club", pages: ["home"] },
  { id: "team", label: "Đội bóng", icon: "team", pages: ["squad", "training"] },
  { id: "market", label: "Tuyển dụng", icon: "market", pages: ["market"] },
  {
    id: "play",
    label: "Thi đấu",
    icon: "match",
    pages: ["campaign", "league", "match"],
  },
];
export function pageFromHash(): Page {
  const value = location.hash.slice(1);
  return NAV.find(([id]) => id === value)?.[0] ?? "home";
}

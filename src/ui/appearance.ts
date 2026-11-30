/** Visual identity only: stable across roster instances, reloads and save versions. */
export const ART = {
  skin: ["#f2c49a", "#d99b72", "#b97850", "#8e573b", "#613f32", "#e4ad83"],
  hair: [
    "#282b2b",
    "#50382c",
    "#875331",
    "#c88943",
    "#e0bd6e",
    "#513d39",
    "#352e35",
  ],
  ink: "#243e35",
  kit: "#247853",
  away: "#3268b2",
  keeper: "#f0bf4f",
  sky: "#d9eef2",
  grass: "#78b967",
  grassLight: "#89c775",
  cream: "#fff9e8",
} as const;
export interface Appearance {
  skin: string;
  hair: string;
  style: number;
  detail: number;
  key: string;
}
export function appearance(id: string): Appearance {
  let hash = 2166136261;
  for (const char of id)
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  const skin = hash % ART.skin.length,
    hair = (hash >>> 5) % ART.hair.length,
    style = (hash >>> 11) % 6,
    detail = (hash >>> 17) % 4;
  return {
    skin: ART.skin[skin],
    hair: ART.hair[hair],
    style,
    detail,
    key: `${skin}-${hair}-${style}-${detail}`,
  };
}

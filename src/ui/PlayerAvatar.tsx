import { appearance, ART } from "./appearance";
export type Expression = "neutral" | "happy" | "sad" | "focused";
export function PlayerAvatar({
  identity,
  number = "",
  kit = "home",
  expression = "neutral",
  className = "",
  portrait = false,
}: {
  identity: string;
  number?: string;
  kit?: "home" | "away" | "keeper";
  expression?: Expression;
  className?: string;
  portrait?: boolean;
}) {
  const a = appearance(identity),
    shirt = kit === "away" ? ART.away : kit === "keeper" ? ART.keeper : ART.kit;
  const hair = [
    "M35 43Q28 10 62 15Q91 14 87 46L79 31Q62 37 43 29Z",
    "M34 44Q28 17 47 18L50 8L63 18L78 10L82 23Q92 24 86 45L76 30L43 35Z",
    "M34 43Q31 17 59 17Q88 16 87 43L80 33Q60 23 39 34Z",
    "M34 48Q25 33 36 28Q28 14 44 15Q49 4 61 14Q77 6 81 20Q96 22 86 47L79 31L41 32Z",
    "M36 42Q32 10 62 14Q95 15 86 47L77 29Q54 44 36 36Z",
    "M34 45Q30 17 60 17Q89 17 87 45L81 26Q60 20 39 27Z",
  ][a.style];
  return (
    <svg
      className={`player-character ${portrait ? "portrait" : ""} ${className}`}
      viewBox={portrait ? "0 0 120 120" : "0 0 120 154"}
      aria-hidden="true"
      data-avatar={a.key}
      data-identity={identity}
      data-expression={expression}
    >
      {!portrait && (
        <ellipse cx="61" cy="146" rx="34" ry="6" fill={ART.ink} opacity=".13" />
      )}
      <g
        stroke={ART.ink}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {!portrait && (
          <>
            <path d="M45 112v25h13l3-25m4 0v25h13l-2-25" fill={a.skin} />
            <path d="M43 126h16v14H43zm20 0h17v14H63" fill={ART.cream} />
            <path d="M44 137h16v8H38q-2-7 6-8m20 0h16l7 8H64Z" fill={ART.ink} />
          </>
        )}
        <path d="m37 79-10 21 10 5 10-18m34-8 12 21-10 5-10-18" fill={a.skin} />
        <path
          d="m44 74-10 4-7 13 14 7 3-9v25h33V89l5 9 14-7-8-13-11-4Z"
          fill={shirt}
        />
        <path d="M43 109h35v10H43Z" fill={ART.ink} />
        <path d="M53 73q7 10 15 0" fill={a.skin} />
        <ellipse cx="34" cy="47" rx="6" ry="8" fill={a.skin} />
        <ellipse cx="87" cy="47" rx="6" ry="8" fill={a.skin} />
        <path
          d="M35 36q0-21 26-21t26 21v19q-3 20-26 21Q38 74 35 55Z"
          fill={a.skin}
        />
        <path d={hair} fill={a.hair} />
        <path
          d={
            expression === "focused"
              ? "M43 43l9 3m19-3-8 3"
              : "M43 43q4-3 9 0m12 0q4-3 9 0"
          }
          fill="none"
        />
        {expression === "happy" ? (
          <path d="m44 51 7-3m14 0 7 3" fill="none" />
        ) : (
          <>
            <ellipse
              cx="48"
              cy="51"
              rx="2.3"
              ry="3"
              fill={ART.ink}
              stroke="none"
            />
            <ellipse
              cx="69"
              cy="51"
              rx="2.3"
              ry="3"
              fill={ART.ink}
              stroke="none"
            />
          </>
        )}
        <path d="m59 51-2 7h4" fill="none" opacity=".45" />
        <path
          d={
            expression === "happy"
              ? "M50 62q10 14 20-1Z"
              : expression === "sad"
                ? "M51 66q9-8 17 0"
                : "M52 63q8 5 15-1"
          }
          fill={expression === "happy" ? ART.cream : "none"}
        />
        {a.detail === 1 && <path d="m43 59 3 1m27-1 3-1" strokeWidth="1.5" />}
        {a.detail === 2 && (
          <path
            d="M46 67q13 15 28-2"
            fill="none"
            stroke={a.hair}
            strokeWidth="4"
          />
        )}
        {a.detail === 3 && (
          <path d="M43 35h35" stroke={ART.cream} strokeWidth="4" />
        )}
      </g>
      <text
        x="60"
        y="102"
        textAnchor="middle"
        fill={kit === "keeper" ? ART.ink : ART.cream}
        fontSize={number.length > 2 ? "12" : "17"}
        fontFamily="system-ui"
        fontWeight="900"
      >
        {number}
      </text>
    </svg>
  );
}

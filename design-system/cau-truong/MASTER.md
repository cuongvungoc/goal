# Cầu Trường — Sân vận động ban đêm

Approved direction: dark football club management, desktop first, Vietnamese, 2D.

- Background navy charcoal, layered blue-green panels, grass green pitch, lime primary action and gold competition accent. White/soft white text; muted text must retain contrast. Semantic tokens in src/ui/tokens.css.
- No network fonts, stock photos, external services, 3D engine, gameplay changes or new currencies. Local SVG shirts, stadium and icons.
- Four primary destinations: CLB / Đội bóng / Tuyển dụng / Thi đấu. Secondary page tabs; save management in header/system menu. Four-item bottom navigation on phone.
- Hub: next match or resume first; rule-based coach advice; actual roster, fatigue, training and competition progress. Contextual 8-step guide, reopenable without resetting completed quests.
- Squad: roster, pitch/bench and selected player/tactics visible together on desktop. Natural/secondary/other fit labels; click + keyboard alternative to dragging; preview automatic lineup before applying. Roster can scroll independently.
- Match: preflight lobby before BEGIN; deliberate playback at tick 0; halftime editor above pitch/log; controls always reachable; important-event log by default, full log and statistics as tabs. Rewards animate only after committed receipt; no animation callback changes gameplay.
- All controls need loading, disabled/explanation, keyboard focus and recovery. Dialogs trap and restore focus. Primary pointer controls at least 44 CSS px. Reduced-motion must preserve all information and controls.
- Test at 390, 768, 1280 and 1440 px; no document overflow. Main text 15–16 px, dense table labels >=12 px. Save schema, engine and content versions unchanged.

Source: project requirements and approved proposal, reviewed using ui-ux-pro-max/design-system skills. Generic dataset recommendations for 3D/marketing pages were not applied to this 2D management game.

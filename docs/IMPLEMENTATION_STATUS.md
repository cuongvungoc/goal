# Trạng thái triển khai

Thay đổi yêu cầu mới: người dùng duyệt 500 tên thật và OVR thay 60 tên giả. [Danh sách duyệt](content/players-approved.csv), [bảng chỉ số xuất thực tế](content/player-ratings-v2.csv), [quy tắc và tương thích](CONTENT_GUIDE.md).

Tài khoản/PvP 0.5 đã được người dùng duyệt bổ sung vào phạm vi vốn chỉ chơi đơn; [thiết kế/vận hành online](ONLINE.md). Branch `feature/accounts-pvp` dựa trên B, master/A/B giữ nguyên.

UI/UX B 0.4 được triển khai theo hướng bóng đá hoạt hình người dùng đã duyệt ngày 30/11/2026; xem [thiết kế và kiểm chứng](UI_REDESIGN.md). Không đổi engine, hệ số, nội dung hoặc schema trong đợt này.

Nguồn chính: [DOCX v1](Thiet_ke_game_quan_ly_bong_da_v1.docx), đọc đủ 20 mục, bảng và công thức; [bản trích xuất](DESIGN_EXTRACTED.txt). Repository lúc bắt đầu chỉ có AGENTS.md và DOCX, không có Git hoặc source để ghi đè. Ngày 27/11/2026.

**Bản phát triển 0.5.0 có vòng chơi đơn và giao hữu PvP; chưa tự công nhận phát hành 1.0.** Engine 1.0.1, content 2.0.0, OVR 1.0.0, balance 1.0.0, schema 1. Không deploy.

| Yêu cầu | Trạng thái thực tế | Code / test |
|---|---|---|
| A: Strict TS, schema, 500 template thật/instance; 60 GK /165 DEF /153 MID /122 FWD; 12 attrs/cap/TP | Có, theo danh sách mới được duyệt; 500 bộ attrs khác nhau, nguồn và vị trí tường minh; 60 mẫu cũ chỉ giữ tương thích | [types](../src/domain/types.ts), [players](../src/content/players.ts), [validator](../src/domain/validation.ts), [tool](../tools/validate.ts) |
| OVR và danh mục mới | Có OVR gốc/hiệu dụng, sắp xếp, tìm không dấu, lọc/25 người mỗi trang; hồ sơ/so sánh, sân, dự đoán sau tập | [OVR](../src/domain/overall.ts), [config](../src/content/overall-config.ts), [catalog UI](../src/ui/PlayerCatalog.tsx), [test](../tests/content-overall.test.ts), [E2E](../tests/e2e/game.spec.ts) |
| Save 0.1 / content 1.0.1 | Giữ nguyên cap/giá/vị trí/attrs và trận đang dở, không ghi lại khi đọc; hash từ commit afad88b khớp cả danh mục cũ và các mốc trận/quyết toán; đợt tuyển mới dùng pool mới | [legacy](../src/content/legacy-players.ts), [cổng version](../src/domain/match-version.ts), [test](../tests/legacy-content.test.ts) |
| A: Thuộc tính hiệu dụng, trọng số vai trò, khắc chế, nhịp, ba bước giải quyết | Có, giữ hệ số DOCX; OVR không tham gia | [config](../src/content/config.ts), [team](../src/domain/team.ts), [engine](../src/engine/match.ts), [tests](../tests/engine.test.ts) |
| A: xorshift32, seed 0, thứ tự draws, tính xác định | Có, vector cố định, so log qua JSON/tua/từng tick/100 seed | [rng](../src/engine/rng.ts), [tests](../tests/engine.test.ts) |
| B: Sân 2D, nhật ký, stats thật, 90 tick / nghỉ 45, <=3 thay người, chiến thuật | Có, Canvas đọc event/actor; điều chỉnh xác nhận một lần tại giờ nghỉ | [Pitch](../src/ui/Pitch.tsx), [MatchView](../src/ui/MatchView.tsx), [tests](../tests/engine.test.ts) |
| B: 1×/2×/4×, tạm dừng, tua, giảm chuyển động, chỉ log, âm thanh bật/tắt | Có, các lựa chọn không là input engine | [MatchView](../src/ui/MatchView.tsx), [E2E](../tests/e2e/game.spec.ts) |
| UI B 0.4: 4 nhóm điều hướng, hub, đội hình 3 cột, xem trước/kéo thả, hồ sơ, tập/tuyển, bản đồ chiến dịch, giải, lobby, giờ nghỉ và sau trận | Có; nhân vật SVG cố định theo templateId, campus/trợ lý/tủ áo/sân tập, Canvas hoạt hình từ event; trạng thái thật, xác nhận, phím và giảm chuyển động | [thiết kế](UI_REDESIGN.md), [tokens](../src/ui/tokens.css), [UI](../src/ui), [E2E](../tests/e2e/game.spec.ts) |
| C: Tạo CLB, 16–22 người, danh sách 11+5, chọn/gán bằng chuột/phím, bench, hồ sơ/so sánh | Có; cảnh báo sai vị trí và thể lực thấp; xếp tối ưu bằng Hungarian | [App](../src/ui/App.tsx), [assignment](../src/domain/assignment.ts), [test tối ưu](../tests/assignment.test.ts), [E2E](../tests/e2e/game.spec.ts) |
| C: Tuyển/bán, tiền, TP/trần, phí/lượt tập, sân tập 0–2, XP/cấp 1–20, mastery | Có; giá cố định, không lãi mua bán, giữ >=16 và >=2 GK, hết tiền vẫn chơi | [career](../src/domain/career.ts), [commands](../src/application/commands.ts), [tests](../tests/career.test.ts) |
| C: Khóa quản lý trong trận; worldDay / rewardedMatchCount / seasonRound / matchTick riêng | Có, nghỉ không phát tài nguyên, market chỉ làm mới mỗi 3 trận có thưởng | [commands](../src/application/commands.ts), [tests](../tests/career.test.ts) |
| C: Giao hữu bản sao không tiêu hao | Có, tạm trong application/UI; chỉ quest làm quen có thể được đánh dấu khi thoát, không phát tài nguyên | [commands](../src/application/commands.ts), [E2E](../tests/e2e/game.spec.ts) |
| D: 20 màn / 4 khu, khóa cấp + màn trước, thưởng đầu một lần, do thám | Có, attrs NPC tĩnh trong cap, không scale theo cấp người chơi | [opponents](../src/content/opponents.ts), [tests thưởng](../tests/career.test.ts) |
| D: 8 CLB, 14 vòng, 56 trận, mỗi cặp hai lượt, NPC cùng quyết toán | Có, test toàn mùa/bảng điểm/thưởng/mùa mới; 3 mức giải và lịch sử | [season](../src/domain/season.ts), [commands](../src/application/commands.ts), [tests](../tests/career.test.ts) |
| D: AI trước trận và giờ nghỉ theo thông tin công khai | Có; xếp tối ưu vai trò, chủ động theo score/chances và thay tối đa 3 đúng vị trí | [team](../src/domain/team.ts), [engine](../src/engine/match.ts) |
| D: 8 bước hướng dẫn bỏ qua được, lượt tập miễn phí một lần | Có, không khóa màn hình; tiền thưởng hướng dẫn =0 <=1.000; ghi TP cấp bù | [App](../src/ui/App.tsx), [career](../src/domain/career.ts) |
| E: 3 ô, tự lưu mỗi tick/command, giữ ô qua reload, snapshot/seed trước trận, checkpoint | Có, IndexedDB; nhập/xuất có xem trước đích; checksum chỉ phát hiện hỏng | [DB](../src/storage/database.ts), [service](../src/application/service.ts), [E2E](../tests/e2e/game.spec.ts) |
| E: Nguyên tử, idempotent settlement và NPC, rollback sau put, quota | Có, tính hết trước transaction; kiểm tra revision + lease cùng transaction; lặp từ snapshot cũ trả receipt mới nhất | [DB](../src/storage/database.ts), [tests](../tests/storage.test.ts) |
| E: Reload đầu trận, giờ nghỉ, fulltime/chờ settlement, đổi tốc độ/tua | Có; fulltime tự settle khi load có quyền; log/seed không đổi | [tests domain](../tests/engine.test.ts), [tests DB](../tests/storage.test.ts), [E2E](../tests/e2e/game.spec.ts) |
| E: Import/export, save hỏng/schema mới/migration không có/quota, nhiều tab/chuyển quyền | Có, từ chối trước ghi; schema đầu tiên chưa có migration cũ; quota test inject DOMException | [envelope](../src/storage/envelope.ts), [tests](../tests/storage.test.ts), [E2E](../tests/e2e/game.spec.ts) |
| E: Đọc replay engine cũ | Có chế độ chỉ đọc log JSON, không mô phỏng hoặc áp thưởng | [reader](../src/storage/envelope.ts), [App](../src/ui/App.tsx), [tests](../tests/storage.test.ts) |
| E: Cân bằng 10.000 seed/kịch bản, đổi bên, W/D/L, bàn, CI95% | Đã chạy 7 ×10.000 seed ×2 bên =140.000 trận, đủ W/D/L/bàn/CI95% theo cụm seed; 6 cổng kiểm chứng đạt | [tool](../tools/balance.ts), [JSON](reports/balance.json), [report tool](../tools/report.ts) |
| E: Career 30/100 trận nhiều policy và hành trình dài | Có, 5 ×100 trận không bế tắc; chính sách công khai hoàn thành 20 màn và mở mức giải 3 ở trận 203 | [career JSON](reports/career.json), [progression JSON](reports/progression.json), [tools](../tools/career.ts) |
| E: Typecheck / unit/integration / validator / build | Chơi đơn 43 test/6 file; tổng online 57 test/7 file, typecheck/validator/build pass; xem mốc 0.5 bên dưới | [package](../package.json), [tests](../tests) |
| E: Browser thật, console, desktop/mobile, bàn phím | 12 luồng Chromium pass, gồm mùa 14 vòng, tương thích save cũ, preflight không ghi, so log 1×/4×, kéo thả/phím, xác nhận/khôi phục nhân vật nhất quán, biểu cảm theo state và responsive 375/390/768/844/1280/1440 px; có kiểm tra console.error và pageerror, ảnh đã xem | [E2E](../tests/e2e/game.spec.ts), [desktop](reports/browser-dashboard.png), [mobile](reports/browser-mobile.png) |
| README / kiến trúc / save / thêm nội dung / quyết định | Có | [README](../README.md), [architecture](ARCHITECTURE.md), [schema](SAVE_SCHEMA.md), [content](CONTENT_GUIDE.md), [decisions](DECISIONS.md) |

## Giới hạn còn lại trước khi tự công nhận phát hành 1.0

- Chưa playtest người dùng 15/30 phút hoặc đo độ hấp dẫn/thời lượng grind. Mô phỏng hành trình chỉ là một seed series có chính sách xác định, không phải bằng chứng mọi cách chơi đều tiến nhanh.
- Chưa kiểm tra Safari/Firefox hoặc dữ liệu trình duyệt riêng tư. Không có service worker/cache; không cam kết mở lại trang khi mất mạng. Chơi đơn không cần backend; phạm vi online được người dùng cho phép bổ sung ở 0.5, xem ONLINE.md.
- Bản 0.5 cần Node >=22.12; đã nâng Vitest/Nodemailer để dùng bản vá. Audit full và runtime hiện không có advisory; Node 18 không còn được hỗ trợ bởi bộ công cụ hiện tại.
- Schema khác 1 vẫn bị từ chối; không có schema 0 đã phát hành để suy diễn migration. Bản 0.1/schema 1 được hỗ trợ qua danh mục đóng băng và fixture thực. Cầu thủ giả lập đang sở hữu không tự đổi thành người thật; xem CONTENT_GUIDE.
- Tên/CLB nguồn là snapshot danh sách được duyệt; không đồng bộ chuyển nhượng. Chỉ số là thiết kế game, vị trí phụ quy đổi cho hệ thống 11 vai trò; chưa có bộ rating dựa trên thống kê giải đấu ngoài đời.

## Bằng chứng gameplay và lịch sử kiểm chứng 0.4

[BALANCE_REPORT.md](BALANCE_REPORT.md) đã tạo từ đủ bảy kết quả đúng version. Không chỉnh hệ số cân bằng sau đo. Hai đội bằng nhau: tổng bàn 2,1815/trận; chênh thắng khi đổi bên 0,40 điểm phần trăm. Các xu hướng +10 thuộc tính, khắc chế, đánh đầu và thể lực đều qua cổng kiểm chứng. [acceptance.json](reports/acceptance.json).

| Lệnh thực chạy | Kết quả |
|---|---|
| Cài đặt nền tảng (phiên 0.1) | Đã chạy npm install/npm ls; phiên 0.2, A 0.3 và B 0.4 giữ dependency và lockfile, tăng version ứng dụng, không thêm thư viện |
| `npm run content` (phiên nội dung 0.2) | Tạo lại CSV đầy đủ 500 chỉ số/giá/vị trí/trần và thống kê theo nhóm/cấp; [CSV](content/player-ratings-v2.csv) |
| `npm run typecheck` | Pass TypeScript strict |
| `npm test` | 43 test pass, 6 file |
| `npm run validate` | Pass 500 mẫu thật + danh mục cũ tương thích, 20 đội thử thách, 3×7 NPC, career và hệ số |
| `npm run build` | Pass, Vite tạo dist; JS 478,53 KB (gzip 125,05 KB), CSS 81,30 KB (gzip 16,23 KB) |
| Chromium | Dùng browser đã cài từ phiên 0.1, chạy lại đủ E2E cho UI B 0.4 |
| `npm run test:e2e` | 12 test pass; không console.error/pageerror; desktop 1440×900/1000, 1280×900, tablet 768×900, mobile 375×812/390×844 và landscape 844×390 |
| `npm run balance` (phiên nội dung 0.2) | Đủ 140.000 trận engine 1.0.1, 448,2 giây, 6/6 cổng đạt |
| `npm run career` (phiên nội dung 0.2) | 5 chính sách ×100 trận; có snapshot/traces trận 30 và 100; không bế tắc hay số dư âm |
| `npm run progression` (phiên nội dung 0.2) | Đủ 20 màn và mở mức giải 3 ở trận 203, còn 29.960 tiền |
| `npm run report` (phiên nội dung 0.2) | Tạo Markdown và acceptance.json, kiểm tra đủ seed /kịch bản/version trước xuất |
| `npm audit --omit=dev` (phiên nội dung 0.2) | Không có advisory runtime; full audit còn advisory dev được ghi rõ trong README |

Ảnh đội hình OVR và danh mục 500 đã xem trực tiếp: [đội hình](reports/browser-squad-ovr.png), [danh mục](reports/browser-catalog-ovr.png). Các ảnh luồng hiện tại: [Tổng quan](reports/browser-dashboard.png), [mobile](reports/browser-mobile.png), [trận](reports/browser-match.png), [giải](reports/browser-league.png), [save](reports/browser-saves.png).

Bước tiếp theo trước nhãn phát hành 1.0: playtest người dùng 15/30 phút, đo thời lượng phát triển đội trên nhiều seed series, và kiểm tra thêm trình duyệt. Môi trường Node đã nâng ở 0.5 để dùng công cụ có bản vá advisory. Offline cache là hạng mục riêng nếu cần mở trang khi không có mạng; chưa tuyên bố đã hỗ trợ.

Báo cáo trước cập nhật nội dung lưu tại [reports/v0.1.0](reports/v0.1.0); không dùng làm kết quả của 500 cầu thủ. Không chỉnh hệ số cân bằng để ép đạt seed.

Đợt UI B 0.4 không chạy lại mô phỏng 140.000 trận/career/progression: không có thay đổi trong domain, engine, application, storage hoặc content; dependency cũng giữ nguyên. Những số đo trên là kết quả thực của phiên nội dung 0.2, cùng các version mô phỏng đang dùng. Kiểm chứng trình duyệt, typecheck, 43 unit/integration test, validator và build đã chạy lại cho UI mới.

Phương án A: `feature/ui-a-night-stadium` / `830c1cf`. B: `feature/ui-b-cartoon`, tạo trực tiếp từ master `f9f9607`, tái sử dụng các luồng quản lý chung rồi thêm bộ nhân vật và hình ảnh riêng. `.agents/` giữ nguyên ngoài commit giao diện. Xem [nhân vật](../src/ui/PlayerAvatar.tsx), [ngoại hình](../src/ui/appearance.ts), [cảnh CLB](../src/ui/ClubArt.tsx), [Canvas](../src/ui/drawCharacter.ts), [ảnh tuyển](reports/browser-cartoon-recruitment.png), [ảnh sau trận](reports/browser-cartoon-result.png).

Kết quả đợt B lưu tại [ui-b-validation.json](reports/ui-b-validation.json): 12 E2E toàn bộ đã pass; chạy lại 3 luồng liên quan sau chỉnh focus kết quả/chụp ảnh và đều pass. Đã xem trực tiếp ảnh CLB, đội hình, trận, tập, sau trận và giờ nghỉ mobile.


## Mốc online 0.5 — 30/11/2026

| Yêu cầu mở rộng | Trạng thái / bằng chứng |
|---|---|
| Đăng ký/đăng nhập/xác nhận email/reset/đăng xuất/hồ sơ | Có scrypt, cookie HttpOnly, session/token hash và hết hạn; reset thu hồi mọi phiên; [auth](../server/auth.ts), [account UI](../src/ui/OnlineAccount.tsx), [test](../tests/online.test.ts) |
| CLB online, quản lý và tiến trình NPC trên máy chủ | Có một CLB/tài khoản, PostgreSQL JSONB/revision, command whitelist/CAS/UUID receipt; không nhận tiền/attrs/seed/import từ client; [game](../server/game.ts), [client](../src/online/api.ts), [UI](../src/ui/OnlineApp.tsx) |
| Hai người chơi thật bằng mã phòng, ready và giờ nghỉ | Có 90 tick/750 ms, nghỉ 45 tối đa 60 giây, <=3 thay người, kế hoạch mỗi bên riêng, không AI thay người; [PvP UI](../src/ui/OnlinePvp.tsx), [server](../server/game.ts) |
| Reconnect / máy chủ dừng và tiếp tục / replay hai phía | Có snapshot+RNG+deadline PostgreSQL, SSE reload snapshot; [restart report](reports/online-restart.json), [E2E](../tests/e2e/online.spec.ts), [tool](../tools/online-restart.ts) |
| Giao hữu không tài nguyên / lịch sử nhất quán | Có transaction phòng + 2 history rows + seats, failure injection rollback rồi retry; career không đổi; không cộng thưởng PvP |
| Hai chế độ lưu độc lập / tương thích chơi đơn | Ba ô IndexedDB giữ nguyên; server không nhập career client; không thay domain/engine/application/storage/content; regression 43 test + 12 E2E cũ |
| Email SMTP | Có hàng đợi bền vững và retry; đã gửi SMTP TCP localhost thực trong test. Chưa kiểm tra nhà cung cấp SMTP ngoài; local mặc định dùng hộp thư thử nghiệm, không chứng minh sở hữu email thực |
| Tải nhiều phòng | 10 phòng/20 HTTP+SSE client, 900 tick, 20 history, 0 lỗi; p95 97,05 ms trên local với tick tăng tốc 50 ms; [report](reports/online-load.json). Chưa chứng minh tải internet hoặc production |
| Vận hành local | Node >=22.12, kiểm tra 22.23.5; PG17 Docker bind localhost, npm run db:up không cần compose plugin; [README](../README.md), [.env mẫu](../.env.example), [schema](SAVE_SCHEMA.md) |

Kiểm chứng 0.5: `npm run typecheck` pass; `npm test` **57/57 test, 7 file** (43 cũ +14 online/HTTP/SMTP); `npm run online:load` và `npm run online:restart` pass. Validator/build pass; audit full/runtime 0 advisory; **14/14 E2E Chromium pass** (2,7 phút). Gói build cũng đã phục vụ HTML/JS và API thành công tại localhost:3134 rồi dừng process thử. Chi tiết trong [online-validation.json](reports/online-validation.json).

Đã xem trực tiếp ảnh [CLB online](reports/browser-online-club.png), [phòng hai người](reports/browser-online-room.png), [giờ nghỉ mobile](reports/browser-online-halftime-mobile.png), [kết quả](reports/browser-online-result.png). Test thực hiện mất mạng/reconnect, hai kế hoạch chiến thuật khác nhau và một lần thay người, so toàn bộ canonical session/replay giữa hai phía.

Giới hạn riêng online: chưa có rank/matchmaking/kết bạn/chat; chưa test SMTP provider, nhiều API process đồng thời, database failover, backup/restore tự động hoặc tải production. Ghi game hiện serialize bằng advisory lock chung; chưa có tác vụ dọn dữ liệu auth hết hạn/xóa tài khoản. Chưa deploy hoặc công khai. Không tự công nhận 1.0; playtest, đa trình duyệt và các giới hạn trên vẫn còn. Node 22/Vitest 5 đã thay giới hạn advisory của Node 18/Vitest 3 trước đây; audit hiện tại xem báo cáo 0.5.

Báo cáo 140.000 seed/career/progression giữ nguyên từ phiên nội dung 0.2; không chạy lại vì core/hệ số không thay. Không suy kết quả cân bằng NPC thành cân bằng PvP giữa người chơi thật.

Chạy lại 2 E2E online sau khi thêm theo dõi console.error cho cả hai trình duyệt: 2/2 pass, 1,6 phút; không pageerror/console.error ngoài net::ERR_INTERNET_DISCONNECTED do test chủ động ngắt mạng. Sau đó chỉnh chữ nút quay về sảnh PvP đúng đích và chạy lại production build.

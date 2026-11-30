# Kiến trúc

```
React / Canvas → GameService → execute(command) → domain + engine
                      ↓                          ↓
                  SaveDatabase ← validated Career JSON
```

- `src/domain`: kiểu JSON, tính hiệu dụng/điểm vai trò và OVR thuần để hiển thị, lịch vòng tròn, gán đội tối ưu Hungarian, kinh tế, training, validator. Không React, DOM, storage, thời gian thực.
- `src/engine`: xorshift32, tick, cơ hội, sự kiện, AI giờ nghỉ. Chỉ nhận JSON/version/seed; số bàn cộng từ GOAL. Thứ tự rút khóa bằng test. `createMatch` giữ initial snapshot, `advance` trả bản sao mới; `tick` chỉ sửa session mà caller sở hữu để chạy bulk hiệu quả.
- `src/content`: cấu hình và hệ số có version, 500 danh tính thật cùng metadata nguồn, 60 mẫu cũ đóng băng cho save đã có, 20 thử thách và 7 NPC mỗi mức giải. Nội dung không phụ thuộc cấp người chơi để tăng chỉ số đối thủ.
- `src/application`: `execute` clone trước khi làm command; lỗi không sửa input. `settle` chạy cả 3 trận NPC trước khi lưu. GameService giữ mọi phép biến đổi ngoài transaction và khóa ghi theo revision.
- `src/storage`: envelope/schema/checksum/import, IndexedDB. Một career là một aggregate, ghi một record cùng toàn bộ match, ví, tiến trình, fixtures và settlement. Store lease đọc cùng transaction với save. Không chờ Promise giữa các request.
- `src/ui`: component chỉ gửi command; không sửa ví hoặc kết quả. Canvas nội suy tình huống theo event đã có; dùng `performance.now` **chỉ cho vẽ**. Không PRNG trong renderer, không ảnh hưởng kết quả. Chế độ chơi đơn không gọi backend. Chế độ online 0.5 gọi API riêng, xem phần dưới.
- `tools`: validator, mô phỏng 10.000 seed, career 30/100 và chính sách kiểm tra hành trình mở mức giải cuối.

## Đồng hồ và nguyên tử

`worldDay` tăng do nghỉ hoặc quyết toán. `rewardedMatchCount`/`trainingCycle` chỉ tăng do quyết toán trận có thưởng. `season.round` chỉ tăng sau trận league. `match.tick` từ 0 đến 90. Không dùng lịch máy chủ để phát tài nguyên.

State machine: `STARTED → HALFTIME → STARTED (đã lưu halfPlans) → COMPLETED → SETTLED`. Đầu hiệp hai vẫn mang phase STARTED như một trạng thái đang chạy; tick=45 với halfPlans phân biệt với đầu hiệp một. Tại tick 46 hao thể lực theo kế hoạch mới.

COMPLETED được auto-settle khi load nếu tab có quyền ghi. Ghi thất bại giữ record cũ và hiển thị lỗi; fulltime còn trong save cho lần thử sau. Repeat settlement không cộng thưởng, XP hoặc trận NPC. Đóng browser chỉ có thể mất command chưa commit; tick/seed đã commit giữ nguyên.

## Mở rộng

Đổi hệ số phải tăng balance version và lưu báo cáo so sánh. Đổi thứ tự RNG hoặc thuật toán phải tăng engine version. Không tự mô phỏng trận đang dở bằng phiên bản không tương thích. Mục Xem lại trận từ tệp JSON cho xem nhật ký engine cũ độc lập, không mô phỏng hoặc áp thưởng. Nhập career/trận đang dở chỉ nhận phiên bản đang hỗ trợ.

Công cụ Web Worker chưa cần thiết với 1 trận; bulk chạy bằng Node ngoài UI. Không có service worker/cache, nên không cam kết mở trang mới khi mất mạng.

OVR không là đầu vào mô phỏng và không thêm vào schema save. `overall.ts` đọc attrs hiện tại; `overall-config.ts` có trọng số riêng cho giao diện. `match-version.ts` thống nhất cổng hỗ trợ content hiện tại và snapshot content 1.0.1 với template cũ. Xem [CONTENT_GUIDE](CONTENT_GUIDE.md) về ID/nội dung/compatibility.

## UI B 0.4

`App` sở hữu GameService, quyền ghi, điều hướng hash, import/export và các hộp xác nhận. `navigation.ts` mô tả bốn nhóm và tab; `tokens.css` chứa bảng màu/ngữ nghĩa chung. Các màn `ClubHub`, `SquadView`, `RecruitmentView`, `TrainingView`, `CampaignView`, `LeagueView` nhận career và callback, chỉ gửi application commands để lưu thay đổi.

`MatchLobby` kiểm tra trước trận bằng dữ liệu đọc; không tạo session. Sau Vào trận, `MatchView` phát log Canvas, điều khiển tick, xem trước và xác nhận giờ nghỉ, hiển thị settlement receipt. Tốc độ/giảm chuyển động trong sessionStorage, bộ lọc và bản nháp chỉ ở state UI; không thêm đồng hồ hoặc dữ liệu vào schema save. `Profile` dùng OVR/12 thuộc tính từ cùng domain với các màn khác. SVG sân/áo/icon do dự án tạo, không cần tài nguyên mạng. Xem [UI_REDESIGN](UI_REDESIGN.md) cho luồng chơi và kiểm chứng.

Bộ hình ảnh B tách thành `appearance.ts` (hash templateId cho ngoại hình), `PlayerAvatar.tsx` (SVG ghép lớp), `ClubArt.tsx` (campus/sân tập/tủ áo/huy hiệu) và `drawCharacter.ts` (nhân vật Canvas). Không dùng hash ngoại hình trong engine hoặc lưu vào career. Nền/layout ở styles.css, tokens và quy tắc hoạt hình ở cartoon.css. Canvas đọc actorIds và loại event để minh họa các pha chuyền/sút/cứu thua/ăn mừng; không là tracking vật lý hoặc đầu vào tính tỷ số. Không có asset từ mạng hoặc font ngoài.


## Online 0.5

`#online` lazy-load OnlineApp, dùng cùng các màn quản lý và MatchView với callback server. API client chỉ gửi DTO lựa chọn, UUID command và revision, không gửi aggregate career. `server/game.ts` chạy execute/domain/engine hiện có; PostgreSQL giữ career và command receipts. Domain/engine vẫn không phụ thuộc HTTP/DB/React.

PvP dùng snapshot hai CLB có namespace ID riêng, seed crypto ở server, clock server và hai HalfPlan con người qua applyPlan. Không gọi AI giờ nghỉ PvP. Tick/log/RNG/deadline commit cùng room; fulltime ghi phòng + hai history + giải phóng seat nguyên tử, không thay career. SSE phát snapshot đã sanitize, ẩn entropy và kế hoạch đối thủ trước khi áp dụng. Client chỉ phát log; không tự mô phỏng tick PvP.

Auth tự quản dùng scrypt/cookie/session DB; thư local cho phát triển hoặc SMTP queue cho gửi thật. PostgreSQL schema1 độc lập save IndexedDB schema1; migration từ chối version chưa hỗ trợ. Ghi gameplay serialize bằng advisory lock xuyên process cho MVP. [ONLINE.md](ONLINE.md) ghi chi tiết protocol, phục hồi, vận hành và giới hạn kiểm chứng.

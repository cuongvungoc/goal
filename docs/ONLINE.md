# Online 0.5.0 — tài khoản, CLB và giao hữu PvP

Phạm vi được người dùng mở rộng sau bản UI B: tài khoản, CLB online và hai người quản lý đấu giao hữu trực tiếp. Chưa có xếp hạng, matchmaking, kết bạn/chat, chuyển nhượng giữa người chơi hoặc thanh toán. Không deploy. [Hướng dẫn chạy](../README.md).

## Luồng và kiến trúc

```mermaid
flowchart LR
  A[React UI B] -->|HTTPS JSON commands| B[Node API]
  B --> C[Auth / kiểm tra quyền / revision]
  C --> D[Application + domain + engine hiện có]
  D --> E[(PostgreSQL)]
  E -->|snapshot đã commit| B
  B -->|SSE / reconnect| A
```

`src/online` chỉ chứa DTO và client API; `OnlineApp` ghép các màn quản lý B với callback máy chủ. Chuyển sang #online unmount chế độ chơi đơn; ba ô IndexedDB giữ nguyên. `server/game.ts` dùng application commands và engine hiện tại, không có công thức tỷ số thứ hai. `server/auth.ts` quản lý xác thực; `server/database.ts` tạo schema/transaction; `server/http.ts` JSON, SSE và phục vụ dist. UI online lazy-load, không đóng gói pg/SMTP vào browser.

Một tài khoản có một CLB online. Server tạo career 16 người theo cùng luật. Mua/bán/tập/đội hình/nghỉ/chiến dịch/giải đều kiểm tra trên bản ghi server; frontend chỉ gửi lựa chọn. Giao hữu NPC cục bộ là bản sao không thưởng. Trận NPC chính thức online chỉ tiến khi người chơi gửi command, có cùng idempotent settlement với chơi đơn.

`POST /api/club/command` nhận `{id: UUID, revision: number, command: {...}}`. Mỗi loại command có whitelist field. TEAM chỉ nhận formation/lineup/bench/tactics, không nhận roster/attrs. BEGIN không nhận seed. SETTLE không nhận kết quả hoặc ID trận tùy ý. Trùng id + payload trả state hiện tại mà không chạy lần nữa; trùng id khác payload hoặc revision cũ trả 409. Không có API nhập career hoặc sửa ví/chỉ số.

## Tài khoản và email

- Email chuẩn hóa lowercase, duy nhất; tên HLV/CLB giới hạn 2–32 ký tự. Password ít nhất 10 ký tự, tối đa 128 byte, scrypt N=32768/r=8/p=1 với salt ngẫu nhiên; hash không trả về browser.
- Session ngẫu nhiên 32 byte, DB giữ SHA-256, hết hạn sau 7 ngày. Cookie HttpOnly, SameSite=Lax, Path=/api, thêm Secure ở production. Đăng xuất thu hồi phiên hiện tại; reset thu hồi mọi phiên. Không lưu credential vào localStorage/IndexedDB.
- Liên kết verify 24 giờ, reset 30 phút, chỉ dùng một lần; DB giữ hash token. Gửi lại vô hiệu token trước cùng loại. CLB/PvP yêu cầu email verified. Quên mật khẩu trả thông báo chung. Đăng ký hiện báo email đã tồn tại để chuyển sang đăng nhập/reset.
- Hộp thư local chỉ trả thư của tài khoản đang đăng nhập; không chạy ở production hoặc chế độ SMTP. Nó giúp thử luồng, không xác nhận email ngoài đời. SMTP thực gửi qua hàng đợi PostgreSQL, thử lại mỗi 5 giây khi lỗi, xóa URL khỏi record khi đánh dấu delivered. SMTP có tính chất ít nhất một lần: lỗi giữa việc gửi và commit có thể khiến email được gửi lại; token vẫn chỉ dùng một lần.
- Mutation yêu cầu Origin trùng APP_ORIGIN và JSON <=32 KiB; không mở CORS. Rate limit PostgreSQL theo IP/identity/tài khoản; SSE tối đa 4 stream/người/process. API trả lỗi chung cho lỗi nội bộ, không lộ câu SQL. Seed/RNG ẩn đến fulltime.
- Reverse proxy production cần giới hạn request/kết nối, TLS và cấu hình timeout phù hợp; API lấy IP socket, chưa tin X-Forwarded-For. Người dùng chung proxy hiện chia sẻ quota IP.

## Phòng và đồng hồ PvP

1. `POST /api/rooms` tạo mã mời ngẫu nhiên 10 ký tự hex; `/api/rooms/join` nhận mã. Một người chỉ có một seat, phòng tối đa hai người, chỉ thành viên đọc phòng/SSE/replay được. Phòng chờ hết hạn sau 15 phút. Trước kickoff khách có thể rời, chủ rời thì hủy phòng.
2. `/api/rooms/:id` nhận READY/LEAVE/PLAN với DTO xác định. Cả hai ready: chụp roster/đội hình/thể lực, namespace instance ID bằng owner UUID để hai đội có cùng template vẫn khác instance. Seed crypto và snapshot được commit trước tick đầu.
3. Worker mỗi 250 ms lấy các tick đến hạn; 750 ms/tick, 90 tick. Tick/log/RNG/nextTickAt được ghi vào PostgreSQL. Đóng UI không dừng đồng hồ. Server ngừng rồi chạy lại sẽ tiếp tục từ snapshot đã commit, bù tick đến hạn đến mốc nghỉ/kết thúc.
4. Tick 45 đặt HALFTIME, deadline 60 giây. Mỗi HLV gửi kế hoạch một lần, tối đa 3 dự bị đăng ký, không đưa người đã ra trở lại. Đối thủ chỉ thấy cờ đã gửi, không thấy nội dung kế hoạch. Reload khôi phục bản kế hoạch của mình. Cả hai gửi hoặc hết deadline: dùng kế hoạch đã gửi, bên chưa gửi giữ nguyên đội hình/chiến thuật. Không gọi AI để thay quyết định con người.
5. Tick 90 ghi COMPLETED + hai history rows + giải phóng seats trong cùng transaction. Không tiền, XP, ngày, tập, thể lực hoặc tiến trình career nào đổi. Không có tiền thưởng hay bỏ cuộc ở bản giao hữu này. Người mất mạng vẫn nhận kết quả; nếu bỏ lỡ giờ nghỉ sẽ dùng đội giữ nguyên.
6. SSE gửi snapshot sanitized theo revision, heartbeat và tự kết nối lại; mỗi lần mở stream lấy snapshot mới nhất từ DB, không phụ thuộc bộ nhớ process. Log đã commit là nguồn replay. Browser không có nút tăng tốc/tua cho PvP. Sau kết thúc có JSON `goal-pvp-replay` version 1 chứa session chuẩn; đây là replay tải từ lịch sử online, không phải file nhập career chơi đơn.

Phases phòng: WAITING → LOBBY → STARTED → HALFTIME → STARTED → COMPLETED; phòng chờ có thể CANCELLED. Session engine dùng state hiện có. Canonical replay hai phía có cùng thứ tự đội/event; UI có thể đảo đội để đội mình nằm bên trái.

## Database, phục hồi và vận hành

PostgreSQL schema online version 1 độc lập IndexedDB schema 1. `online_users`, `online_sessions`, `online_tokens`, `online_mail`; `online_clubs` chứa career JSONB/revision; `online_commands` lưu id/fingerprint; `online_rooms` chứa snapshot/log/deadline; `online_seats` đảm bảo một phòng/người; `online_history` unique(room_id,user_id); `online_limits` giữ quota. Migration từ chối version chưa hỗ trợ trước thay đổi dữ liệu. Chưa có migration từ schema online cũ vì đây là bản đầu.

Ghi game dùng advisory transaction lock chung trong DB, có statement timeout 10 giây; cả nhiều API process đều thấy cùng lock. Snapshot/seed và settlement nhất quán; failure sau insert history rollback cả phòng/history/seats. Đây là cách đơn giản cho bản đầu, **chưa phải thiết kế phục vụ lượng lớn người chơi**. SMTP dùng transaction/lock riêng để không chặn đồng hồ game. Chưa kiểm tra nhiều API process chạy đồng thời hoặc failover database; đã kiểm tra một process dừng rồi process mới phục hồi.

Dữ liệu auth chứa thông tin nhạy cảm: hạn chế quyền DB, sao lưu bằng pg_dump/restore, quản lý secrets ngoài git. `.env`, `.env.local`, `.local` bị ignore. Docker local chỉ bind 127.0.0.1:54329, credential mẫu chỉ dùng phát triển. Lệnh `npm run db:up` sử dụng Docker CLI và volume có tên; compose.yaml cung cấp cùng cấu hình cho máy có plugin, chọn một cách chạy. Không xóa volume để sửa lỗi đăng nhập.

Hiện giữ lịch sử/command receipts trong DB, UI liệt kê 30 trận gần nhất. Chưa có tác vụ dọn session/token/quota hết hạn, chính sách lưu trữ, xóa tài khoản hoặc giao diện backup/restore server. Cần bổ sung vận hành này, kiểm tra SMTP nhà cung cấp và playtest trước khi mở dịch vụ. Không suy diễn kết quả load local thành SLA hoặc khả năng scale production.

## Kiểm chứng tái tạo

- `npm test`: 43 test cũ + 14 test PostgreSQL/HTTP/SMTP mới trong [online.test.ts](../tests/online.test.ts). Bao gồm auth/reset/quyền/Origin, revision/idempotency, server NPC, room concurrency, kế hoạch kín, giới hạn thay người, deadline, persist/replay, rollback settlement và SSE. SMTP test dùng server TCP localhost thực, không mock sendMail; chưa kiểm tra email tới hộp thư bên ngoài.
- `npm run test:e2e`: 12 luồng chơi đơn và 2 luồng online Chromium. Hai browser contexts độc lập, reconnect, mobile halftime, hai kế hoạch khác nhau, kết quả/replay trùng, career không đổi. Luồng tài khoản kiểm tra mua/tập, trận NPC có thưởng, reload, đa thiết bị, reset thu hồi phiên.
- `npm run online:load`: [report](reports/online-load.json), 10 phòng/20 HTTP+SSE client, 900 tick, hai history mỗi trận, không sửa career. Đồng hồ 50 ms và giờ nghỉ 3 giây, một API process và PG local; không phải benchmark internet/production.
- `npm run online:restart`: [report](reports/online-restart.json), hai process Node khác nhau, dừng/khởi động lại trên cùng schema PostgreSQL tạm; giữ session, match ID, seed, initial và event prefix, tick tiếp tục với đồng hồ thật 750 ms. Giờ nghỉ/deadline phục hồi được kiểm tra riêng ở integration test.

Hai công cụ tạo và xóa schema riêng, không xóa dữ liệu dev; E2E dùng database dev và tạo tài khoản thử. Chưa có service worker, không thể chơi PvP khi không kết nối máy chủ. Báo cáo cân bằng/career cũ vẫn áp dụng cho engine không đổi; chưa có khảo sát cân bằng giữa người chơi thật.

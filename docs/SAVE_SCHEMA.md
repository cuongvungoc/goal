# Schema save 1

Database IndexedDB: `cau-truong-v1`, version 1. Store `saves` và `leases`, cùng keyPath `id`.

| Trường | Ý nghĩa |
|---|---|
| SaveRow.id | slot-1 / slot-2 / slot-3 |
| envelope.schemaVersion | 1 |
| envelope.revision | Tăng sau mỗi commit thành công; compare-and-swap trong transaction |
| envelope.saveId | ID ô lưu, độc lập careerId |
| envelope.updatedAt | ISO timestamp của storage; không phải đồng hồ gameplay |
| envelope.payload | Career JSON đầy đủ |
| envelope.checksum | FNV-1a của JSON metadata + payload, bỏ trường checksum |
| checkpoint | Envelope hợp lệ gần nhất trước BEGIN |
| Lease.owner | ID tab từ sessionStorage; chuyển quyền được thực hiện bằng transaction |

`Career` chứa team/player instances, money/XP, bốn đồng hồ, market/bought, training/TP, firstWins/claimed keys, tutorial, NPC teams, season/fixtures/history, active match và settlement receipts. Định nghĩa đầy đủ tại [types.ts](../src/domain/types.ts).

Match giữ initial/current teams, registered bench, seed, PRNG/version, tick/phase, momentum, stamina, score, stats, unique sequence log, substitutions, removed và halftime plans. Giao hữu không ghi vào career.

## Nhập và phục hồi

1. Giới hạn tệp 10 MB trước parse.
2. Kiểm tra schema mới hơn và checksum.
3. Schema khác 1 bị từ chối: chưa có schema cũ phát hành, nên chưa có migration được phép. Không sửa dữ liệu cũ theo phỏng đoán.
4. Validate toàn bộ nội dung/career/đội hình/cap/lịch/trận; từ chối phiên bản engine/content không tương thích.
5. UI hiển thị CLB, ngày, tiền, roster và ô đích. Người chơi xác nhận thay thế.
6. Chỉ commit sau khi kiểm tra thành công; lấy revision đích hiện tại, không dùng revision trong file nhập. Match ID và claimed keys của career được giữ nguyên.

Không chỉnh JSON để vượt validator khi save bị lỗi. Dùng bản xuất tốt hoặc checkpoint. Import thất bại không ghi bất cứ record nào. Checksum không phải chữ ký và không chống sửa có chủ ý. Không lưu thông tin đăng nhập hoặc dữ liệu nhạy cảm.

`SaveDatabase.commit` có hook test `failAfterPut` để chứng minh abort rollback toàn bộ aggregate. Test quota mô phỏng DOMException tại IDB put; không cần làm đầy ổ đĩa người dùng.

Chế độ **Xem lại trận từ tệp JSON** tách khỏi import: đọc schema 1 và checksum/log hợp lệ, hiển thị cả engine cũ theo văn bản. Không cần template cũ để hiển thị actorId; không ghi career hoặc settlement.

Khi BEGIN trận league, seed cho cả bốn fixture của vòng được ghi cùng snapshot trước tick đầu. Trận NPC lấy seed đã lưu; công thức suy ra từ seed vòng và fixtureIndex được giữ như fallback tương thích field tùy chọn.

## Nội dung 2.0.0 / bản ứng dụng 0.2.0

Schema vẫn là 1; không thêm field OVR vào save. OVR suy ra từ attrs hiện tại và config có version. Giữ 60 template ID cũ bất biến để career, market và trận đang dở của bản 0.1 vẫn có cap/vị trí/giá cũ. Không viết lại record khi đọc. Snapshot content 1.0.1 chỉ được chạy với engine/balance/PRNG đã hỗ trợ và roster ID cũ; snapshot mới mang content 2.0.0. Phiên bản không biết bị từ chối. Không có migration schema giả hoặc xóa save.

Pool thị trường mới chỉ gồm 500 template thật; đợt cũ có thể tiếp tục đến mốc làm mới bình thường. Mùa đang chơi giữ NPC cũ; mùa mới tạo NPC mới. Fixture test tương thích được tạo từ commit đầu `afad88b`, kiểm tra hash giờ nghỉ/kết thúc/quyết toán và rollback import.

## UI B 0.4.0

Giữ nguyên schema 1 và mọi version mô phỏng/content. Lobby trước trận, bản xem trước đội hình, kế hoạch giờ nghỉ chưa xác nhận và bộ lọc không ghi vào career. Tốc độ và giảm chuyển động được giữ trong sessionStorage của tab. Mua/bán/khôi phục chỉ gọi service sau xác nhận; cách ghi nguyên tử và checkpoint không đổi. Bản lưu đang dở mở với diễn biến tạm dừng để người chơi chọn khi nào tiếp tục; không chạy lại seed hoặc log.

Ngoại hình hoạt hình được suy từ templateId trong UI khi render, không thêm avatar/skin/tóc vào save. Đổi/giảm chuyển động hoặc chế độ chỉ nhật ký không ghi gameplay.


## Online 0.5 — kho PostgreSQL riêng

Không đổi IndexedDB schema 1. Không lưu mật khẩu/session vào save chơi đơn, không nhập career client sang online. PostgreSQL giữ online_schema version1, user/session/token/mail, club career JSONB + revision, command UUID/fingerprint, room payload/snapshot/log/deadline, unique seat và history. [Database DDL](../server/database.ts), [chi tiết](ONLINE.md).

Ghi game dùng transaction + advisory lock. Fulltime PvP ghi room COMPLETED, hai history rows và xóa seats cùng transaction; lỗi bất kỳ rollback mọi phần, retry không sinh lịch sử trùng. Snapshot/seed lưu trước kickoff; mỗi tick giữ RNG/log/nextTickAt. API restart tiếp tục từ record đã commit. Không có import online career, checkpoint UI hoặc checksum giả dùng để chống gian lận; quyền và validation thuộc máy chủ. Backup/restore server cần công cụ PostgreSQL, chưa có giao diện quản trị. Migration từ chối version khác1; chưa có phiên schema online cũ để migrate.

Replay PvP tải JSON format goal-pvp-replay/version1 chứa session canonical, độc lập envelope import career. UI online xem lại từ phòng/lịch sử, không quyết toán lại hoặc ghi dữ liệu vào IndexedDB.

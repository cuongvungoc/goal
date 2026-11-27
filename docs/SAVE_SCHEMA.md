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

Chế độ **Đọc replay JSON** tách khỏi import: đọc schema 1 và checksum/log hợp lệ, hiển thị cả engine cũ theo văn bản. Không cần template cũ để hiển thị actorId; không ghi career hoặc settlement.

Khi BEGIN trận league, seed cho cả bốn fixture của vòng được ghi cùng snapshot trước tick đầu. Trận NPC lấy seed đã lưu; công thức suy ra từ seed vòng và fixtureIndex được giữ như fallback tương thích field tùy chọn.

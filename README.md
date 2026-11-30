# Cầu Trường · Football Club Manager

Webgame quản lý bóng đá chơi đơn, giao diện tiếng Việt, dựa trên `docs/Thiet_ke_game_quan_ly_bong_da_v1.docx`. Có vòng chơi tạo CLB → xếp đội → tuyển/tập → thi đấu → nhận thưởng → lưu → tiếp tục; không cần tài khoản, API key hay backend gameplay. Không deploy hoặc công khai.

Bản phát triển **0.4.0 — phương án B, Bóng đá hoạt hình**: nền kem/xanh sân cỏ, khuôn viên CLB, trợ lý và nhân vật ghép lớp có ngoại hình cố định; sân trận 2D minh họa chuyền/sút/cứu thua/ăn mừng từ event thật. Đội hình, tuyển dụng, tập luyện, chiến dịch và sau trận dùng cùng bộ hình ảnh. Giữ **500 cầu thủ thật**, OVR, chỉ số game và tương thích bản lưu cũ. Chân dung là minh họa, không mô phỏng chính xác người thật. Tình trạng nghiệm thu và giới hạn xem [IMPLEMENTATION_STATUS](docs/IMPLEMENTATION_STATUS.md).

Phương án A đã commit ở nhánh `feature/ui-a-night-stadium` (`830c1cf`). Phương án B ở `feature/ui-b-cartoon`, được tạo trực tiếp từ `master` tại `f9f9607`. Master giữ nguyên. [Thiết kế và kiểm chứng B](docs/UI_REDESIGN.md).

## Chạy trên máy

Yêu cầu Node.js **18.19 trở lên**, npm 9+, trình duyệt hiện đại có IndexedDB (đã kiểm tra Chromium bằng Playwright). Khuyến nghị Node LTS còn được bảo trì cho sử dụng lâu dài. Không mở trực tiếp `index.html` qua `file://`.

```sh
npm ci
npm run dev
```

Mở **http://127.0.0.1:5173/**. Server chỉ bind localhost. Nếu Vite báo cổng khác vì 5173 đang được sử dụng, mở đúng địa chỉ trong terminal. Bản lưu gắn với origin, nên đổi host/cổng sẽ thấy kho lưu khác.

```sh
npm run build
npm run preview
```

Preview thường ở **http://127.0.0.1:4173/**; đây là origin khác với dev. Xuất/nhập JSON để chuyển career. `dist/` là gói production tĩnh. Chưa có service worker/cache: không cam kết mở lại trang mới khi mất mạng.

## Cách chơi

1. Thành lập CLB với 40.000 tiền, 16 cầu thủ, 3 lượt tập. Bấm trạng thái lưu trên thanh trên để mở **Quản lý bản lưu** và chọn một trong ba ô.
2. Có 4 nhóm chính: **CLB**, **Đội bóng**, **Tuyển dụng**, **Thi đấu**. Tab phụ dẫn tới đội hình/huấn luyện hoặc chiến dịch/giải/trận đang dở. Trên điện thoại, 4 nhóm nằm ở thanh dưới.
3. Vào Đội bóng → Đội hình: chọn radio của cầu thủ rồi bấm vị trí trên sân để gán/hoán đổi, hoặc kéo thả từ danh sách vào sân. Tab, mũi tên, Space và Enter dùng được. Ghế dự bị ở ngay dưới sân; chọn người ngoài đội chính rồi dùng “Gán dự bị”. Thủ môn chỉ chơi GK; sai vị trí khác và thể lực thấp có cảnh báo.
4. Đổi sơ đồ hoặc “Trợ lý xếp đội” tạo bản xem trước; bấm **Áp dụng đội hình** để lưu hoặc **Hủy xem trước**. Tab Chiến thuật điều chỉnh cặp công/thủ và mức chủ động. Giao hữu dùng bản sao đội, không tiêu hao. Nghỉ một ngày hồi 30 thể lực, không phát tài nguyên.
5. Tuyển dụng có tối đa 6 ứng viên, làm mới sau 3 trận có thưởng. Mua/bán có xác nhận chi phí/số dư. Tab **Danh mục 500 cầu thủ** có tìm tên không dấu, lọc và phân trang; chỉ đợt tuyển hiện tại mới mua được. Hồ sơ có đủ 12 thuộc tính, trần và so sánh OVR. Bán chỉ được khi vẫn còn >=16 người và >=2 GK.
6. Huấn luyện: chọn thẻ cầu thủ, mục tiêu và xem trước TP/thuộc tính/OVR/chi phí. Mỗi người một lượt mỗi chu kỳ; lượt hướng dẫn miễn phí chỉ nhận một lần. Nâng sân tập tăng TP, không tăng lượt.
7. Từ CLB hoặc Thi đấu, chọn trận rồi kiểm tra màn **Chuẩn bị trận đấu**. Chỉ **Vào trận** mới đăng ký trận chính thức. Bấm **Bắt đầu diễn biến**, xem 1×/2×/4×, tạm dừng hoặc bỏ qua đến giờ nghỉ/kết thúc. Trận tải lại bắt đầu ở trạng thái tạm dừng; seed và tick đã lưu được giữ nguyên. Trong trận chính thức các lệnh quản lý bị khóa.
8. Giờ nghỉ: phòng thay đồ ở phía trên sân/nhật ký. Chọn người rồi gán slot, đổi sơ đồ hoặc chiến thuật; tối đa 3 dự bị đăng ký được vào. **Xác nhận & bắt đầu hiệp 2** lưu kế hoạch một lần. AI theo cùng giới hạn.
9. Fulltime: **Nhận thưởng & tiếp tục** ghi thưởng và tiến trình. Chỉ hiển thị “Đã nhận thưởng & lưu” sau khi ghi thành công. Reload ở fulltime tự thử quyết toán; receipt theo matchId ngăn thưởng lặp. Kết thúc 14 vòng nhận thưởng mùa một lần; chủ động bắt đầu mùa mới. Top 3 mở mức giải tiếp theo, đến tối đa mức 3.
10. Dải hướng dẫn hiện theo màn đang chơi. Có thể bỏ qua và mở lại bằng nút **?** mà không xóa bước đã làm. Trong trận, mở **Tùy chọn theo dõi** để giảm chuyển động hoặc bật âm thanh; **Chỉ nhật ký** thay sân bằng nội dung chữ.

Không có thẻ, chấn thương, việt vị, phạt góc, bù giờ, PvP hay điều khiển trực tiếp cầu thủ. Tỷ số đến từ cơ hội và GOAL, không từ OVR hoặc animation. Âm thanh tổng hợp ngắn mặc định tắt, có nút bật/tắt trong trận; có giảm chuyển động và chỉ đọc nhật ký.

## Lưu và xử lý lỗi

- IndexedDB database `cau-truong-v1`, 3 ô. Tự lưu mỗi command/tick commit thành công. Reload trận chính thức giữ seed, snapshot, thể lực, RNG và log.
- Quản lý bản lưu → Xuất JSON. Để nhập, chọn ô đích, tải tệp <=10 MB, xem trước rồi xác nhận thay thế. Checksum chỉ phát hiện hỏng ngẫu nhiên, không chống gian lận.
- Có mục Xem lại trận từ tệp JSON để xem log engine cũ mà không mô phỏng lại hoặc ghi tiến trình.
- Bản lưu 0.1 vẫn giữ nguyên đội cũ và trận dang dở nhờ danh mục cũ được đóng băng. Đợt tuyển mới sau mỗi 3 trận có thưởng dùng pool 500 người; mùa mới dùng NPC mới. Tạo CLB ở ô trống để dùng đội khởi đầu mới ngay.
- Không nhập schema mới hơn hoặc bản engine/content không tương thích. Schema cũ chưa từng phát hành không có migration; bị từ chối trước ghi. Bản tốt hiện có được giữ nguyên.
- Có một checkpoint trước trận gần nhất. Khôi phục ở Quản lý bản lưu sẽ quay career về thời điểm đó.
- Nhiều tab: một tab được ghi. Tab còn lại chỉ đọc; Chuyển quyền ghi để tiếp tục ở tab đó. Không tiếp tục thao tác trên snapshot cũ sau khi chuyển quyền.
- Khi hết quota: xuất bản JSON hiện có, giải phóng dung lượng trình duyệt rồi thử lại. Không xóa dữ liệu site khi chưa sao lưu; clear site data xóa cả ba ô.
- Khi checksum sai: giữ tệp lỗi để chẩn đoán, chọn ô đó và nhập bản sao tốt. Không tự tạo CLB mới đè lên ô lỗi.

## Kiểm tra và báo cáo tái tạo

```sh
npm run validate       # toàn bộ content, cấu hình, đội NPC và career đầu
npm run typecheck
npm test               # Vitest domain, engine, giao dịch fake-indexeddb
npx playwright install chromium
npm run test:e2e        # browser thật; tự mở/reuse localhost:5173
npm run balance        # 10.000 seed/kịch bản × 2 bên; vài phút CPU
npm run career         # 5 chính sách × 100 trận, snapshot ở trận 30 và 100
npm run report         # tạo Markdown từ đủ báo cáo đúng version
npm run progression    # tối đa 500 trận, kiểm tra mở mức giải cuối + 20 màn
npm run build
```

Linux có thể cần `npx playwright install-deps chromium` nếu máy thiếu thư viện trình duyệt; xem lỗi cụ thể trước khi cài. Không cần backend cho các test. `BALANCE_SEEDS=100 npm run balance` chạy nhanh để debug, **không đạt tiêu chí nghiệm thu 10.000** và sẽ thay file báo cáo; chạy lại lệnh mặc định trước khi dùng báo cáo nghiệm thu.

Kết quả thực lưu trong [docs/reports](docs/reports), với seed/version/snapshot. [Báo cáo cân bằng](docs/BALANCE_REPORT.md) giải thích CI ghép cặp và giới hạn. Screenshot desktop/mobile nằm trong reports; Playwright trace/report được tạo khi chạy và không đưa vào mã nguồn.

`npm audit --omit=dev` đã chạy không có advisory runtime. Trên Node 18, nhánh Vitest 3 còn advisory ở dev dependencies `tinypool` và `@vitest/mocker`; bản sửa hiện có đòi Node 20+. Không chạy Vitest UI server hoặc mở cổng tool ra mạng. Đây là hạn chế công cụ cần xử lý khi nâng môi trường, không phải tuyên bố đã sạch toàn bộ `npm audit`.

## Tài liệu

- [Giao diện B 0.4 và kiểm chứng](docs/UI_REDESIGN.md)
- [Kiến trúc](docs/ARCHITECTURE.md)
- [Schema và phục hồi](docs/SAVE_SCHEMA.md)
- [Thêm cầu thủ/màn](docs/CONTENT_GUIDE.md)
- [Quyết định bổ sung](docs/DECISIONS.md)
- [Trạng thái triển khai](docs/IMPLEMENTATION_STATUS.md)
- [Báo cáo cân bằng và career](docs/BALANCE_REPORT.md)
- [Thiết kế trích xuất đủ 20 mục](docs/DESIGN_EXTRACTED.txt)

Mã nguồn tách domain / engine / application / storage / content / ui; hệ số ở content config có version. Không dùng dịch vụ AI ngoài. Tên cầu thủ theo danh mục được duyệt; CLB giả lập, hình học sân, SVG và âm thanh do dự án tạo.

Danh sách và công thức OVR: [CONTENT_GUIDE](docs/CONTENT_GUIDE.md). Bảng đầy đủ 500 người cùng chỉ số: [player-ratings-v2.csv](docs/content/player-ratings-v2.csv), tái tạo bằng `npm run content`.

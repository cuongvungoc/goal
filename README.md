# Cầu Trường · Football Club Manager

Webgame quản lý bóng đá chơi đơn, giao diện tiếng Việt, dựa trên `docs/Thiet_ke_game_quan_ly_bong_da_v1.docx`. Có vòng chơi tạo CLB → xếp đội → tuyển/tập → thi đấu → nhận thưởng → lưu → tiếp tục; không cần tài khoản, API key hay backend gameplay. Không deploy hoặc công khai.

Bản phát triển **0.2.0**: danh mục **500 cầu thủ thật**, OVR gốc/hiệu dụng, lọc/tìm kiếm và so sánh. Chỉ số do game thiết kế, không phải điểm EA/UEFA. Có đầy đủ màn hình và vòng quản lý; tình trạng nghiệm thu, số đo và giới hạn xem [IMPLEMENTATION_STATUS](docs/IMPLEMENTATION_STATUS.md). Không coi việc build thành công là đã cân bằng hoặc đã thử nghiệm trải nghiệm với người dùng.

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

1. Chọn một trong ba ô lưu, nhập tên CLB và thành lập. Nhận 40.000 tiền, 16 cầu thủ, 3 lượt tập.
2. Vào Đội hình. Chọn radio của cầu thủ, rồi bấm slot trên sân để gán/hoán đổi. Tab, mũi tên, Space và Enter dùng được. Dự bị chọn bằng danh sách 5 ghế. Thủ môn chỉ chơi GK; sai vị trí khác và thể lực thấp có cảnh báo.
3. Chọn sơ đồ, cặp công/thủ và mức chủ động. Giao hữu dùng bản sao đội, không tiêu hao. Nghỉ một ngày hồi 30 thể lực, không phát tài nguyên.
4. Tuyển dụng có tối đa 6 ứng viên, làm mới sau 3 trận có thưởng. Hồ sơ và So sánh hiển thị OVR, đủ 12 chỉ số cùng trần. Sắp xếp đội hình/ứng viên theo OVR; mở “Tra cứu danh mục 500 cầu thủ” để tìm tên không dấu, lọc và phân trang cả những người chưa mở khóa. Bán chỉ được khi vẫn còn >=16 người và >=2 GK.
5. Sân tập cho xem trước TP/thuộc tính/chi phí. Mỗi người một lượt mỗi chu kỳ; lượt hướng dẫn miễn phí chỉ nhận một lần. Nâng sân tập tăng TP, không tăng lượt.
6. Vào Chiến dịch hoặc Giải quốc nội. Xem diễn biến 1×/2×/4×, tạm dừng hoặc tua đến giờ nghỉ/kết thúc. Trong trận chính thức các lệnh quản lý bị khóa.
7. Giờ nghỉ: chọn người rồi gán slot, đổi sơ đồ hoặc chiến thuật; tối đa 3 dự bị đăng ký được vào. Xác nhận một lần để tiếp tục hiệp hai. AI theo cùng giới hạn.
8. Fulltime: quyết toán để ghi thưởng và tiến trình. Reload ở fulltime tự thử quyết toán; receipt theo matchId ngăn thưởng lặp. Kết thúc 14 vòng nhận thưởng mùa một lần; chủ động bắt đầu mùa mới. Top 3 mở mức giải tiếp theo.

Không có thẻ, chấn thương, việt vị, phạt góc, bù giờ, PvP hay điều khiển trực tiếp cầu thủ. Tỷ số đến từ cơ hội và GOAL, không từ OVR hoặc animation. Âm thanh tổng hợp ngắn mặc định tắt, có nút bật/tắt trong trận; có giảm chuyển động và chỉ đọc nhật ký.

## Lưu và xử lý lỗi

- IndexedDB database `cau-truong-v1`, 3 ô. Tự lưu mỗi command/tick commit thành công. Reload trận chính thức giữ seed, snapshot, thể lực, RNG và log.
- Quản lý bản lưu → Xuất JSON. Để nhập, chọn ô đích, tải tệp <=10 MB, xem trước rồi xác nhận thay thế. Checksum chỉ phát hiện hỏng ngẫu nhiên, không chống gian lận.
- Có Đọc replay JSON để xem log engine cũ mà không mô phỏng lại hoặc ghi tiến trình.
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

- [Kiến trúc](docs/ARCHITECTURE.md)
- [Schema và phục hồi](docs/SAVE_SCHEMA.md)
- [Thêm cầu thủ/màn](docs/CONTENT_GUIDE.md)
- [Quyết định bổ sung](docs/DECISIONS.md)
- [Trạng thái triển khai](docs/IMPLEMENTATION_STATUS.md)
- [Báo cáo cân bằng và career](docs/BALANCE_REPORT.md)
- [Thiết kế trích xuất đủ 20 mục](docs/DESIGN_EXTRACTED.txt)

Mã nguồn tách domain / engine / application / storage / content / ui; hệ số ở content config có version. Không dùng dịch vụ AI ngoài. Tên, CLB, hình học sân và âm thanh do dự án tạo.

Danh sách và công thức OVR: [CONTENT_GUIDE](docs/CONTENT_GUIDE.md). Bảng đầy đủ 500 người cùng chỉ số: [player-ratings-v2.csv](docs/content/player-ratings-v2.csv), tái tạo bằng `npm run content`.

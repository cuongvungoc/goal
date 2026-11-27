Bạn là senior full stack engineer và game systems engineer. Hãy trực tiếp xây dựng một webgame quản lý bóng đá chơi đơn lấy cảm hứng từ GOAL Cầu Trường Rực Lửa, dựa trên tài liệu Thiet_ke_game_quan_ly_bong_da_v1.docx tôi cung cấp.

Mục tiêu là một game chạy được, có vòng chơi hoàn chỉnh, được kiểm thử và có hướng dẫn chạy. Hãy triển khai mã nguồn, không dừng ở phân tích, kế hoạch, mockup hay bộ khung.

1. Đọc tài liệu và kiểm tra dự án

- Đọc AGENTS.md nếu có, kiểm tra cây thư mục, git status, môi trường và công cụ sẵn có. Giữ các thay đổi hiện tại của tôi.
- Tìm tài liệu trong file đính kèm hoặc docs/Thiet_ke_game_quan_ly_bong_da_v1.docx. Đọc đủ 20 mục, bao gồm bảng và công thức; có thể dùng công cụ trích xuất DOCX. Nếu không truy cập được, báo chính xác file cần cung cấp, không tự suy diễn đã đọc.
- Tài liệu là nguồn yêu cầu chính. Prompt này quy định cách triển khai và bổ sung ràng buộc kỹ thuật. Không thay công thức cốt lõi bằng một phép random tỷ số hoặc so sánh OVR.
- Lập danh sách yêu cầu ngắn có trạng thái và liên kết tới code/test trong docs/IMPLEMENTATION_STATUS.md. Ghi các điểm còn mơ hồ và quyết định bổ sung vào docs/DECISIONS.md.
- Với chi tiết nhỏ chưa được quy định, chọn phương án đơn giản, nhất quán và ghi lại. Chỉ hỏi khi thiếu thông tin thực sự chặn công việc hoặc cần thay đổi lớn về phạm vi.

2. Phạm vi sản phẩm

Triển khai phiên bản 1.0 theo tài liệu:

- Giao diện tiếng Việt, ưu tiên desktop, chơi với NPC, tiến trình do người chơi điều khiển.
- Tạo CLB; 16 cầu thủ khởi đầu; roster tối đa 22; danh sách trận có 11 đá chính và 5 dự bị.
- 60 mẫu cầu thủ, đủ 12 thuộc tính, vị trí tự nhiên/phụ, thể lực, trần thuộc tính và TP. Phân biệt template với instance.
- Sơ đồ 4-4-2, 4-3-3, 5-4-1; 3 chiến thuật tấn công, 3 phòng ngự, 3 mức chủ động và độ thuần thục.
- Tuyển dụng, bán cầu thủ, huấn luyện, nâng sân tập, tiền, XP và cấp quản lý.
- 20 màn chiến dịch trong 4 khu vực; giải quốc nội gồm 8 CLB, 14 vòng; có kết thúc mùa và bắt đầu mùa mới.
- Giao hữu không tiêu hao; ngày nghỉ hồi phục; 8 bước hướng dẫn có thể bỏ qua.
- Sân thi đấu 2D, nhật ký, thống kê, giờ nghỉ, tối đa 3 lần thay người và thay chiến thuật tại giờ nghỉ; tốc độ 1×, 2×, 4× và bỏ qua đến mốc tiếp theo.
- 3 ô lưu, tự lưu, phục hồi trận dang dở, xuất/nhập JSON và xử lý xung đột nhiều tab.

Chưa làm PvP, đăng nhập, thanh toán, backend gameplay, 3D, điều khiển cầu thủ trực tiếp hoặc các luật bóng đá nằm ngoài phạm vi tài liệu. Không công khai hay deploy dự án nếu tôi chưa yêu cầu.

3. Công nghệ và kiến trúc

- Nếu repository đã có nền tảng phù hợp, tận dụng nó. Nếu trống, mặc định TypeScript strict, React, Vite, Canvas 2D và IndexedDB.
- Dùng Vitest cho domain/engine và Playwright cho các luồng trình duyệt quan trọng nếu môi trường hỗ trợ. Chọn dependency gọn, kiểm tra tương thích và khóa phiên bản bằng lockfile.
- Tách src/domain, src/engine, src/application, src/storage, src/content và src/ui. Công cụ kiểm chứng nằm ở tools.
- Domain và engine độc lập với React, DOM và storage. UI gọi application commands; không trực tiếp sửa tiền, roster hoặc kết quả.
- Engine sinh event log; Canvas phát lại log. Animation và tốc độ render không được quyết định tỷ số.
- Nội dung và hệ số nằm trong dữ liệu/config có version. Không rải magic numbers vào components.
- Chạy localhost trước. Phân biệt rõ không cần backend gameplay với khả năng mở lại game khi mất mạng; chỉ tuyên bố hỗ trợ offline sau khi đã triển khai cache và kiểm chứng.

4. Các luật không được làm sai

- Bám đúng thuộc tính hiệu dụng, trọng số vai trò, ma trận khắc chế, nạp nhịp và ba bước giải quyết cơ hội ở mục 05, 06, 10, 11.
- Engine xử lý 90 tick, nghỉ sau tick 45. Cùng snapshot, seed, phiên bản và lệnh giờ nghỉ phải cho cùng sự kiện và kết quả.
- Dùng xorshift32 đúng tài liệu; giữ rngState và thứ tự rút ổn định. Không dùng Math.random(), Date.now() hay nguồn bất định khác bên trong mô phỏng. Seed được cấp từ bên ngoài và lưu trước khi chạy trận.
- Tỷ số phải được cộng từ GOAL. Không chọn tỷ số trước rồi tạo diễn biến giả. Không nhân lại hệ số vị trí hoặc thể lực đã được áp dụng.
- Giải quyết rõ các trường hợp thiếu ứng viên thị trường, thuộc tính chạm trần, hết tiền, sai vị trí và hết người dự bị. Không tạo dữ liệu vượt luật để lấp lỗi.
- Tách worldDay, rewardedMatchCount, seasonRound và matchTick. Nghỉ ngày không cấp tiền, XP, lượt tập hoặc làm mới thị trường. Giao hữu chạy trên bản sao và không thay đổi career.
- Sau mỗi 3 trận có thưởng mới làm mới thị trường. Phần thưởng thắng màn đầu và thưởng mùa chỉ nhận một lần theo ID.
- Trong trận chính thức khóa tuyển, bán, tập, nâng cấp và nghỉ ngày. Giờ nghỉ chỉ cho điều chỉnh đội hình, thay người và chiến thuật theo luật; AI cũng chịu cùng giới hạn.
- Vòng đời trận là STARTED → HALFTIME → COMPLETED → SETTLED. Mỗi matchId chỉ quyết toán một lần; lặp command không nhân đôi thưởng.
- Quyết toán phải nguyên tử trong IndexedDB: kết quả, tiền, XP, thể lực, tiến trình, lịch, trận NPC và trạng thái settlement nhất quán. Tính toán bất đồng bộ hoàn tất trước khi mở transaction ghi; không để transaction hết hiệu lực khi đang chờ mô phỏng.
- Lưu snapshot, RNG và log để tải lại hoặc bỏ qua không tạo kết quả mới. Import và migration thất bại không được ghi đè save tốt. Checksum phát hiện hỏng dữ liệu, không được mô tả là chống gian lận.

5. Giao diện và nội dung

- Có Tổng quan CLB, Đội hình, Hồ sơ cầu thủ, Tuyển dụng, Huấn luyện, Chiến dịch, Giải quốc nội, Trận đấu, Sau trận và Quản lý bản lưu.
- Làm giao diện quản lý bóng đá rõ ràng: sân ở màn đội hình, bảng chỉ số dễ so sánh, tiền và thể lực dễ tìm, cảnh báo sai vị trí, xem trước chi phí và hiệu quả.
- Chọn đội bằng kéo thả hoặc chọn người rồi gán slot; phải có phương án dùng bàn phím. Cho giảm chuyển động và xem nhật ký dạng chữ.
- Mọi nút xuất hiện phải có chức năng thật, trạng thái vô hiệu hoặc giải thích rõ. Không dùng số liệu trang trí không liên quan đến game state.
- Dùng tên cầu thủ/CLB giả lập và tài nguyên do dự án tạo. Tạo bộ dữ liệu ổn định, có khác biệt vai trò, ưu nhược điểm và khoảng tăng trưởng; không tạo 60 bản sao chỉ đổi tên.
- AI và trợ lý dùng luật xác định, không cần API AI. Không thêm dịch vụ ngoài hoặc khóa API để game mới chạy được.

6. Thứ tự triển khai

Lập kế hoạch ngắn rồi bắt đầu viết code ngay; tiếp tục qua các mốc, không chờ tôi xác nhận từng mốc:

A. Schema, validator, dữ liệu đội mẫu, RNG và một trận chạy được không cần UI.
B. Sân 2D, event log, giờ nghỉ, thay người, thay chiến thuật và kết quả trận.
C. Vòng quản lý hoàn chỉnh: tạo CLB → xếp đội → tuyển/tập → thi đấu → nhận thưởng → lưu → tiếp tục.
D. Đủ nội dung chiến dịch, giải quốc nội, AI, hướng dẫn và các màn hình còn lại.
E. Phục hồi, nhập/xuất, xung đột, kiểm chứng cân bằng, sửa lỗi và hoàn thiện tài liệu chạy.

Chạy kiểm tra thích hợp sau mỗi mốc. Không báo hoàn thành phiên bản 1.0 khi mới có prototype. Nếu thực sự bị giới hạn phiên làm việc, lưu trạng thái thực tế và bước tiếp theo trong IMPLEMENTATION_STATUS.md; không đổi nhãn việc chưa làm thành đã hoàn tất.

7. Kiểm chứng bắt buộc

- Unit/integration test cho RNG, tính xác định, xác suất biên, đội hình hợp lệ, TP/trần, tiền, thưởng một lần và quyết toán nguyên tử.
- Kiểm tra mùa giải đủ 14 vòng, 56 trận; mỗi cặp gặp hai lần và mỗi CLB đá một trận mỗi vòng.
- Kiểm tra tải lại ở đầu trận, giờ nghỉ, fulltime và trước settlement; thay tốc độ hoặc bỏ qua không làm khác kết quả.
- Kiểm tra hết tiền vẫn chơi được; nghỉ và giao hữu không tạo tài nguyên; mua bán không sinh vòng lợi nhuận vô hạn.
- Kiểm tra import/export, save hỏng, schema mới hơn, migration lỗi, quota và nhiều tab.
- Chạy ít nhất 10.000 seed cho từng kịch bản cân bằng ở mục 18. Báo cấu hình, seed, tỷ lệ thắng/hòa/thua, bàn trung bình và khoảng tin cậy; lưu kết quả thực tế. Chỉ chỉnh config sau khi có bằng chứng, ghi lại thay đổi.
- Kiểm tra career 30 và 100 trận để phát hiện bế tắc tiến trình hoặc kinh tế.
- Chạy typecheck, test và production build. Kiểm tra các luồng quan trọng trên trình duyệt, lỗi console và bố cục. Nếu công cụ nào không chạy được, nêu chính xác hạn chế; không khẳng định đã kiểm tra thay cho việc thực hiện.

8. Bàn giao

- Mã nguồn chạy được và lockfile.
- README có yêu cầu môi trường, lệnh cài/chạy/test/build, đường dẫn mở game và cách xử lý dữ liệu lưu.
- Tài liệu ngắn về kiến trúc, schema save, cách thêm cầu thủ/màn, các quyết định bổ sung và tình trạng triển khai.
- Công cụ mô phỏng hàng loạt và báo cáo cân bằng có thể tái tạo.
- Cuối phiên, tóm tắt tính năng đã hoàn thành, các lệnh thực sự đã chạy và kết quả, phần chưa xong và hạn chế còn lại.

Hãy bắt đầu bằng kiểm tra repository và đọc tài liệu, sau đó triển khai trực tiếp.

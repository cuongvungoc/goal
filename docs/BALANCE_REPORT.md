# Báo cáo cân bằng và career thực chạy

Engine **1.0.1**, balance **1.0.0**, content **2.0.0**, PRNG xorshift32. Không chỉnh hệ số cân bằng sau khi đo; giữ nguyên công thức DOCX. Content 2.0.0 dùng danh mục 500 cầu thủ thật và hồ sơ chỉ số do game thiết kế. Engine giữ xếp đội Hungarian và công thức hiện có; OVR chỉ để hiển thị.

## Cấu hình và seed

Lệnh `npm run balance`: **10.000 seed/kịch bản**, seed 1–10000, hai lượt đổi bên cùng seed, **20.000 trận/kịch bản**, 7 kịch bản = **140.000 trận**. Thời gian lần chạy: 448.2 giây. Snapshot hai đội và toàn bộ version ở [balance.json](reports/balance.json); công thức/config tại [config.ts](../src/content/config.ts).

Mỗi đội benchmark bắt đầu từ template có cap đủ cao, đặt chỉ số bằng 42 trong cap, stamina 100, mastery 1, sơ đồ 4-4-2 và xếp đúng vai trò. Không có buff sân nhà. Mỗi trận dùng đúng engine/AI giờ nghỉ như game; không có career training trước trận. Nhóm stronger tăng 10 điểm quan trọng, không vượt cap. Hai nhóm header giữ cùng tiền đạo giỏi đánh đầu, đổi chiến thuật và phòng ngự đối phương để counter của cả hai vẫn trung tính. Tired có stamina 35.

CI95% dùng phân phối chuẩn với phương sai mẫu của **trung bình hai trận trong mỗi cặp seed**, chia n−1. Đơn vị độc lập giả định là seed, không phải 20.000 trận độc lập. Tỷ lệ kẹp [0,1]. Chênh hai bên cũng tính theo cặp seed. CI mô tả dao động mô phỏng, không phải cam kết trải nghiệm hoặc xác suất thắng của mọi đội.

| Kịch bản | Thắng (CI95%) | Hòa (CI95%) | Thua (CI95%) | Tổng bàn/trận (CI95%) |
|---|---|---|---|---|
| equal | 35.18% (34.73%–35.63%) | 29.64% (28.74%–30.54%) | 35.18% (34.73%–35.63%) | 2.182 (2.155–2.208) |
| stronger-10 | 52.35% (51.37%–53.33%) | 28.62% (27.73%–29.51%) | 19.03% (18.26%–19.80%) | 2.103 (2.077–2.130) |
| counter-favorable | 34.87% (33.94%–35.80%) | 30.42% (29.52%–31.32%) | 34.71% (33.78%–35.64%) | 2.195 (2.168–2.222) |
| counter-unfavorable | 30.32% (29.42%–31.22%) | 31.49% (30.58%–32.40%) | 38.19% (37.24%–39.14%) | 2.051 (2.025–2.077) |
| header-wings | 37.81% (37.21%–38.42%) | 29.68% (28.92%–30.44%) | 32.51% (31.92%–33.09%) | 2.265 (2.239–2.291) |
| header-possession | 34.29% (33.70%–34.88%) | 30.44% (29.65%–31.22%) | 35.27% (34.68%–35.87%) | 2.157 (2.131–2.183) |
| tired | 20.57% (19.78%–21.36%) | 29.15% (28.26%–30.04%) | 50.28% (49.30%–51.26%) | 2.098 (2.072–2.125) |

Hai đội bằng nhau: tỷ lệ thắng đội A khi ở bên 0 **34.98%**, bên 1 **35.38%**, chênh **0.40 điểm phần trăm** (mục tiêu <=3). CI95% chênh có dấu: -2.04%–1.24%.

## Cổng kiểm chứng

- ĐẠT: equalGoals.
- ĐẠT: equalSideGap.
- ĐẠT: strongerTrend.
- ĐẠT: counterTrend.
- ĐẠT: headerTrend.
- ĐẠT: fatigueTrend.

Khắc chế thuận có lợi theo xu hướng so với nghịch. Nhịp tạo cơ hội theo ngưỡng 100 nên không bảo đảm tăng +0,08 luôn cho thêm một cơ hội ở mọi cấu hình; không suy diễn ưu thế trong từng trận.

## Career 30 / 100 trận

Lệnh `npm run career`, 5 chính sách, seed `100000 + game * 7919`, cùng engine/config. Validate career sau từng trận; không cấp tài nguyên ngoài luật. Các chính sách thiên về luyện và tuyển có thể chi thiếu hiệu quả; đây là phép đo bế tắc/kinh tế, không tối ưu kết quả.

| Chính sách | Tiền trận 30 | Màn thắng / 20 ở 30 | Tiền trận 100 | Màn thắng / 20 ở 100 |
|---|---:|---:|---:|---:|
| save-only | 79.000 | 10 | 123.400 | 17 |
| training | 35.600 | 10 | 19.700 | 18 |
| recruiting | 23.780 | 7 | 20.140 | 16 |
| balanced | 12.380 | 7 | 980 | 14 |
| planned | 12.660 | 7 | 660 | 14 |

Không có bế tắc command hay số dư âm trong 500 trận career này. Hết tiền vẫn có nghỉ/giao hữu/trận có thưởng miễn phí; unit/E2E kiểm tra riêng không phát tài nguyên từ nghỉ hoặc giao hữu. Không phải mọi chính sách hoàn thành bản đồ trong 100 trận. Traces đầy đủ: [career.json](reports/career.json).

## Hành trình mở mức giải cuối

Lệnh `npm run progression`, seed `0x12340000 + game * 7919`. Chính sách dùng đúng thông tin công khai: nghỉ miễn phí, khắc chế biết trước, mua khi tăng điểm vai trò, tập theo ngân sách; không đọc RNG tương lai, không sửa tiền/attrs ngoài command.

Đã thắng đủ 20 màn và mở mức giải 3 ở trận **203**. Kết thúc còn **29.960 tiền**, cấp quản lý 20. [Trace](reports/progression.json) lưu từng trận/mùa. Một seed series chứng minh một hành trình có thể thực hiện, không chứng minh mọi người chơi đều đạt hoặc thời lượng 10–20 phút/phiên.

## Giới hạn và bước tiếp

Chưa playtest người dùng 15/30 phút; chưa đo độ hấp dẫn hoặc thời lượng grind trên nhiều policy/seed series. Chưa kiểm tra Safari/Firefox. Chưa có service worker/cache để cam kết mở trang offline. Dev tools Vitest 3 còn advisory phụ thuộc trên Node 18; runtime audit sạch. Vì vậy giữ nhãn phát triển 0.2, chưa tự công nhận phát hành 1.0. Các chức năng và kiểm tra cụ thể xem [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md).

File balance-initial/preassignment và thư mục reports/v0.1.0 là bằng chứng lịch sử, không dùng thay kết quả hiện tại. Không chỉnh hệ số để ép đạt một seed cụ thể.

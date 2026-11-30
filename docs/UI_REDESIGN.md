# Phương án B — Bóng đá hoạt hình, 0.4.0

Triển khai theo phương án người dùng duyệt ngày 30/11/2026. Mục tiêu: một CLB hoạt hình ấm áp, nhân vật dễ nhận diện và diễn biến sân cỏ sinh động, trong khi các quyết định quản lý vẫn rõ ràng. [Quy chuẩn](../design-system/cau-truong/MASTER.md).

## Nhánh và phạm vi

- A được bảo toàn tại `feature/ui-a-night-stadium`, commit `830c1cf` (UI 0.3.0 và ảnh nghiệm thu A).
- B được tạo trực tiếp từ `master`, commit nền `f9f9607`. Tái sử dụng các thành phần luồng quản lý và kiểm thử chung ở mức source rồi phát triển bộ hình ảnh/renderer riêng; không thay lịch sử nhánh A hoặc master.
- `.agents/` do người dùng thêm vẫn giữ nguyên, không đưa vào commit giao diện.
- Không đổi src/domain, engine, application, storage hoặc content. Engine 1.0.1, balance 1.0.0, content 2.0.0, schema 1; giữ 500 cầu thủ, chỉ số/OVR và tương thích save 0.1.

## Hình ảnh và màn hình đã triển khai

| Thành phần | Hành vi thực tế | Source |
|---|---|---|
| Ngôn ngữ hình ảnh | Nền kem, xanh sân cỏ, cảnh trời sáng, viền xanh đậm, góc bo và bóng nhẹ. System font tiếng Việt, SVG/Canvas cục bộ. | [tokens](../src/ui/tokens.css), [layout](../src/ui/styles.css), [cartoon](../src/ui/cartoon.css) |
| Nhân vật | Ghép lớp da/tóc/chi tiết/áo/số, ngoại hình cố định theo templateId, dùng chung giữa profile/tuyển/tập/đội hình; home xanh lá, away xanh dương, GK vàng. Chân dung là minh họa, không phải mô phỏng chính xác người thật. | [appearance](../src/ui/appearance.ts), [PlayerAvatar](../src/ui/PlayerAvatar.tsx) |
| CLB | Khuôn viên, trợ lý hoạt hình, trận tiếp theo/tiếp tục trận dở; nút phòng thay đồ/sân tập/sân vận động thực sự điều hướng. Các thông số và lời khuyên đọc career. | [ClubHub](../src/ui/ClubHub.tsx), [ClubArt](../src/ui/ClubArt.tsx) |
| Đội hình/hồ sơ | 11 nhân vật trên sân, 5 ghế dự bị, inspector OVR/thuộc tính. Kéo thả hoặc radio + Tab/Space/Enter; xem trước đổi sơ đồ/trợ lý và áp dụng/hủy; so sánh 12 attrs/cap. | [SquadView](../src/ui/SquadView.tsx), [Profile](../src/ui/shared.tsx) |
| Tuyển dụng | Thẻ chân dung, OVR/điểm mạnh/giá, so với người cùng vai trò, xác nhận mua/bán; tra cứu 500 người có lọc/phân trang. | [RecruitmentView](../src/ui/RecruitmentView.tsx), [catalog](../src/ui/PlayerCatalog.tsx) |
| Huấn luyện | Chọn người/bài tập, xem TP/thuộc tính/OVR trước khi trả phí. Nhân vật vui khi trained đã được lưu. Sân tập có cảnh dụng cụ và cấp nâng thực tế. | [TrainingView](../src/ui/TrainingView.tsx) |
| Chiến dịch/giải | Bốn vùng cảnh quan, đường nối các màn, khóa/thắng/thưởng từ state; huy hiệu CLB, bảng/lịch/lịch sử mùa và trận kế tiếp. | [CampaignView](../src/ui/CampaignView.tsx), [LeagueView](../src/ui/LeagueView.tsx) |
| Chuẩn bị/trận | Lobby chưa ghi career; Vào trận mới BEGIN. Sân top-down có 22 nhân vật; chuyền/sút/chạy/cứu thua/ăn mừng minh họa actor và event thực. | [MatchLobby](../src/ui/MatchLobby.tsx), [Pitch](../src/ui/Pitch.tsx), [drawCharacter](../src/ui/drawCharacter.ts) |
| Giờ nghỉ/sau trận | Cảnh tủ áo, thay tối đa 3 người đã đăng ký, xác nhận hiệp hai; đội bóng biểu cảm theo tỷ số thật. Tiền/XP hiện từ settlement receipt sau commit. | [MatchView](../src/ui/MatchView.tsx) |
| Hướng dẫn/lưu | 4 nhóm chính, hướng dẫn theo ngữ cảnh mở lại, xác nhận tài chính/khôi phục, focus trap và Escape; 3 ô, import/export và xử lý nhiều tab vẫn hoạt động. | [App](../src/ui/App.tsx), [TutorialGuide](../src/ui/TutorialGuide.tsx) |

## Ranh giới mô phỏng

Appearance dùng hash ID chỉ trong UI, không gọi PRNG engine hoặc sửa snapshot. Chuyển động chỉ minh họa event log, không phải dữ liệu tracking/vật lý cầu thủ. Renderer dùng performance.now/requestAnimationFrame chỉ để nội suy hình; không gọi command. Tắt chuyển động thì vẽ khung tĩnh, chế độ chỉ nhật ký bỏ canvas. Tốc độ/phát/bỏ qua tiếp tục gọi application commands cũ. Kế hoạch đội hình/giờ nghỉ chưa xác nhận chỉ ở UI; seed/tick/RNG/log đã commit phục hồi như cũ.

Báo cáo 140.000 trận, career và progression giữ kết quả thực phiên nội dung 0.2, cùng engine/content hiện tại; đợt UI không chạy lại các mô phỏng đó hoặc điều chỉnh hệ số.

## Kiểm chứng

Báo cáo thực chạy: [ui-b-validation.json](reports/ui-b-validation.json). Các lệnh và kết quả cuối ghi tại [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md). Bộ E2E bao gồm:

- Vòng quản lý, reload đầu trận/giờ nghỉ/fulltime, settlement một lần, JSON hỏng không đè save, nhập fixture 0.1.
- Chơi hết 14 vòng/56 fixture, mở mùa mới, chuyển quyền giữa hai tab.
- Lobby không ghi career, tick 0 tạm dừng, cùng snapshot/seed cho toàn bộ MatchSession giống nhau khi chạy 1× và 4×/bỏ qua.
- Xem trước/apply/hủy đội hình, kéo thả/phím, cấm GK sai vai trò, bench trong viewport 1440×900.
- Nhân vật giữa các màn và reload giữ cùng ngoại hình; expression sau tập chỉ đổi theo trained đã lưu; canvas giảm chuyển động giữ nguyên pixel/state khi chờ; biểu cảm sau trận khớp score.
- Responsive 375/390/768/844/1280/1440 px, portrait/landscape được kiểm tra trong các luồng; đối chiếu tương phản body, CTA và chữ phụ trợ lý >=4,5:1. Không coi đây là chứng nhận WCAG toàn game.

Ảnh thực: [CLB](reports/browser-dashboard.png), [đội hình](reports/browser-squad-ovr.png), [tuyển dụng](reports/browser-cartoon-recruitment.png), [huấn luyện](reports/browser-training.png), [chiến dịch](reports/browser-campaign.png), [trận](reports/browser-match.png), [sau trận](reports/browser-cartoon-result.png), [mobile](reports/browser-mobile.png), [giờ nghỉ mobile](reports/browser-mobile-halftime.png).

Chưa playtest người dùng, Safari/Firefox hoặc trình đọc màn hình thực tế. Nhân vật là bộ ghép lớp minh họa; không có 500 chân dung vẽ riêng giống người thật. Chưa có cache offline. Đây là bản phát triển 0.4.0, chưa tự gắn nhãn phát hành 1.0.

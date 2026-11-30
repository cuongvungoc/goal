# UI/UX 0.3 — Sân vận động ban đêm

Triển khai ngày 30/11/2026 theo phương án người dùng duyệt. Nền than xanh, sân cỏ xanh, hành động xanh sáng, điểm nhấn vàng; system font và SVG/Canvas do dự án tạo. Không tải ảnh/font, thêm dịch vụ hoặc dependency runtime. [Quy chuẩn thiết kế](../design-system/cau-truong/MASTER.md), [tokens](../src/ui/tokens.css).

## Luồng và màn hình

| Màn | Thay đổi thực tế | Code |
|---|---|---|
| Điều hướng | 4 nhóm CLB / Đội bóng / Tuyển dụng / Thi đấu, tab phụ; mobile có 4 nút dưới. Thanh trên giữ ngày, tiền, lượt tập, trạng thái lưu và sổ tay. Bản lưu mở từ trạng thái lưu hoặc menu hệ thống. | [App](../src/ui/App.tsx), [navigation](../src/ui/navigation.ts) |
| Tổng quan CLB | Trận tiếp theo hoặc tiếp tục trận dở là hành động chính. Trợ lý dựa trên thể lực/vị trí/lượt tập thật. Có tiến trình chiến dịch, giải, cấp quản lý và sân thu nhỏ. | [ClubHub](../src/ui/ClubHub.tsx) |
| Đội hình | Danh sách, sân, ghế dự bị và người đang chọn cùng màn desktop. Kéo thả hoặc radio + gán slot bằng bàn phím. Đổi sơ đồ/trợ lý có xem trước và áp dụng/hủy. Tab chiến thuật, cảnh báo vị trí, hồ sơ 12 thuộc tính và so sánh. | [SquadView](../src/ui/SquadView.tsx), [Profile](../src/ui/shared.tsx), [Pitch](../src/ui/Pitch.tsx) |
| Tuyển dụng | Thẻ 6 ứng viên hiện tại, giá/OVR/trần/đối chiếu người cùng vai trò; mua có xác nhận. Danh mục 500 tách riêng, giữ bộ lọc khi đóng hồ sơ hoặc quay lại trong phiên. | [RecruitmentView](../src/ui/RecruitmentView.tsx), [catalog](../src/ui/PlayerCatalog.tsx) |
| Huấn luyện | Chọn thẻ người tập, gợi ý thuộc tính theo vai trò, xem chi phí/TP/trần/OVR sau tập; lượt tập miễn phí và nâng sân có nội dung riêng. | [TrainingView](../src/ui/TrainingView.tsx) |
| Chiến dịch | 4 vùng với bản đồ SVG, các màn có khóa/đã thắng/thưởng thật và do thám. | [CampaignView](../src/ui/CampaignView.tsx) |
| Giải quốc nội | Trận kế tiếp, thứ hạng/điểm/hiệu số, bảng/lịch/lịch sử; bắt đầu mùa mới theo mức đã mở. | [LeagueView](../src/ui/LeagueView.tsx) |
| Chuẩn bị trận | Xem đối thủ, thể lực, đội đăng ký, cảnh báo vị trí; quay lại xếp đội hoặc hủy. Chỉ Vào trận mới cấp seed và BEGIN. | [MatchLobby](../src/ui/MatchLobby.tsx) |
| Trận/giờ nghỉ/sau trận | Phát chủ động, sân áo đấu, điểm nhấn bàn thắng từ event. Nổi bật/thống kê/nhật ký đầy đủ. Phòng thay đồ ở trên sân; mobile giữ nút xác nhận phía trên điều hướng. Thưởng hiển thị sau receipt đã lưu. | [MatchView](../src/ui/MatchView.tsx) |
| Hướng dẫn/bản lưu | Hướng dẫn theo ngữ cảnh, bỏ qua và mở lại không reset bước. Hộp giao dịch/khôi phục/import có xác nhận, focus trap, Escape và trả focus. Bản lưu hiển thị thời điểm lưu bằng tiếng Việt. | [TutorialGuide](../src/ui/TutorialGuide.tsx), [App](../src/ui/App.tsx) |

## Giới hạn thay đổi

Đợt này chỉ đổi UI, tài liệu, test trình duyệt và version ứng dụng 0.3.0. Giữ nguyên domain, engine 1.0.1, balance 1.0.0, content 2.0.0, schema 1, database và commands. Không dùng OVR để quyết định tỷ số, không thay tiền/thưởng/TP/counter. Preview và lobby chưa xác nhận chỉ ở bộ nhớ UI. Tốc độ/giảm chuyển động lưu trong sessionStorage, không đổi career. Bộ lọc danh mục giữ trong phiên App; không cam kết giữ qua reload.

Giữ tương thích save 0.1 qua 60 template cũ; kiểm chứng bằng fixture thật. Trận chính thức tải lại ở đúng tick/RNG/log đã commit và tạm dừng phát. Giao hữu vẫn là bản sao tạm. Báo cáo cân bằng 140.000 trận và career của phiên nội dung 0.2 được giữ vì không đổi đầu vào hoặc thuật toán; không ghi là đã chạy lại mô phỏng trong đợt UI.

## Kiểm chứng thực chạy

- `npm run typecheck`, `npm test`: TypeScript strict và 43 unit/integration test ở 6 file.
- `npm run validate`: 500 mẫu thật, 60 mẫu cũ tương thích, 20 thử thách, 3×7 NPC và career/config hợp lệ.
- `npm run build`: production build Vite; không cần backend hoặc tài nguyên mạng ngoài.
- `npm run test:e2e`: **11 test Chromium pass**, không console.error/pageerror trong các luồng đã chạy. Test ở [game.spec.ts](../tests/e2e/game.spec.ts).

| Nhóm kiểm tra browser | Bằng chứng |
|---|---|
| Vòng quản lý, reload, giờ nghỉ, settlement, export/import | Chơi một career và so snapshot trước/sau; reload fulltime không nhận thưởng lặp; import JSON hỏng không đè save |
| Mùa và nhiều tab | Chơi đủ 14 vòng, kiểm 56 fixture rồi mở mùa mới; chuyển quyền giữa hai tab, reload giữ quyền |
| Lobby và tốc độ | Vào lobby/hủy không đổi career; tick 0 chờ người chơi. Xuất cùng snapshot rồi chạy 1× và 4×/bỏ qua, so toàn bộ MatchSession bằng nhau |
| Đội hình và hồ sơ | Preview chưa ghi; hủy/apply đúng; kéo dự bị vào sân, gán bằng phím, cấm GK sai vị trí; ghế dự bị nằm trong viewport desktop 1440×900; so sánh hồ sơ |
| Giao dịch, khôi phục, save cũ | Hủy mua không đổi save, focus vòng trong dialog, mua tăng roster/giảm tiền; khôi phục sau xác nhận khớp checkpoint; nhập fixture 0.1 và xem đội cũ/trận tick 0 |
| Mobile và hướng dẫn | 390×844, giảm chuyển động theo thiết lập hệ thống; nút hiệp hai nằm trên thanh dưới. Bỏ qua/mở lại sổ tay giữ QUEST; lọc Haaland không mất khi đóng hồ sơ/chuyển màn |
| Responsive và tương phản | Không tràn ngang các màn quản lý ở 390/768/1280 px; bố cục desktop 1440 px. Đo tương phản body, CTA chính và chữ phụ trợ lý >=4,5:1; đây là kiểm tra các thành phần đó, không phải chứng nhận WCAG toàn ứng dụng |

Ảnh thực từ browser: [Tổng quan](reports/browser-dashboard.png), [đội hình](reports/browser-squad-ovr.png), [danh mục](reports/browser-catalog-ovr.png), [huấn luyện](reports/browser-training.png), [chiến dịch](reports/browser-campaign.png), [chuẩn bị trận](reports/browser-preflight.png), [trận](reports/browser-match.png), [giải](reports/browser-league.png), [bản lưu](reports/browser-saves.png), [mobile](reports/browser-mobile.png), [giờ nghỉ mobile](reports/browser-mobile-halftime.png).

Chưa thử Safari/Firefox, trình đọc màn hình thực tế hoặc playtest người dùng 15/30 phút. Chưa có cache offline. Đây là bản phát triển 0.3; chưa tự gắn nhãn phát hành 1.0. Hướng dẫn chạy và các giới hạn công cụ giữ tại [README](../README.md) và [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md).

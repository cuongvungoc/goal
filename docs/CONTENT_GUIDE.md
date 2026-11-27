# Thêm nội dung

## Danh mục 500 cầu thủ

Content **2.0.0** thay danh mục 60 tên giả theo yêu cầu mới đã được duyệt. Danh sách gốc giữ nguyên tại [players-approved.csv](content/players-approved.csv): 20 nhóm CLB nguồn ×25 người, đủ 500 tên duy nhất. [player-catalog.json](../src/content/player-catalog.json) là dữ liệu được sử dụng trong game, với ID ổn định `real-0001`…`real-0500`, tên Unicode, mã quốc tịch UEFA, CLB/URL nguồn, vị trí, dải sức mạnh, tăng trưởng và phong cách. Không gọi API khi chạy game.

Nguồn là ảnh chụp danh sách đã duyệt ngày 27/11/2026. `sourceClub` là thông tin trên trang nguồn, không phải cơ chế đồng bộ chuyển nhượng. Không sử dụng ảnh chân dung hoặc logo ngoài. Vị trí đầu tiên là tự nhiên, các vị trí tiếp theo là vị trí phụ quy đổi cho 11 vai trò game; CM bao gồm tiền vệ tấn công vì game chưa có CAM. Đây là cách gán vị trí để chơi, không phải danh sách vị trí chính thức được UEFA cung cấp đầy đủ.

Nhóm GK/DEF/MID/FWD được tính theo vị trí tự nhiên. Nhãn UEFA gốc chỉ là metadata: Davies → LB, Heaven/Estève → CB, Altimira → CDM, Fermín López/Gabriel Veiga → CM. Sau chuẩn hóa có **60 GK /165 DEF /153 MID /122 FWD**. Ví dụ nguồn bổ sung: [Xavi Espart](https://www.fcbarcelona.com/en/football/first-team/players/141001/xavi-espart), [Kauã Prates](https://www.bvb.de/de/en/teams/football/player/kaua-prates.html), [Filippo Mane](https://www.bvb.de/de/de/mannschaften/fussball/spieler/filippo-mane.html), [Micael Sanhá](https://www.sporting.pt/pt/futebol/equipa-b/plantel/micael-elias-silvestre-sanha).

[players.ts](../src/content/players.ts) tạo 12 base attrs/caps từ dữ liệu này, hồ sơ vai trò và hash cố định theo ID/thuộc tính. Không dùng RNG trận, thời gian hoặc tên để sinh lại chỉ số. Tên, nguồn và thứ tự bảng không quyết định phong cách. Có 12 phong cách như phản xạ, bắt chắc, đọc tình huống, thu hồi, kiến tạo, tốc độ, không chiến. Trần mỗi thuộc tính lớn hơn base và không vượt 98. Chỉ số/cấp/giá/tăng trưởng **do game thiết kế**, không phải thống kê thực tế hoặc điểm EA/UEFA.

Các cấp mở 1/3/5/8 lần lượt có 80/104/270/46 mẫu, OVR gốc hiện tại lần lượt 31–41 /44–58 /55–76 /73–82. Thang điểm giữ tương quan với luật và kinh tế hiện có; không nâng tất cả ngôi sao lên 90–99. Tiền ban đầu, thưởng, phí tập và tỷ lệ bán .6 giữ theo config. CLB mới dùng 16 người trẻ, đủ 2 GK /5 DEF /5 MID /4 FWD, trong đó 3 trung vệ để dùng 5-4-1. Test cả ba sơ đồ có thể xếp đội khởi đầu với hệ số vị trí ít nhất .9. Cầu thủ sai vị trí vẫn chịu hệ số, không sửa thuộc tính để che cảnh báo.

`instance(templateId, playerId)` sao chép attrs, stamina=100, TP=0. Không chia sẻ reference giữa CLB/NPC. Muốn thêm người: thêm ID mới và metadata rõ ràng vào JSON, cập nhật danh sách được duyệt, validator số lượng và test. Không đổi ID theo vị trí dòng, không sửa mẫu đã phát hành mà chưa có chiến lược tương thích.

Chạy `npm run content` để tái tạo [player-ratings-v2.csv](content/player-ratings-v2.csv) (đủ OVR, giá, vị trí, 12 base +12 cap) và [summary-v2.json](content/summary-v2.json). Các tệp xuất là kết quả suy ra; sửa JSON/config nguồn rồi tái tạo.

## OVR

[overall.ts](../src/domain/overall.ts), trọng số hiển thị **1.0.0** trong [overall-config.ts](../src/content/overall-config.ts). OVR dùng thuộc tính hiện tại, tính theo vị trí tự nhiên rồi làm tròn một lần; không lưu thêm field vào instance/save. Huấn luyện tự phản ánh vào OVR. Tăng nhỏ có thể chưa đổi số nguyên sau làm tròn.

A và D là trọng số công/thủ của vai trò trong config, tính trên attrs gốc. N = .65 dứt điểm +.20 chọn vị trí +.15 tốc độ. H = .60 đánh đầu +.25 sức mạnh +.15 chọn vị trí.

| Vai trò | OVR chưa làm tròn |
|---|---|
| GK | .545 phản xạ +.305 bắt bóng +.15 bóng bổng |
| CB | D |
| LB / RB / CDM | .70 D +.30 A |
| CM | .50 A +.50 D |
| LM / RM | .70 A +.30 D |
| ST | .50 A +.35 N +.15 H |
| LW / RW | .60 A +.16 rê bóng +.14 tốc độ +.10 chuyền |

OVR hiệu dụng = OVR chưa làm tròn **tính theo vai trò đang xếp** × hệ số vị trí × (.7 +.3 × stamina/100), sau đó mới làm tròn. OVR gốc không đổi khi xuống thể lực. Bảng đội hình ghi rõ vai trò dùng cho hiệu dụng; sân ghi hiệu dụng của từng slot; hồ sơ ghi hiệu dụng ở vị trí tự nhiên. Engine không import module OVR, không so OVR để quyết định kết quả. Xếp tự động vẫn dùng A+D/khả năng cứu thua theo luật.

## Tương thích bản lưu 0.1

Schema vẫn là 1, cấu trúc instance không đổi. [legacy-players.ts](../src/content/legacy-players.ts) đóng băng 60 mẫu cũ, chỉ để resolve template của save/market/snapshot đã tồn tại. Chúng không thuộc `TEMPLATES` 500 người và không được chọn khi làm mới thị trường. `TEMPLATE_BY_ID` tra cả hai danh mục. Không thay tên, cap, giá, attrs đã tập, seed hoặc RNG của save cũ.

Trận content 1.0.1 được tiếp tục với engine 1.0.1, balance 1.0.0, xorshift32 và roster toàn ID cũ; trận mới mang content 2.0.0. Cổng hỗ trợ chung nằm ở [match-version.ts](../src/domain/match-version.ts). Các phiên bản khác tiếp tục bị từ chối trước ghi; replay chỉ đọc vẫn dùng được. Đây là tương thích nội dung, không phải migration schema hoặc tạo lại trận.

Sau mỗi 3 trận có thưởng, thị trường cũ chuyển sang pool mới theo luật. NPC đang trong mùa giữ nguyên; mùa mới dùng nội dung mới. Muốn toàn bộ đội khởi đầu là người thật ngay, tạo CLB ở ô trống. [legacy-content.test.ts](../tests/legacy-content.test.ts) dùng fixture được tạo từ commit `afad88b`, đối chiếu hash đầu trận/giờ nghỉ/fulltime/quyết toán, kiểm tra import không ghi đè khi phiên bản sai.

## Màn chiến dịch / NPC

[opponents.ts](../src/content/opponents.ts) giữ 20 màn, 4 khu và cấu hình chiến thuật/mức sức mạnh đã có. NPC mới dùng 16 danh tính thật với vai trò được chọn rõ ràng, tạo attrs theo hình dạng template quanh sức mạnh mục tiêu rồi kẹp vào cap. Hồ sơ NPC hiển thị attrs thực tế; giá và OVR không quyết định sức mạnh màn. Không scale đối thủ theo cấp người chơi.

Thay target phải chạy validator và mô phỏng. Claimed key `campaign:{nodeId}:first-win` phải ổn định. NPC giải giữ roster trong mùa; không sửa fixture có kết quả để chạy lại. Tạo mùa mới bằng lịch vòng tròn hai lượt.

## Kiểm tra sau chỉnh sửa

```sh
npm run content
npm run validate
npm run typecheck
npm test
npm run balance
npm run career
npm run progression
npm run report
npm run build
npm run test:e2e
```

Tăng content/balance/engine version đúng phạm vi, ghi quyết định và số đo thực tế. Báo cáo version cũ lưu ở `docs/reports/v0.1.0/`, không dùng để thay báo cáo nội dung mới.

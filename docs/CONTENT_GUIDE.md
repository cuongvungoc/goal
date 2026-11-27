# Thêm nội dung

## Cầu thủ

[players.ts](../src/content/players.ts) tạo 60 template ổn định từ danh sách tên, positionSets và quy tắc tĩnh. `PlayerTemplate` phải có ID duy nhất, group, vị trí tự nhiên đầu tiên và vị trí phụ, đủ 12 `baseAttrs` và `caps`, unlockLevel, buyPrice và style. Không tạo lại template trong UI.

Muốn thêm template thủ công, thêm record vào bộ dữ liệu và cập nhật điều kiện số lượng validator tương ứng phiên bản nội dung mới. Mọi base phải nguyên trong [1, cap], cap <=100; keeper không được dùng ngoài GK. Giá bán luôn floor(giá tuyển cố định × .6), không dựa vào attrs đã tập.

`instance(templateId, playerId)` sao chép attrs, khởi tạo stamina=100, TP=0. Không chia sẻ reference attrs giữa CLB/NPC. Thay content đang có save cần version/migration được kiểm thử; không sửa template cũ bất chợt.

## Màn chiến dịch / NPC

[opponents.ts](../src/content/opponents.ts) chứa 20 node với ID 1–20, region 0–3, tên, target strength, attack/defense. Mỗi khu 5 màn. `campaignOpponent` tạo roster độc lập; thuật toán tạo nội dung kẹp mọi attrs vào cap tương ứng.

Thay target phải chạy validator và mô phỏng, không dùng managerLevel để đổi sức mạnh màn. Điều kiện mở nằm ở `canPlayNode`: màn trước đã thắng và cấp yêu cầu của khu. Claimed key `campaign:{nodeId}:first-win` phải ổn định qua lần tải và import.

NPC giải giữ tên và roster cố định trong mùa, chỉ đổi thể lực bởi thi đấu/hồi phục. Tạo mùa mới bằng schedule vòng tròn hai lượt. Không sửa fixture đang có kết quả để chạy lại NPC.

## Kiểm tra sau chỉnh sửa

```sh
npm run validate
npm run typecheck
npm test
npm run balance
npm run career
npm run progression
npm run build
npm run test:e2e
```

Tăng `content`, `balance` hoặc `engine` version đúng phạm vi thay đổi và ghi quyết định/kết quả. Cần giữ implementation status trung thực nếu mục tiêu cân bằng chưa đạt.

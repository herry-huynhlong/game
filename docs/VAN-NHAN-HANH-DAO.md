# Vạn Nhân Hành Đạo

## Nguyên nhân

`MeditationSpots.reserve` từng chọn vị trí hiện tại với `free: true` khi hết chỗ. Nhánh này chỉ xét gián đoạn và yêu thú. Trong bản cũ, lúc 08:00 ngày 3, `population:v1:independent_cultivator:09` chuyển từ `travel` sang `cultivate` và ngồi ở `(2150.23, 2219.12)` cạnh cổng Tây. Đích cuối trùng vị trí đang đứng, waypoint rỗng và không có lỗi tìm đường. Đây là một lần chọn sai nơi đả tọa.

Một trường hợp khác là `population:v1:independent_cultivator:23` lúc 00:00 ngày 3 ở cổng Nam. NPC đổi từ `socialize` sang đi về nghỉ, có đích `(4070, 2715)` và đã đứng 8.000 ms theo đồng hồ mô phỏng. Hành vi này thuộc nhóm di chuyển chậm hoặc bị cản. NPC làm nhiệm vụ canh gác và người đi qua vùng cổng được ghi riêng trong dữ liệu thô.

Trước đây, nhánh hồi phục sau khi bỏ tuyến còn có thể lấy vị trí đang đứng làm chỗ nghỉ. Bộ điều phối cổng cũng dựa vào phía của đích đến và khoảng cách. Cách đó có thể nhận nhầm một NPC sắp rẽ ngang thành NPC cần qua cổng.

## Cách hoạt động

- `NpcTrafficZones` lấy hành lang từ sổ đăng ký lối qua cổng/cầu, các lớp đường hiện dùng, mốc cửa công trình, điểm chuyển vùng và vị trí linh mạch Tiled. Vùng này dùng khi chọn nơi dừng của AI. Lực cản, sơ đồ bản đồ và quyền làm việc của vệ binh, thương nhân, khoáng công vẫn do các hệ thống hiện hữu xử lý.
- Chỗ tu luyện tự động được chấm theo linh khí, cự ly, mật độ, khoảng đệm với đường, ký ức địa lý và quyền dùng điểm tu luyện trong tông. NPC xét vùng đất cạnh mình, chỗ từng dùng, nhà hoặc vị trí đã biết gần đó. Chỗ giữ cách nhau tối thiểu 38 px. Vị trí chờ cũng đi qua bộ lọc giao thông và an toàn.
- Giữ chỗ tự động là dữ liệu phiên chạy. Khi load, chỗ cũ được kiểm tra lại từ tiến trình hiện có. NPC thu công, nhập thân, chuyển tầng, bay, đổi hành động hoặc mất hiệu lực sẽ nhả chỗ. Đả tọa nhập thân vẫn dùng điều kiện mặt đất và gián đoạn hiện hữu.
- Bộ điều phối cổng đối chiếu tuyến đang đi với trục cổng. Điểm chờ, điểm sang làn và vị trí nhường đường là waypoint. Khi đi hết waypoint, NPC tiếp tục về đích công việc. Hồi phục dùng giới hạn thời gian, chọn chỗ nhường gần và chạy lại đường bằng bộ tìm đường hiện tại.
- Mở **Cư dân · AI** từ menu debug và chọn một cư dân để xem đích cuối, waypoint, lần đổi mục tiêu, mật độ, lý do chọn chỗ đả tọa, giữ chỗ và lỗi tìm đường. **F4** bật/tắt lớp đường, vùng ưu tiên và các điểm giữ chỗ trong WorldScene. Lớp hiển thị mặc định tắt.

## Chạy lại kiểm thử

```powershell
npm run build
npm run test:systems
npm run validate:release -- --dist
npm run preview -- --host 127.0.0.1 --port 5183
```

Ở terminal khác, chạy mô phỏng 180 NPC và các hành trình có kiểm soát.

```powershell
node tests/martial-browser.mjs --npc-traffic
node tests/martial-browser.mjs --npc-traffic --routes-only
```

Để làm mốc trước sửa, chạy cùng harness với `--before` trong lúc đang phục vụ build cũ. Mỗi lần dùng profile Chrome tạm và seed giống nhau. Mô phỏng tiến đồng hồ bằng bước 250 ms ở tốc độ ×4. Lấy mẫu bốn cổng lúc 08:00, 12:00, 16:00, 20:00 và 00:00 trong ba chu kỳ. Các ảnh đối chiếu dùng cùng tâm camera và zoom 0,95×. Phép thử sáu tuyến giữ địa hình và hệ thống di chuyển thật, cô lập va chạm với các cư dân khác để kiểm tra tuyến riêng. Bài mô phỏng tự nhiên có đủ va chạm và AI.

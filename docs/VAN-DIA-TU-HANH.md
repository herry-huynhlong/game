# Vạn Địa Tu Hành – Linh Mạch Tranh Phong

## Cách chơi

Khi nhập thân, dùng **Đả tọa** ở vị trí đang đứng. Các ô đường, đồng cỏ, rừng, ngoại thành và nền hang đi được đều có thể sử dụng. Bảng tu luyện cho biết linh khí, tu vi cần để đột phá, tu vi và linh lực mỗi phút game. Dùng **Thu công** để đứng dậy. Di chuyển, giao chiến và chuyển tầng kết thúc phiên hiện tại.

Nhấp cửa linh mạch để mở giám định. **Quan sát bên trong** ở góc nhìn Thiên Đạo chỉ đổi bản đồ đang xem. Trong nhập thân, **Vào linh mạch** hoặc **E** chuyển NPC khi đứng gần cửa và lối đi thông. Trong hang có nút **Đả tọa** riêng ở hàng điều khiển. Quay lại lối vào và nhấn **E** để ra đúng cửa mặt đất.

**Quản lý linh mạch** mở riêng. Mạch hoang dã vô chủ có thể xác lập bằng NPC hiện diện tại cửa nếu lối tiếp cận hợp lệ và không có hộ mạch đang canh giữ. Chủ tông môn hoặc bên đại diện hợp lệ có thể đăng ký cho thế lực. Khai thác vẫn kiểm tra phẩm cấp, quyền do chủ hoặc người quản lý cấp và hợp đồng. Đả tọa không giảm trữ lượng.

## Hai lỗi trong v0.1.17

- Đả tọa thủ công gọi cùng bộ chọn vị trí dành cho AI. Hàm đó loại ô đường, vùng đệm cửa, cầu và chỗ ngồi đang được giữ. Chrome tái hiện tại ô đường số 78 có footprint hợp lệ. Đả tọa thủ công giờ kiểm tra địa hình dưới chân và trạng thái thực của NPC.
- Bạch Vụ 04 có ID `west-outer-vein-3`, tọa độ thế giới `(-208, 2608)`, hai tầng và trữ lượng 9/9. Cửa thông nhưng mã yêu cầu mạch đã phát hiện và người vào có quyền khai thác Trung phẩm. Xác lập sở hữu cũng kế thừa ngưỡng phẩm cấp và cờ phát hiện. Đến tận cửa giờ đủ để phát hiện khi thực sự vào hoặc xác lập quyền hợp lệ. Việc vào mỏ không đổi chủ.

## Quy tắc mô phỏng

- Linh khí chọn một nguồn tại vị trí đứng. Đường và nền thông thường ×1. Rừng ×1,2. Ven nước và thác ×1,3. Cổ thụ sống và trạm ngoại môn ×1,5. Trạm nội môn ×2, tụ linh trận ×2,5, động phủ trưởng lão ×3 nếu có quyền. Linh mạch từ Hạ phẩm đến Cực phẩm lần lượt ×1,5, ×2, ×3, ×5. Hang sắt ×1,25 và nội thất Vạn Bảo Lâu ×1. Thiên phú, công pháp, linh căn và trạng thái thân thể đi qua cùng công thức cho NPC tự hành và NPC nhập thân.
- NPC đi tới điểm gần có lợi thế linh khí hoặc đả tọa tại chỗ hợp lệ. Lượt vào mạch tự hành dùng đường đi mặt đất, vị trí cửa, lưới dưới mỏ và đường trở ra. Hợp đồng và đơn khai thác tiếp tục đi qua vòng khai thác và giao quặng hiện có. NPC có thể khảo sát, kiểm tra mạch mình quản lý hoặc tu luyện bên trong.
- `owner` là quyền sở hữu hợp pháp, `controller` là quyền kiểm soát thực tế và `manager` là người quản lý. Đồng sở hữu chia phần quặng giao hoặc phí thuê theo tỷ lệ. Lượt xác lập, thách thức, đổi quyền kiểm soát, lấy lại quyền và chuyển giao có lịch sử riêng. AI xem xét tính cách, quan hệ, thực lực, địa bàn và bên bảo hộ đã biết. Khi có người bảo vệ tại chỗ, tranh chấp dùng combat và hồ sơ Thiện Ác Nhân Quả đang có.
- Migration `veinRightsVersion=1` khởi tạo người kiểm soát khi trường này chưa tồn tại và thêm lịch sử trống. Nó giữ nguyên chủ, trữ lượng, ID cửa, bản đồ, vật phẩm, hợp đồng, ký quỹ và số dư Thần lực. Trạng thái đã tranh chấp được giữ nguyên.

## Tái lập kiểm thử

Mở Vite preview ở cổng 5183 sau khi build.

```powershell
npm run build
npm run test:systems
npm run validate:release -- --dist
node tests/martial-browser.mjs --vein-cultivation
node tests/martial-browser.mjs --vein-cultivation --natural
```

Ca có kiểm soát và ca mô phỏng tự phát lưu JSON riêng dưới `art/previews/van-dia-tu-hanh/`. Lượt kiểm tra cửa dùng các portal đã đăng ký trên bản đồ hiện hành. Bài so sánh tu luyện dùng cùng NPC trong cùng 10 phút game tại mỗi vị trí.

Đã kiểm tra 17 cửa mỏ hoặc hang. 14 cửa cho vào rồi ra đúng mặt đất. Linh mạch Liệt Dương, Linh mạch Vạn Mộc và Hang Linh Nham báo yêu thú hộ mạch đang canh cửa trong ca này.

| Vị trí Chrome | Linh khí | Tu vi tăng trong 10 phút |
| --- | ---: | ---: |
| Đồng cỏ, đường lát, ngoại thành, ốc đảo Đông Hoang | ×1 | 4,41 |
| Rừng và rìa Tây Hoang | ×1,2 | 5,30 |
| Điểm tu luyện ngoại môn | ×1,5 | 6,62 |
| Dưới Linh mạch Bạch Vụ 04 | ×2 | 8,83 |

Trong phép thử đồng hồ 1 giây, Dừng, ×1, ×2 và ×4 cho 0, 1, 2 và 4 phút game cùng 0, 0,44, 0,88 và 1,77 tu vi. Đả tọa dưới Bạch Vụ 04 giữ nguyên 9/9 trữ lượng. Quan sát từ Thiên Đạo giữ tọa độ và bản đồ của toàn bộ NPC.

Ca kiểm soát tại Bạch Vụ 04 cho thấy chủ Luyện Khí có thể xác lập quyền cá nhân mà ví giữ nguyên. Người khác được vào nhưng chưa có quyền khai thác. Khi người quản lý Hóa Thần xuất hiện tại cửa, ứng viên Kim Đan từ bỏ ý định chiếm giữ. Khi người quản lý rời vai trò và chủ ở xa, ứng viên mở tranh chấp rồi trở thành người kiểm soát. Tải lại giữ chủ hợp pháp, người kiểm soát, lịch sử và trữ lượng.

Ca NPC tự đi có bố trí một tán tu cách cửa Bạch Vụ 04 110 pixel. AI tự chọn mạch, chạy đường mặt đất, đi tới ô trong hang, đả tọa, tự ra và tiếp tục di chuyển. Clip dựng từ ảnh Chrome lấy mẫu theo tiến trình. Ca tự phát trên 180 cư dân trong một ngày ghi nhận hai lượt vào và ra mạch Thanh Ngọc, một tu sĩ đả tọa trong mạch, năm cặp thợ–mỏ từng có hành động khai thác và 64 cư dân từng đả tọa trên mặt đất trong lần chạy ghi nhận.

Bảo hộ qua người quản lý và phe đã biết được kiểm tra. Trận pháp khóa cửa, sổ đăng ký có lệ phí và thế lực gia tộc chưa có quy tắc riêng trong lần sửa này. Mẫu tự phát một ngày chưa đủ để suy ra tần suất tranh chấp hoặc chuyển nhượng dài hạn.

## Tệp triển khai

- Vòng tu luyện và chỗ ngồi nằm trong `src/dao/AutonomousNPCSystem.ts`, `src/world-rebuild-scene.js`, `src/world/WorldCultivation.js`, `src/world/MeditationSpots.js`, `src/world/GroundOccupancy.js`, `src/world/SectCampus.js` và `src/world/ResidentProfile.js`.
- Cửa mỏ, mô phỏng và hiển thị dưới mỏ nằm trong `src/world/UndergroundSystem.js` và `src/world/UndergroundView.js`.
- Quyền tiếp cận, quản lý, khai thác và tranh chấp nằm trong `src/world/CivicSystem.js`, `src/world/SpiritVeins.js`, `src/world/VeinMigration.js`, `src/world/CivicVeinPanel.js`, `src/world/WorldEntityInspector.js` và `src/world/WorldInspectionData.js`.
- Kiểm chứng nằm trong `tests/vein-cultivation-browser.mjs`, `tests/martial-browser.mjs`, `tests/civic-browser.mjs`, `tests/underground-world-browser.mjs`, `tests/civic-migration.test.mjs` và `tests/civic-transactions.test.mjs`.

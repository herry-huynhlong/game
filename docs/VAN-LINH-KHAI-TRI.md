# Vạn Linh Khai Trí – Nhân Gian Sinh Tài

## Kinh tế cửa hàng

- Phường Thị thanh toán từ `shop.cash`. Trước khi sửa, ví thương nhân có 80 linh thạch và quầy có 2. Cả Da và Nanh Thanh Lang đều bị từ chối vì quỹ chi trả là 2. Giao diện nay hiển thị ví người mua, vốn quầy, giá mua/bán và lý do từ chối riêng.
- Sổ vốn `business.version = 1` ghi dự trữ mục tiêu, doanh thu sau thuế, giá vốn hàng bán, chi phí thu mua, khoản chi trả và công nợ. Kho cũ giữ số lượng và linh thạch. Giá vốn lịch sử thiếu trong save cũ được tính từ thời điểm có sổ, nên lợi nhuận kế toán của lô hàng cũ chỉ có tính tham khảo.
- Vốn bổ sung được điều chuyển từ ngân quỹ sẵn có sau khi giữ mức dự phòng. Khoản vay được giới hạn theo cửa hàng, có hoàn trả khi vốn dư. Khung vốn tham khảo trong đặc tả chưa được áp dụng vì vượt thanh khoản của cấu hình hiện tại.
- Quầy áp dụng danh mục thu mua và sức chứa riêng. Khi giao dịch đến quầy thất bại do vốn, sức chứa, hết hàng hoặc sai chuyên môn, NPC thử đăng ký ở một quầy phù hợp còn hoạt động. Quầy thành phố bán sỉ trực tiếp bằng tồn kho và vốn, Tiệm Rèn và Bách Thảo Đường đưa chi phí nguyên liệu vào thành phẩm. Vạn Pháp Thư Các và hàng yêu thú hiện dùng chung quầy Phường Thị.
- Tửu Quán trả tiền cho lương thực nhập từ kho Thanh Vân Thôn. Giao dịch mua từng đợt chuyển linh thạch vào ngân quỹ thôn, giữ lại sáu khẩu phần cho nhu cầu cộng đồng và ghi giá vốn vào sổ quầy. Các kho hàng vùng cũng khởi tạo sổ khi mở lần đầu.
- Khi chủ quầy mất, sổ vốn và tồn kho vẫn thuộc cửa hàng. Việc xác định người thừa kế dùng hồ sơ gia đình. Người vận hành thay thế phải có nghề phù hợp và đi được tới quầy.

## Kiến thức và trí tuệ

- NPC có kiến thức Dược đạo, Yêu thú học, Khoáng vật học, Địa lý, Tu luyện và Thương đạo. Ký ức cụ thể có nguồn, thời điểm và mức tin cậy. Quan sát, hành nghề, giao dịch, thư viện và trò chuyện có thể làm cư dân biết thêm.
- Người hái dược khảo sát sinh cảnh, quan sát trong tầm, đánh giá nguy hiểm và sử dụng ký ức đã có. Khi đã chọn cây, NPC giữ chỗ, tự di chuyển và tương tác với tài nguyên. Thu hoạch trừ trữ lượng của cây, thêm dược liệu vào túi và cập nhật ký ức về khả năng mọc lại.
- Phản ứng của cư dân sử dụng công thức sát thương chung và mức ước lượng đối thủ qua nhận thức. Quyết định tính sinh lực, linh lực, số đồng minh, số đối thủ, trạng thái, mục tiêu và ký ức. Mỗi lần chọn có thời gian duy trì và điều kiện xét lại khi bị thương nặng. Hồ sơ cư dân đọc chính dữ liệu quyết định đã sử dụng.
- Yêu thú có hồ sơ bản năng theo loài, cảnh giới và cá thể. Giám Định hiển thị mức cảnh giác, linh trí và ký ức đối tượng. Nhánh chiến đấu có quan sát, phản kích, né đối thủ mạnh, quay về và hồi phục. Lớp hành vi mới dùng lại cơ chế lãnh địa, kỹ năng và hồi phục hiện có.

## Đồ họa

`art/source/draw-seated-legs.lua` tạo atlas đả tọa trong Aseprite CLI. File nguồn `art/source/seated-legs.aseprite` có ba layer và bốn tag hướng, mỗi hướng tám pose. Runtime dùng `public/assets/npc/seated-legs.png` kích thước 512×384. Đầu giữ nguyên kích thước, thân và tay dùng ngoại hình của mỗi NPC. Pose ghế và pose hái dược có cách dựng riêng.

## Lặp lại kiểm thử

Từ thư mục dự án, mở bản build production ở cổng 5183.

```powershell
npm run build
npm run validate:release -- --dist
npm run test:systems
npm run preview -- --host 127.0.0.1 --port 5183
```

Chạy các lệnh sau trong cửa sổ PowerShell riêng. Chrome sử dụng profile thử nghiệm tách biệt.

```powershell
node tests/martial-browser.mjs --living-intelligence
node tests/martial-browser.mjs --vein-cultivation
node tests/martial-browser.mjs --living-intelligence --measure
$env:SIM_DAYS = '30'
node tests/martial-browser.mjs --living-intelligence --natural
```

Ảnh và dữ liệu cục bộ xuất vào `art/previews/van-linh-khai-tri/`. `before.json`, `after.json`, `decision-traces.json`, `herb-work.json` và `production-and-reload.json` là ca dựng tình huống. `natural.json` ghi dữ liệu từng ngày của lượt mô phỏng dài. Hai bộ kết quả nên được đọc riêng vì ca dựng chủ động thiết lập số dư, tài nguyên và vị trí để kiểm tra một cơ chế cụ thể.

## Kết quả kiểm thử

- **Giao dịch.** Lấy 70 linh thạch từ ngân quỹ hợp lệ, đưa vốn Phường Thị từ 2 lên 72. Quầy mua 1 Da và 3 Nanh Thanh Lang qua ba lượt, chi 53. Người bán nhận 52 và ngân quỹ thành thu 1 tiền thuế. Ví thương nhân giữ nguyên 80. Khi Phường Thị hết vốn, một lượt thử khác chọn Binh Khí Phô. Khi thử bán đao cho Phường Thị, quầy báo sai mặt hàng.
- **Sản xuất và lưu.** Phường Thị bán sỉ hai Quặng Sắt cho Binh Khí Phô. Tiệm dùng hai quặng và một Da Thanh Lang sẵn có để rèn một kiếm. Tải lại giữ vốn, tồn kho, sổ vốn, ID thanh kiếm và ký ức cây đã gặp. Mục tiêu phản kích đã mất khỏi thế giới được giải phóng khi tải.
- **Hái dược.** Bắt đầu cách cây 84 px với hồ sơ chưa biết cây. NPC nhận diện, tự đi tới, vào pose thu hái, giảm trữ lượng từ 4 xuống 3 và nhận 1 Ngưng Lộ Thảo. Lượt bán có kiểm soát chuyển 1 cây vào kho Bách Thảo Đường và trả 6 linh thạch.
- **Giao tranh.** Trong ca đối chiếu, cùng đòn của Thanh Lang làm NPC mất khoảng 9,36 HP. Bản trước chạy trốn, bản mới chọn phản kích. Trúc Cơ và Kim Đan khỏe mạnh chọn phản kích trong những tình huống được thử. Luyện Khí gặp Kim Đan và NPC trọng thương chọn rời giao tranh hoặc tìm trợ giúp. Một đòn phản kích tự động làm Thanh Lang giảm từ 136 xuống khoảng 75,81 HP. Yêu thú Luyện Khí chọn rút lui trước đối thủ mạnh hơn.
- **Hiển thị.** Đã chụp cùng vị trí và zoom cho ảnh trước/sau, ghi các pose thiền bốn hướng, thao tác hạ người/đứng dậy, nhịp hái dược và cử chỉ nâng chén tại Trà Quán Bích Trúc. Các clip là chuỗi khung hình Chrome để xem lại pose, thời lượng có thể khác thời gian thực.
- **Build và kiểm tra hồi quy.** TypeScript, Vite, `test:systems` và `validate:release -- --dist` đều qua. Ca Chrome Vạn Bảo kiểm tra cả hai tầng, trả giá, ký quỹ và quyết toán sau tải lại. Ca Vạn Địa kiểm tra đả tọa tự do, linh khí cục bộ, 17 lối vào và tải lại. Vite vẫn cảnh báo các chunk JavaScript lớn.
- **Hiệu năng giao diện.** Chrome headless đo 57,16 FPS và khung hình p95 26,5 ms tại Thanh Vân Thành, viewport 1.584×955, zoom 0,95×, 180 NPC và 30 NPC đang dựng hình. Đây là một mẫu ngắn tại một camera và dùng phiên kiểm thử song song.

## Mô phỏng tự phát

Mô phỏng chạy trong WorldScene thật bằng bước 250 ms ở tốc độ 4×. Lượt 30 ngày dùng một bản kiểm tra đã có sổ vốn, luồng bán sỉ, nhận thức và thu hái. Bản này có trước những sửa cuối về phát đòn phản kích, chuyển giá vốn sản xuất, phục hồi AI lúc tải và thanh toán lương thực. Bản mới nhất chạy thêm một ngày từ đầu với profile Chrome riêng.

| Chỉ số | Bản kiểm tra 30 ngày | Bản mới nhất, 1 ngày |
| --- | ---: | ---: |
| Dân số sống đầu → cuối | 180 → 178 | 180 → 180 |
| Mua bán tại quầy thành công | 974 | 112 |
| Bán sỉ hoặc nhập lương thực | 1 | 3 |
| Giao dịch thất bại do vốn / sức chứa | 107 / 521 | 0 / 14 |
| Tổng thu gộp tại quầy / dòng tiền ròng của NPC | 2.635 / −563 | 438 / −214 |
| Trung vị dòng tiền ròng tại quầy | −7 | 0 |
| Lượt thu hái linh thảo / số người thực hiện | 182 / 9 | 4 / 1 |
| Đòn yêu thú trúng cư dân / yêu thú bị hạ | 925 / 168 | 88 / 15 |
| Cư dân trưởng thành sống có ví từ 100 linh thạch | 0 → 3 | 0 → 0 |
| Thời gian xử lý mỗi bước mô phỏng, trung vị / p95 theo khối | 32,69 / 54,06 ms | 40,90 / 55,74 ms |

Trong ngày đầu của bản mới, 115/180 NPC chưa có dòng tiền mua bán tại quầy. Vì vậy trung vị của chỉ số này là 0 ngay cả khi tổng dòng tiền ròng âm. Kết quả không đo thu nhập từ lương, nhiệm vụ, di sản và các khoản thu ngoài quầy. Ngưỡng ví 100 chỉ là một điều kiện để dự đấu giá.

Trong lượt 30 ngày, tổng ví, vốn quầy và ngân quỹ theo dõi được chuyển từ 3.158 xuống 2.557. Thiết bị ghi lượt này chưa cộng đủ quỹ xã hội và các khoản ký quỹ. Trong một ngày của bản mới, tổng số dư theo các quỹ được bao phủ chuyển từ 3.158 xuống 3.095. Chênh lệch còn phải đối soát theo từng sổ và chưa thể quy về một nguồn cụ thể.

Vốn cuối lượt 30 ngày của Phường Thị, Bách Thảo Đường và Binh Khí Phô lần lượt là 3, 3 và 1 trong khi Tửu Quán giữ 979. Tửu Quán đã bắt đầu trả tiền nhập hàng ở bản mới. Một ngày kiểm tra chưa đủ để kết luận cơ chế này đã phân bổ lại thanh khoản về dài hạn. Các trường `shops`, `roles`, `earnings` và `events` của JSON lưu vốn, tồn kho, doanh thu và tài sản theo nghề cho từng ngày, phục vụ kiểm toán tiếp.

## Giới hạn hiện tại

- Lượt bán dược liệu có kiểm soát kiểm tra đầy đủ tiền, hàng và kho tại quầy. Người thử đặt nhân vật ở quầy sau khi quan sát NPC tự thu hái trên bản đồ. Số lượt thu hái và giao dịch tự phát được ghi riêng.
- Bán sỉ mới chuyển tiền và nguyên liệu trực tiếp giữa hai kho. Chuỗi vận tải và sự kiện xuất hành sẵn có vẫn chạy theo hệ thống cũ. Quy trình đặt hàng và vận chuyển riêng cho mọi đơn bán sỉ còn thiếu.
- Hồ sơ linh dược dùng tuổi khi danh mục đã có dữ liệu, như một số thiên tài địa bảo. Linh thảo thường theo dõi sản lượng, thời điểm mọc lại và mức nhận diện. Tuổi từng cây thường, hành vi kiếm thức ăn/nước của yêu thú và ký ức quan hệ đồng loại dài hạn còn thiếu.
- Chỉ số thu nhập trong báo cáo kinh doanh phản ánh giao dịch quầy được ghi vào sổ. Lương, chi phí sinh hoạt, ký quỹ và tài sản qua các hệ thống cũ có sổ hoặc báo cáo riêng. Cần đối soát các dòng này trước khi kết luận về cung tiền toàn cầu.
- Các dòng tiền sẵn có cần tính trong lần đối soát toàn cầu gồm quy đổi tài nguyên linh mạch thành linh thạch, tiền mang theo của cư dân di cư, quỹ sinh hoạt, ngân quỹ gia đình và tiền đang ký quỹ. Điều chuyển vốn, ghi sổ và thanh toán mua nguyên liệu mới không phát hành linh thạch.

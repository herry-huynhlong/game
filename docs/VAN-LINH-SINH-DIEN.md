# Vạn Linh Sinh Diễn – Thiên Hạ Tài Vận

Checkpoint local `746a968` lưu trạng thái trước đợt phát triển. Workspace giữ nguyên nhánh và các thay đổi sẵn có. Game mở tại cổng 5183 bằng Vite Preview.

## Dòng tiền và thanh khoản

Trong báo cáo Vạn Linh Khai Trí, cửa hàng lương thực `city-food` có 979 linh thạch vào cuối lượt 30 ngày. Cùng lúc Phường Thị, Bách Thảo Đường và Binh Khí Phô chỉ có 3, 3 và 1. Cư dân mua lương thực theo nhu cầu sinh hoạt. Trước khi sửa, Tửu Quán chuyển một phần lương thực từ kho thôn vào quầy mà không chi tiền hàng, còn nông dân cũng giao dư phẩm cho kho thôn. Nguồn doanh thu tập trung nhanh hơn dòng tiền chi ra.

Bản này tiếp tục dùng quy tắc Tửu Quán thanh toán cho khẩu phần có thật. Kho thôn chi tiền công cho nông dân giao lương thực, mỗi khẩu phần tối đa 2 linh thạch, giữ ít nhất 12 trong ngân quỹ. Cơ sở sinh hoạt tiếp tục nhập nguyên liệu và trả công theo ca trực thực tế. Vạn Bảo Các ghi hoa hồng và trả phần công từ hoa hồng cho chủ trì đang làm việc tại phiên có giao dịch thành công. Định giá quầy dùng cung cầu và giá vốn đã ghi. NPC lưu sơ bộ lý do thất bại khi mua bán và giảm ưu tiên cho quầy vừa từ chối cùng mặt hàng.

Quầy lương thực có thể cấp tín dụng từ lợi nhuận đã ghi cho quầy có doanh số gần đây nhưng thiếu vốn. Bên cho vay phải giữ ít nhất 180 linh thạch. Mỗi lần cấp tối đa 18, tối đa 42 cho mỗi bên vay và tổng dư nợ không vượt quá 80 hoặc 30% lợi nhuận đã ghi. Tiền vay chuyển trực tiếp từ vốn quầy, ghi công nợ, rồi hoàn trả khi bên vay có dư. Khoản tín dụng không được tính là một giao dịch hàng hóa.

## Thiên Hạ Tài Vận

Mở **Thiên Đạo → Thiên Hạ Tài Vận**. Bảng hiển thị tổng cung, quỹ khả dụng, ký quỹ, linh khoáng chờ quy đổi, ví theo nghề, ngân quỹ theo thế lực, vốn và tồn kho theo quầy, giá hàng hóa, thu chi, mức tập trung, ngưỡng ví dự đấu giá và lịch sử ngày, tuần, tháng.

`SilverLedger.ts` mở sổ tại số dư thật của bản lưu. Sổ gồm ví NPC, vốn quầy, quỹ gia đình, quỹ sinh hoạt, ngân quỹ phe, kho đấu giá, tiền của người đã rời vùng và các khoản ký quỹ. Hàng linh khoáng có bảng quy đổi riêng. Chỉ khi hệ thống xử lý quy đổi thì số tiền phát sinh mới xuất hiện trong cung tiền. Chênh lệch không có nguồn được đánh dấu riêng và giữ trong chỉ số sai lệch. Thần Lực vẫn có sổ riêng.

Dữ liệu mua bán hiện có giữ mã hóa đơn, người mua/bán và vật phẩm. Sổ số dư lấy mẫu theo phút mô phỏng. Khi nhiều khoản được cập nhật cùng lúc, sổ ghi các chân tiền thực vào và ra qua tài khoản thanh toán trung gian, tránh gán sai đối tác. Thu gộp và chi là biến động ròng của từng ví trong mỗi lần lấy mẫu, nên những giao dịch trái chiều trong cùng mẫu có thể bù nhau. Sổ lưu 400 mốc ngày và 1.500 chân giao dịch gần nhất.

## Đời sống yêu thú

Yêu thú có mức đói, khát, mệt, tuổi, thọ nguyên, huyết mạch, ký ức nguồn nước và thức ăn. Mức tiêu hao khác nhau theo loài, cảnh giới và khả năng chịu hạn. Thực vật hấp thu dưỡng chất tại chỗ. Vong linh thuộc nhóm không cần thức ăn và đồ uống thông thường. Thiếu nguồn tài nguyên làm gián đoạn việc tu luyện, giúp tránh tử vong hàng loạt trong những vùng chưa có đủ dữ liệu nguồn sinh tồn.

Bờ nước được xác định từ tile nước và điểm đứng khô. Bãi kiếm ăn, côn trùng và xác con mồi có thể dùng hết. Yêu thú ưu tiên nguồn trong tầm quan sát hoặc từng ghi nhớ, dùng hệ thống di chuyển và collision hiện có. Một số loài săn mồi khi có đủ con mồi phù hợp trong lãnh địa. Việc ăn xác không lấy mất chiến lợi phẩm của người chơi.

Yêu thú an toàn và đủ sức có thể hấp thu linh khí. Tu luyện dùng chín đại cảnh giới và 90 tầng. Thanh Ảnh Lang có huyết mạch và điều kiện phù hợp có thể thành Thanh Phong Linh Lang. Hình thái mới có màu nhận diện riêng trên atlas cũ, cấp chất lượng đổi và ID, ký ức, lịch sử được giữ. Lần đột phá thật dùng cơ chế Thần Lực chung và có khóa chống cộng lặp.

Hệ thống tuyển cá thể mới dùng điểm hợp lệ và sức chứa sinh cảnh. Nơi có hai cá thể trưởng thành cùng loài, đủ điều kiện sinh tồn, có thể đánh dấu con mới là sinh tại lãnh địa với thông tin cha hoặc mẹ. Trường hợp còn lại là cá thể di cư. Cá thể mới có ID riêng. Phần hiển thị dùng lại các frame hiện có cho cúi đầu, ăn và nghỉ, kết hợp gợn nước hoặc hạt linh khí.

## Cách chạy kiểm thử

```powershell
npm run build
npm run test:systems
npm run validate:release -- --dist
node tests/sinh-dien.test.mjs --report
node tests/martial-browser.mjs --sinh-dien
node tests/martial-browser.mjs --living-intelligence --measure
```

Các ca Chrome mặc định kết nối bản preview local cổng 5183. `controlled.json` và ảnh nằm trong `art/previews/van-linh-sinh-dien/`. `headless-matrix.json` ghi ba seed kiểm thử module với các mốc 7, 30, 90 và 365 ngày. Nhà cung cấp tài nguyên và bước di chuyển của ma trận này được dựng riêng, nên kết quả thuộc phạm vi kiểm thử module.

Để chạy toàn WorldScene có định tuyến và render, dùng benchmark dưới đây. Bước chuẩn truyền 250 ms vào mỗi lượt cập nhật với mô phỏng 4×. Bước 1.000 ms làm thưa lịch quyết định và hữu ích để chạy dài, vì vậy hai cấu hình phải được báo cáo riêng.

```powershell
$env:SIM_DAYS='90'
$env:SIM_STEP_MS='1000'
$env:SIM_SNAPSHOT='sinh-dien-production-90.json'
node tests/martial-browser.mjs --living-intelligence --natural
```

Các snapshot benchmark WorldScene nằm trong `art/previews/van-linh-khai-tri/`. Số lượt tự phát được lấy từ sự kiện gameplay. Chuỗi Chrome kiểm soát đặt trước trạng thái thử để xác nhận hành vi cụ thể và xuất ảnh, video.

## Kết quả đã xác minh

- TypeScript, Vite, bộ `test:systems`, `validate:release -- --dist` và ca Chrome về kinh tế, sinh tồn, đấu giá và tải lại đều qua. Bộ test module kiểm tra ký quỹ chuyển từ lệnh truy nã sang tổ đội, giải ngân, phát hiện khoản chênh không rõ nguồn, ghi khoản cấp vốn và hoàn vốn giữa quầy.
- Ở ca Chrome có kiểm soát, Bích Độc Thiềm đi từ cách điểm đứng bờ 38 px, uống và giảm khát từ 80 xuống 16, sau đó còn ký ức điểm nước. Sơn Trư được đặt ở bãi thức ăn để kiểm tra tiêu thụ và giảm đói từ 83 xuống 23. Mức mệt giảm từ 85 xuống 24 sau khi nghỉ. Dữ liệu tự phát được ghi riêng.
- Thanh Ảnh Lang có huyết mạch phù hợp đột phá từ Luyện Khí tầng 10 lên Trúc Cơ tầng 1, đổi tên thành Thanh Phong Linh Lang, giữ ID và nhận 2 Thần Lực. Tải lại giữ trạng thái tiến hóa và đúng một khóa thưởng cho tầng này.
- Ở Thanh Vân Thành, Chrome headless đo **59,9 FPS**, khung hình p95 **26,2 ms**, 180 NPC và 30 NPC đang dựng hình, viewport 1.584×955, zoom 0,95×. Mốc trước đó là 57,2 FPS và p95 26,5 ms. Đây là hai mẫu ngắn, cùng cấu hình camera, có tác vụ thử nghiệm chạy song song trên máy.

### Hai lượt WorldScene ở mốc 7 ngày

| Chỉ số | Seed mặc định, bước 1.000 ms | Seed thứ hai, bước 250 ms |
| --- | ---: | ---: |
| Cung đầu kỳ → cuối kỳ | 3.158 → 3.368 | 2.979 → 2.981 |
| Phát sinh đã phân loại / tiêu hao | 210 / 0 | 2 / 0 |
| Sai lệch cuối mỗi ngày | 0 | 0 |
| Ký quỹ cuối kỳ | 41 | 40 |
| Mua bán thành công | 553 | 544 |
| Thiếu vốn / kho đầy | 27 / 177 | 15 / 199 |
| Vốn Phường Thị / Tửu Quán | 141 / 576 | 131 / 529 |
| Lượt uống / ăn tự phát | 75 / 60 | 102 / 60 |
| Yêu thú sinh tại vùng / di cư tới | 5 / 30 | 2 / 48 |
| Lượt đột phá yêu thú | 27 | 27 |
| NPC sống / yêu thú sống | 178 / 160 | 178 / 159 |

Cả hai lượt có một phiên đấu giá được mở theo lịch. Chưa ghi nhận khách đủ điều kiện trong bảy ngày đầu. Nhánh Thanh Phong Linh Lang xuất hiện trong ca kiểm soát, chưa ghi nhận tiến hóa tự phát ở mốc này. Trong lượt đầu, 18 linh thạch từ Tửu Quán còn đang được Bách Thảo Đường sử dụng theo sổ công nợ. Tửu Quán vẫn là quầy có vốn cao nhất ở cả hai seed.

### Mốc WorldScene 30 ngày

Sau 30 ngày ở bước 1.000 ms, số cung chuyển từ **3.158 lên 3.716**, trong đó **558 phát sinh từ nguồn đã phân loại** và **0 sai lệch**. Có **1.086 giao dịch thành công**, 31 lần thiếu vốn, 633 lần kho đầy, 40 lần thiếu tiền ví và 8 lần thiếu hàng. Khoản vay giữa quầy còn 80, gồm 38 ở Phường Thị và 42 ở Bách Thảo Đường.

Cuối kỳ Tửu Quán có 960 linh thạch, chiếm 25,8% số tiền khả dụng. Phường Thị còn 0, Bách Thảo Đường 3 và Binh Khí Phô 24. Hạn mức tín dụng đã được sử dụng, còn lại là vấn đề sức tiêu thụ và dòng tiền chứ không chỉ thiếu nguồn cấp vốn. Lượt 30 ngày trước có 107 lần thiếu vốn, nhưng khác bản game và bước mô phỏng. Không thể quy toàn bộ chênh lệch về tín dụng hoặc tiền công.

Quan sát 320 lượt uống nước, 174 lượt ăn, 102 đột phá, 99 yêu thú bị hạ, 6 con sinh tại vùng và 93 cá thể di cư vào chỗ trống. Cuối kỳ có 178 NPC sống và 160 yêu thú sống. Có 109 lượt hái linh thảo, 55 sự kiện khai linh khoáng mang loại `society-spiritMined`, 4 phiên đấu giá theo lịch và chưa ghi nhận khách ở các phiên này. Số Thần Lực cộng dồn ghi trong ledger là 1.555, gồm nhiều nguồn trong gameplay.

Tại một ảnh chụp chẩn đoán lúc ngày 17 bắt đầu, có 160 yêu thú sống và không có cá thể vượt ngưỡng kẹt tức thời. Bộ điều hướng vẫn ghi 3 lỗi tìm đường hiện diện trong bộ đếm cùng 3.424 lượt bỏ tuyến cộng dồn ở các cá thể còn sống. Điều này cho thấy còn nhiều lần AI phải bỏ hoặc đổi tuyến. Số liệu thô nằm trong `navigation-sample.json`.

### Mốc WorldScene 90 ngày

Lượt mô phỏng kết thúc đủ 90 ngày với bước 1.000 ms, tốc độ 4×. **Sổ cái sai lệch 0 ở toàn bộ 90 ảnh chụp cuối ngày**. Số cung giữ ở **3.716**, với **3.158 đầu kỳ**, **558 phát sinh hợp lệ**, **0 tiêu hao được ghi nhận** và ký quỹ bằng 0 ở cuối kỳ. Thời gian CPU trung vị theo lượt cập nhật là **105,05 ms** và p95 **142,74 ms** trong phép chạy tăng tốc này.

| Chỉ số | Kết quả |
| --- | ---: |
| Giao dịch thành công | 1.326 |
| Thiếu vốn / kho đầy / ví thiếu / thiếu hàng | 51 / 1.573 / 74 / 8 |
| Cấp vốn cộng dồn từ các nguồn | 200 |
| Tín dụng Tửu Quán còn tại Phường Thị / Bách Thảo Đường | 38 / 42 |
| Vốn Tửu Quán / Phường Thị / Bách Thảo Đường / Binh Khí Phô | 1.311 / 0 / 3 / 3 |
| Tỷ lệ tiền khả dụng nằm trong quầy lớn nhất | 35,3% |
| Phiên đấu giá mở / lượt khách tham dự | 13 / 0 |
| Cư dân sống có ví từ 100 linh thạch | 4 |
| Hồ sơ NPC / NPC sống / yêu thú sống | 204 / 178 / 160 |
| Uống nước / ăn / yêu thú bị hạ | 957 / 468 / 382 |
| Yêu thú sinh tại lãnh địa / di cư / đột phá | 6 / 376 / 296 |
| Hóa hình tự phát | 0 |
| Thu hái linh thảo / sự kiện khai linh khoáng được ghi | 333 / 82 |
| Thần Lực được cộng từ mọi nguồn | 4.583 |

Thanh khoản dài hạn **chưa ổn định**. Kho đầy chiếm phần lớn giao dịch bị từ chối, việc trả tiền nhập hàng và cho vay chưa đủ để bù sức mua giảm. Số NPC có ví từ 100 là ngưỡng sơ bộ, và 13 phiên tự phát chưa thu hút khách. Đấu giá có khách, trả giá và quyết toán đã được xác minh bằng ca Chrome riêng. Kết quả của ba seed 365 ngày trong ma trận module giữ sai lệch 0 ở từng mốc, với nguồn tài nguyên và di chuyển dựng riêng như đã mô tả.

## Giới hạn hiện tại

- Hồ sơ sinh sản gắn với chỗ trống trong hệ thống bổ sung quần thể. Hai cá thể trưởng thành cùng loài và điều kiện sinh tồn tốt cho phép ghi nhận con mới là sinh tại lãnh địa. Chưa có ghép cặp, thai kỳ, đàn con theo mùa hoặc mô phỏng thọ chung tự nhiên hoàn chỉnh.
- Phân loại thức ăn dựa vào dữ liệu tile và tài nguyên hiện có. Mức cạn và hồi phục đã được mô phỏng, nhưng chưa có mô hình dòng nước, mùa hạn, sinh khối cây trồng hoặc áp lực săn mồi dài hạn cho từng loài.
- Hình thái tiến hóa Thanh Phong Linh Lang hiện dùng hiệu chỉnh màu trên sprite hiện có. Các clip uống, ăn và nghỉ dùng frame trong atlas đã duyệt và hiệu ứng Phaser. Chưa có bộ sprite vẽ riêng cho từng hoạt động và từng loài.
- Thu chi theo mẫu phút và bộ đếm thất bại tại quầy có phạm vi khác nhau. Các mục trao đổi rất sát nhau có thể làm triệt tiêu số thu hoặc số chi quan sát được trong một mẫu. Dữ liệu giá vốn của tồn kho cũ vẫn bắt đầu từ thời điểm mở sổ.

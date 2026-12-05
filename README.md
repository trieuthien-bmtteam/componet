# THIEN COMPONENTS V3 — Authenticated Engineering Inventory

## Kiến trúc V3

- Repository GitHub Public: chỉ chứa mã nguồn HTML/CSS/JavaScript, Cloudflare Pages Functions và schema triển khai.
- Cloudflare D1: lưu dữ liệu kho dạng JSON, tài khoản, phiên đăng nhập và phiên bản dữ liệu.
- Cloudflare R2: lưu datasheet PDF, hình ảnh, footprint, symbol và 3D model. Bucket không bật public access; mọi file được đọc qua API có xác thực.
- Cloudflare Pages Functions: API đăng nhập, quản lý tài khoản, đọc/ghi dữ liệu và tải file.
- Không dùng Supabase, Firebase hoặc GitHub token trong mã nguồn.

**Không đưa `data/`, `documents/`, file backup, tài khoản hoặc datasheet riêng tư vào repository Public.** Repository cũ từng chứa dữ liệu trong lịch sử commit nên không nên chỉ đổi Visibility của repository cũ sang Public. Hãy tạo một repository Public mới sạch, chỉ upload nội dung của gói V3 này. Giữ repository cũ Private làm nguồn sao lưu trong giai đoạn chuyển đổi.

## 1. Tạo Cloudflare Pages từ GitHub

1. Tạo repository GitHub Public mới, ví dụ `components-web`.
2. Upload các file trong thư mục `thien-components-v3` lên root repository. Không upload dữ liệu cá nhân từ repository cũ.
3. Đăng nhập Cloudflare Dashboard → Workers & Pages → Create application → Pages → Connect to Git.
4. Chọn repository Public vừa tạo.
5. Build command: để trống. Build output directory: `.` (dấu chấm).
6. Deploy project.

Cloudflare Pages Functions tự nhận các route trong thư mục `/functions` khi deploy bằng Git integration.

## 2. Tạo D1 database

1. Cloudflare Dashboard → Storage & databases → D1 SQL Database → Create database.
2. Đặt tên `thien-components-db`.
3. Mở database → Console.
4. Mở file `schema.sql` trong gói này, copy toàn bộ SQL và dán vào Console → Execute.
5. Kiểm tra đã có các bảng `users`, `sessions`, `app_state`, `login_attempts`.

## 3. Tạo R2 bucket

1. Cloudflare Dashboard → R2 Object Storage → Create bucket.
2. Đặt tên `thien-components-files`.
3. Không bật public bucket / public development URL.
4. Không tạo public domain cho bucket.

## 4. Gắn binding cho Pages

Vào Workers & Pages → chọn Pages project → Settings → Functions → Bindings.

- Add D1 database binding: Variable name `DB`, chọn `thien-components-db`.
- Add R2 bucket binding: Variable name `FILES`, chọn `thien-components-files`.
- Save changes và redeploy project.

## 5. Tạo mã khởi tạo admin

1. Tạo một chuỗi ngẫu nhiên dài tối thiểu 32 ký tự, ví dụ dùng password manager.
2. Cloudflare Pages project → Settings → Variables and Secrets → Add → Secret.
3. Name: `BOOTSTRAP_SECRET`; Value: chuỗi bí mật vừa tạo; Environment: Production.
4. Save và redeploy.
5. Mở website từ máy chính. Màn hình sẽ yêu cầu mã khởi tạo một lần.
6. Nhập `BOOTSTRAP_SECRET`, tạo username và password admin. Mã khởi tạo bị vô hiệu hóa tự động sau khi admin đầu tiên được tạo.
7. Không gửi mã khởi tạo hoặc mật khẩu admin cho người khác.

## 6. Tạo tài khoản cho thiết bị khác

1. Đăng nhập bằng admin trên máy chính.
2. Mở mục **Tài khoản & thiết bị**.
3. Tạo username, password ban đầu và chọn quyền Thành viên hoặc Quản trị viên.
4. Gửi thông tin đăng nhập riêng cho người được cấp quyền.
5. Người dùng đăng nhập trên điện thoại / máy tính khác và bật **Giữ đăng nhập**.
6. Phiên đăng nhập được lưu bằng cookie `HttpOnly; Secure; SameSite=Strict`, tối đa 30 ngày. Admin có thể khóa tài khoản, đặt lại mật khẩu hoặc thu hồi phiên trên từng thiết bị.

Mọi người dùng đã đăng nhập có thể thao tác kho. Chỉ admin được tạo/quản lý tài khoản và nhập backup toàn bộ.

## 7. Chuyển dữ liệu V2 hiện có sang V3

### 7.1 Xuất JSON backup

1. Mở website V2.2 hiện tại trên máy chính.
2. Kết nối repository local đang chứa dữ liệu thật.
3. Vào Dữ liệu & đồng bộ → Tải bản sao lưu JSON.
4. Giữ file backup ở máy chính; không commit file này lên repository Public.

### 7.2 Nhập vào V3

1. Mở website V3 và tạo admin đầu tiên.
2. Vào Dữ liệu & đồng bộ → Nhập backup V2.
3. Chọn file backup JSON vừa xuất.
4. Kiểm tra tổng số linh kiện, số lượng, danh mục, vị trí, dự án và lịch sử.

### 7.3 Chuyển file kỹ thuật

1. Sau khi nhập JSON, vào Dữ liệu & đồng bộ → Chuyển tài liệu từ repository cũ.
2. Chọn thư mục repository V2 cũ (thư mục có `index.html` và `documents/`).
3. Ứng dụng tìm các đường dẫn `documents/...` đang được linh kiện tham chiếu, upload file lên R2 và thay đường dẫn thành `r2:...`.
4. Kiểm tra mở datasheet, ảnh, footprint và 3D model trong Engineering Library.
5. Chỉ sau khi kiểm tra thành công mới loại `data/` và `documents/` khỏi repository public mới. Không xóa repository cũ trong giai đoạn đối chiếu.

## 8. Xóa linh kiện đã lưu trữ

V3 không còn thao tác lưu trữ hàng loạt. Các linh kiện có cờ `archived` từ V2 vẫn hiển thị trong Kho linh kiện, có nhãn **Đã lưu trữ** và có thể lọc bằng trạng thái. Mỗi dòng có nút xóa; chọn nhiều dòng có thể xóa hàng loạt. Khi xóa, tồn kho và BOM được gỡ, lịch sử điều chỉnh vẫn giữ tên/mã cũ để tra cứu.

## 9. Bảo mật và giới hạn

- Mật khẩu được băm PBKDF2-SHA-256 với salt riêng; không lưu mật khẩu thô.
- Cookie phiên `HttpOnly`, `Secure`, `SameSite=Strict`; thời hạn ghi nhớ tối đa 30 ngày.
- Login giới hạn số lần thử sai; API kiểm tra cùng nguồn; API dữ liệu và file không được service worker cache.
- D1 dùng optimistic version để chặn hai thiết bị ghi đè dữ liệu mới hơn. Khi xung đột, app tải bản mới nhất và yêu cầu người dùng thực hiện lại thao tác.
- Dữ liệu kho lưu trong D1, file kỹ thuật lưu trong R2; chúng không tự đồng bộ lên GitHub. Backup JSON chứa dữ liệu và đường dẫn R2, không nhúng nội dung PDF/hình ảnh. Cần giữ R2 và backup JSON riêng định kỳ.
- Nếu repository cũ từng chứa dữ liệu và sau này chuyển Public, các file đã xóa có thể vẫn tồn tại trong lịch sử commit. Tạo repository Public mới sạch là phương án an toàn hơn.
- Gói này đã tạo mã nguồn và schema; cần tạo D1/R2, bindings và secret trong Cloudflare Dashboard trước khi đăng nhập hoạt động.


## 10. Phân quyền Admin / Thành viên

- Quản trị viên (role `admin`) luôn có toàn quyền; mục Tài khoản & thiết bị chỉ dành cho Admin.
- Thành viên (role `user`) được cấp quyền riêng theo từng tài khoản. Admin có thể bật/tắt quyền xem từng khu vực và quyền thao tác như thêm/sửa/xóa linh kiện, điều chỉnh tồn kho, quản lý danh mục/vị trí/dự án/BOM, sử dụng BOM, tải/xóa tài liệu, kiểm kê, backup và chỉnh sửa cài đặt.
- Quyền thành viên được lưu dưới dạng JSON trong bảng `app_meta` với khóa `user_permissions:<user_id>`; không cần thay đổi cấu trúc D1 hiện tại.
- Mặc định thành viên được xem các khu vực vận hành, thêm/sửa linh kiện, điều chỉnh tồn kho, quản lý dự án/BOM, tải tài liệu và kiểm kê; không được xóa dữ liệu, sửa danh mục/vị trí, xóa file, khôi phục backup, thay đổi cài đặt hoặc quản lý tài khoản.
- Cloudflare Functions kiểm tra quyền ở phía máy chủ đối với dữ liệu kho và R2. Ẩn nút trên giao diện chỉ là lớp hiển thị, không phải lớp bảo mật duy nhất.
- Khi Admin thay đổi quyền, API áp dụng quyền mới ngay ở yêu cầu kế tiếp. Thành viên nên tải lại trang để giao diện cập nhật các mục và nút.

## 11. Liên kết BOM Altium từ GitHub

- Trong **Dự án & BOM → Sửa dự án**, trường **Link file BOM trên GitHub** nhận URL HTTPS từ `github.com` hoặc `raw.githubusercontent.com`.
- Dán link trang file BOM được công cụ đồng bộ GitHub cập nhật. Nút **Mở BOM** sẽ mở trực tiếp file đó trong tab mới.
- D1 chỉ lưu chuỗi URL nhỏ cùng dữ liệu dự án; file BOM thật vẫn nằm trong repository GitHub, không upload vào D1 hoặc R2.
- Nếu repository BOM là Private, người mở file phải có quyền GitHub tương ứng.
- Website không tự xuất hoặc sửa file BOM Altium. ActiveBOM/OutputJob trong Altium tạo file; công cụ đồng bộ GitHub của người dùng đưa file đã xuất lên repository.



## 12. V4 — Project Workspace, client accounts và URL-only documents

V4 chuyển giao diện từ kho linh kiện thuần túy sang workspace quản lý dự án kỹ thuật. Phần kho linh kiện vẫn tồn tại nhưng được cấp quyền độc lập.

- Tên website lấy từ `settings.workspaceName`; Admin sửa tại **Cài đặt → Tên website / workspace**. Tên được dùng trên logo, tiêu đề tab và màn hình đăng nhập.
- Sidebar không còn tab **Vị trí lưu trữ**. Dữ liệu vị trí cũ vẫn được giữ trong D1 để bảo toàn các bản ghi tồn kho và lịch sử; không xóa dữ liệu vị trí.
- Không tải file mới lên D1 hoặc R2 từ form linh kiện. Datasheet, footprint/PCB, symbol, 3D model, hình ảnh, BOM và tài liệu dự án được khai báo bằng URL HTTPS. D1 chỉ lưu URL và nhãn/metadata.
- Với từng link của linh kiện, Admin có thể chọn **Chia sẻ khách** hoặc để **Nội bộ**. Với từng liên kết dự án, cú pháp nhập là `Tên hiển thị | URL | public` hoặc `Tên hiển thị | URL | internal`. BOM ngoài có checkbox chia sẻ riêng.
- Lựa chọn public/internal là quyền hiển thị bên trong website. Nó không thay đổi quyền của GitHub, Google Drive hoặc nhà cung cấp file. Nếu URL trỏ tới private repository, khách vẫn phải được cấp quyền đọc tại nhà cung cấp đó; chỉ có URL không vượt qua được quyền truy cập.
- Tạo tài khoản khách trong **Tài khoản & thiết bị → Vai trò → Khách hàng**. Mở **Tùy chỉnh quyền** để chọn dự án được xem và các quyền xem tiến độ, BOM, tài liệu, kho linh kiện, số lượng tồn kho. Tài khoản khách chỉ nhận dữ liệu của những dự án đã được gán.
- Phân quyền dự án được lưu trong `app_meta` bằng khóa `user_projects:<user_id>`; kiểu tài khoản và quyền lưu trong `user_permissions:<user_id>`. Không cần thay đổi schema D1 hiện tại.
- Quyền xem kho linh kiện và quyền xem số lượng tồn kho là hai quyền riêng. API phía máy chủ lọc dữ liệu dự án, BOM, link nội bộ và tồn kho trước khi trả về; việc ẩn nút trên giao diện không phải lớp bảo mật duy nhất.
- Các file R2 cũ (nếu còn được tham chiếu từ dữ liệu trước V4) không tự bị xóa. Form mới không cung cấp thao tác tải file lên R2; các URL mới nên được đặt tại GitHub, Drive hoặc dịch vụ lưu trữ mà Admin lựa chọn.



## 13. V5 — Personal Engineering Portfolio và Guest Mode

V5 định vị website là portfolio kỹ thuật cá nhân kết hợp workspace quản lý dự án và kho linh kiện.

- Admin đăng nhập tại trang chính để quản lý dữ liệu nội bộ.
- Khách không cần tài khoản: mở `/?view=portfolio` hoặc nhấn **Xem Portfolio với tư cách khách** ở màn hình đăng nhập.
- Admin có thể mở bản xem trước từ biểu tượng quả địa cầu trên thanh công cụ.
- Portfolio phải được bật tại **Cài đặt → Portfolio công khai**. Mặc định tắt.
- Chỉ dự án có `publicVisible=true` mới xuất hiện. Dự án có phần mô tả, ảnh bìa, năm và danh sách công nghệ riêng cho nội dung công khai; mô tả nội bộ và tiến độ nội bộ không được trả về endpoint công khai.
- Chỉ linh kiện có `publicVisible=true` mới xuất hiện trong mục **Linh kiện tiêu biểu**. Không trả về tồn kho, số lượng, vị trí, ghi chú nội bộ hoặc lịch sử điều chỉnh.
- Link datasheet, footprint, symbol, 3D model và ảnh chỉ được hiển thị nếu từng trường có visibility là `public` và linh kiện đã được Admin bật công khai.
- Public API riêng: `GET /api/public/portfolio`. API chỉ trả về các trường đã được whitelist, không trả toàn bộ JSON trong D1.
- Chỉ Admin được bật/tắt công khai dự án, linh kiện và nội dung portfolio. API ghi dữ liệu bảo toàn các cờ công khai cũ khi tài khoản không phải Admin cập nhật dữ liệu khác.
- Cỡ chữ mặc định tăng lên 130%, font ưu tiên Be Vietnam Pro; hỗ trợ tùy chỉnh cỡ chữ trong Cài đặt.
- Giao diện Portfolio có bố cục responsive, tìm kiếm dự án/linh kiện, thẻ dự án, liên kết tài liệu và animation có tôn trọng `prefers-reduced-motion`.
- Màn hình đăng nhập có lối vào Portfolio khách; nút xem trước Portfolio cũng có trong workspace Admin.
- Dữ liệu kho và dự án nội bộ vẫn yêu cầu đăng nhập. Guest Mode chỉ là trang giới thiệu công khai, không có quyền truy cập API quản trị.

### Cách bật Portfolio

1. Đăng nhập Admin.
2. Mở **Cài đặt → Portfolio công khai**, bật chế độ công khai.
3. Nhập tiêu đề, lời giới thiệu, phần giới thiệu bản thân và link liên hệ nếu muốn.
4. Mở từng dự án → Sửa → phần **Hiển thị trong Portfolio**, bật công khai và nhập mô tả/ảnh bìa/công nghệ.
5. Nếu muốn giới thiệu linh kiện, mở form linh kiện và bật **Cho phép khách xem linh kiện này**. Chọn riêng các link tài liệu có thể chia sẻ.
6. Lưu và mở `/?view=portfolio` để kiểm tra như khách truy cập.



## 14. V6 — Inventory repair, motion và Hybrid Portfolio

- Sửa lỗi khiến tab Kho linh kiện không render: `renderComponents()` gọi `matches()` nhưng hàm lọc này bị thiếu trong `assets/js/app.js`. Đã bổ sung lại bộ lọc theo từ khóa, danh mục, vị trí, tình trạng tồn, yêu thích và lưu trữ.
- Tìm kiếm không phân biệt chữ hoa/thường và dấu tiếng Việt; hỗ trợ tra theo mã, tên, MPN, package, hãng, giá trị, thông số, tài liệu và mã footprint.
- Sửa số cột của bảng theo quyền xem tồn kho để không lệch tiêu đề/cột với tài khoản bị giới hạn quyền.
- Gỡ nhánh xử lý click `data-view` trùng lặp, tránh click xuyên từ phần tử con lên thẻ/dòng linh kiện.
- Giữ cơ chế khóa phiên bản khi ghi D1. Nếu hai thiết bị cùng sửa một phiên bản, hệ thống tải dữ liệu mới nhất và yêu cầu thao tác lại thay vì ghi đè âm thầm.
- Bổ sung chuyển cảnh khi đổi trang, hiệu ứng vào bảng linh kiện, hover cho thẻ/nút/điều chỉnh tồn và animation cho modal; tôn trọng `prefers-reduced-motion`.
- Guest Portfolio theo hướng Hybrid: giới thiệu cá nhân, lĩnh vực kỹ thuật, kỹ năng lấy từ dự án công khai, thống kê dự án/linh kiện, thư viện dự án và linh kiện.
- Bump service worker cache sang V6 để trình duyệt tải đúng JS/CSS đã sửa.



## 15. V7 — Editorial Engineering Portfolio & editor UX

- Làm mới trang Portfolio theo phong cách editorial sáng: nền giấy ấm, typography rõ cấp bậc, màu xanh cobalt làm điểm nhấn, hero có hình ảnh dự án hoặc minh họa mạch PCB CSS khi chưa có ảnh.
- Bố cục Portfolio gồm hồ sơ cá nhân, dự án tiêu biểu, thư viện linh kiện, định hướng kỹ thuật và liên hệ. Dự án đầu tiên được trình bày dạng featured case study; các dự án còn lại theo lưới responsive.
- Giữ dữ liệu động từ API công khai; chỉ hiển thị dự án/linh kiện đã bật public, link HTTPS hợp lệ và không hiển thị số lượng tồn kho.
- Tìm kiếm Portfolio hỗ trợ bỏ dấu tiếng Việt và có thông báo khi không có kết quả.
- Thiết kế lại form dự án và form linh kiện theo nhóm thu gọn: thông tin, Portfolio, quyền truy cập, thư viện kỹ thuật và ghi chú. Giữ nguyên các trường dữ liệu và tên field để tương thích hàm lưu hiện có.
- Sửa kích thước checkbox trong form; trước đây selector input đặt width 100% cho checkbox nằm trong field, khiến checkbox và nhãn lệch xa nhau.
- Thêm xem trước ảnh bìa dự án ngay khi dán URL HTTPS.
- Modal có header/footer cố định, vùng nội dung cuộn riêng, hỗ trợ bàn phím và màn hình nhỏ.
- Tinh chỉnh thẻ hoạt động kho gần đây để gọn, cân đối và dễ đọc.
- Bump service worker cache sang V7 để tải đúng giao diện mới.



## 16. V8 — Portfolio Studio & smoother workspace transitions

- Admin có khu vực Portfolio Studio trong Cài đặt để biên tập hồ sơ cá nhân, ảnh đại diện, ảnh Hero, giới thiệu, kỹ năng, thành tựu, kinh nghiệm, học vấn, chứng chỉ và liên kết liên hệ.
- Admin có thể mở bản xem trước đã lưu kể cả khi Portfolio chưa bật công khai; API kiểm tra phiên Admin trước khi trả nội dung nháp.
- Mỗi dự án hỗ trợ case study gồm vai trò, bài toán, giải pháp và kết quả; chỉ trường được whitelist mới được trả về API công khai.
- API Portfolio chỉ xuất dữ liệu đã bật công khai và đã lọc URL HTTPS; không trả về ghi chú nội bộ, số lượng tồn kho, tài khoản hoặc dữ liệu quản trị.
- API dữ liệu bảo toàn các trường Portfolio khi thành viên cập nhật dữ liệu khác; chỉ Admin được thay đổi hồ sơ công khai.
- Chuyển trang workspace dùng Web Animations API, không ép reflow bằng offsetWidth; thời gian chuyển cảnh khoảng 190 ms và tôn trọng prefers-reduced-motion.
- Service worker cache được nâng lên V8 để trình duyệt tải đúng CSS/JS mới.


## 17. V9 — AI Component Import

### Chức năng

- Chỉ Admin được mở **Kho linh kiện → Nhập bằng AI**.
- Đầu vào: URL HTTPS của trang sản phẩm, PDF/ảnh hóa đơn (PDF/JPG/PNG/WebP), hoặc văn bản được dán trực tiếp.
- Với hóa đơn PDF/ảnh, PDF.js trích xuất lớp văn bản; nếu là ảnh scan thì Tesseract.js OCR ngay trên trình duyệt (tiếng Anh + tiếng Việt). Hai thư viện này chỉ được tải khi Admin mở tính năng nhập, không làm chậm lần tải website bình thường. File gốc không được gửi lên API và không tự lưu.
- Cloudflare Pages Function `/api/import/analyze` dùng Workers AI để trích xuất nhiều dòng linh kiện theo JSON Schema. AI không được tự tạo thông số, MPN, số lượng hay giá khi nguồn không có bằng chứng.
- Với MPN nhận diện được, hệ thống tìm ứng viên datasheet PDF trên trang sản phẩm hoặc kết quả web. URL chỉ được điền vào bản nháp nếu có link thực tế; các ứng viên đều hiển thị để Admin kiểm tra.
- Màn hình review cho phép sửa tên, mã nội bộ, MPN, danh mục, package, số lượng, đơn giá, nhà cung cấp, hóa đơn, vị trí kho, datasheet và thông số.
- Phát hiện MPN trùng. Admin có thể tạo mới, cộng số lượng vào linh kiện hiện có hoặc bỏ qua từng dòng.
- Nút **CONFIRM** ghi toàn bộ các dòng trong một lần lưu D1 và tạo nhật ký nhập kho. Không có dữ liệu kho nào được ghi trong bước phân tích.

### Bật Workers AI cho Cloudflare Pages

1. Cloudflare Dashboard → **Workers & Pages** → chọn Pages project đang chạy website.
2. **Settings → Bindings → Add → Workers AI**.
3. Đặt **Variable name** chính xác là `AI`, lưu binding.
4. Redeploy Pages project.
5. Đăng nhập Admin → Kho linh kiện → **Nhập bằng AI** để thử.

Workers AI binding dùng trực tiếp trong Pages Functions qua `context.env.AI.run()`; không cần đưa API key vào mã nguồn. Theo tài liệu Cloudflare, Workers AI có hạn mức miễn phí 10.000 Neurons/ngày; mức vượt hạn mức và chi phí cụ thể phụ thuộc gói/tài khoản và model. Theo dõi mức dùng trong Workers AI Dashboard. Xem: https://developers.cloudflare.com/pages/functions/bindings/ và https://developers.cloudflare.com/workers-ai/platform/pricing/

### Giới hạn cần biết

- Trang sản phẩm phải truy cập công khai bằng HTTPS. Một số website chặn máy chủ tự động hoặc dựng nội dung hoàn toàn bằng JavaScript có thể không đọc được; khi đó hãy tải hóa đơn PDF/ảnh hoặc dán nội dung.
- Hóa đơn scan cần ảnh rõ, đủ sáng; OCR có thể đọc nhầm ký tự. Các trường thiếu sẽ để trống và cần Admin nhập.
- Datasheet là link ứng viên, không phải chứng nhận nội dung PDF. Admin cần mở kiểm tra đúng MPN/revision trước khi xác nhận.
- Link tài liệu được lưu theo cơ chế URL-only hiện tại; website không tự tải PDF datasheet vào D1. File riêng tư vẫn cần quyền truy cập từ nhà cung cấp lưu trữ.
- Mỗi lần phân tích tối đa 25 dòng; PDF đọc tối đa 8 trang; file đầu vào tối đa 20 MB.

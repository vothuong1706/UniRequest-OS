# Bước 3: Lập trình Từng Module, Quản lý Cấu hình & Thiết kế Giao diện

Tài liệu này trình bày bước thứ ba trong quy trình 7 bước phát triển dự án **UniRequest-OS: Nền tảng Quản lý Yêu cầu Đại học (Student Request Management)**: quy chuẩn lập trình từng module, quản lý biến môi trường không ghi cứng trong code, cơ chế dự phòng khi Kestra/Ollama chưa bật và thiết kế giao diện trực quan dễ dùng.

---

## 1. Quy chuẩn Lập trình & Quản lý Biến Môi trường

Khi lập trình `apps/backend-api` và `apps/demo-app`, nhóm tuân thủ các quy tắc:
1. **Tách rõ tầng điều khiển và tầng xử lý nghiệp vụ:** Các controller (`request-controller.ts`, `category-controller.ts`, `upload-controller.ts`, `comment-controller.ts`, `notification-controller.ts`) chỉ phụ trách đọc request, kiểm tra dữ liệu đầu vào và trả HTTP response; toàn bộ truy vấn SQL và logic phân quyền nằm trong `services/`.
2. **Không ghi cứng thông tin cấu hình hay mật khẩu trong code:** Toàn bộ mật khẩu cơ sở dữ liệu, tài khoản quản trị Keycloak, khóa MinIO, khóa webhook Kestra, khóa VAPID và cấu hình AI (`AI_ENABLED`, `OLLAMA_URL`, `OLLAMA_MODEL`, `AI_TIMEOUT_MS`) đều được khai báo mẫu trong [`.env.example`](../../.env.example), truyền qua [`docker-compose.yml`](../../docker-compose.yml) và đọc tập trung tại [`apps/backend-api/src/config/environment.ts`](../../apps/backend-api/src/config/environment.ts).
3. **Đồng bộ múi giờ Việt Nam (`+07:00`):** Toàn bộ container Docker, kết nối PostgreSQL, quy trình Kestra và hàm định dạng thời gian trên giao diện ([`apps/demo-app/src/lib/format.ts`](../../apps/demo-app/src/lib/format.ts)) đều thống nhất dùng múi giờ `Asia/Ho_Chi_Minh (+07:00)`.

---

## 2. Cơ chế Dự phòng An toàn khi Dịch vụ Phụ chưa Bật

Nhóm thiết kế các module kết nối bên ngoài theo hướng không làm gián đoạn thao tác gửi đơn của sinh viên:
- **Dự phòng khi Kestra đang khởi động hoặc mất kết nối (`workflow-service.ts`):** Khi sinh viên tạo yêu cầu mới, dữ liệu đơn và bản ghi lịch sử `SHA-256` được lưu vào PostgreSQL trong giao dịch ACID (`withTransaction`) trước. Nếu lệnh gọi webhook sang Kestra gặp lỗi mạng hoặc quá thời gian chờ (`3s`), hệ thống ghi nhận log cảnh báo và vẫn trả về `201 Created` để đơn nằm an toàn trong hàng đợi của phòng ban.
- **Dự phòng khi máy chủ không chạy Ollama (`agent-runtime.ts` & `ai-triage-service.ts`):** Trang **Trợ lý AI v3.0** (`POST /api/ai/assistant`) gọi `OLLAMA_URL` (`qwen2.5:3b`, JSON-Schema Enum Router) với thời gian chờ mặc định `AI_TIMEOUT_MS` (`45000ms` cho lượt cold-start đầu tiên, trung bình phản hồi `~352ms` sau khi nạp mô hình). Nếu máy chấm thi chưa bật Ollama hoặc không có GPU, hệ thống tự động chuyển sang lõi suy luận tiếng Việt nội bộ dùng chung bộ công cụ truy vấn thật & bộ dựng câu trả lời (`< 5ms`), hỗ trợ cả câu tiếng Việt có dấu và không dấu.
- **Dự phòng khi chạy offline chưa cấu hình Gmail SMTP (`mail-service.ts`):** Khi để trống `SMTP_PASS`, dịch vụ tự bỏ qua gửi email an toàn (`skipped: true`) để toàn bộ quy trình Kestra SLA Watchdog và Daily Report vẫn chạy xanh 100% không cần Internet.

---

## 3. Thiết kế Giao diện Người dùng Trực quan & Dễ Thao tác (`apps/demo-app`)

Giao diện **UniRequest Portal** được nhóm xây dựng bằng `React 19 + Tailwind CSS + Shadcn/UI` với các cải tiến giúp sinh viên và cán bộ thao tác nhanh, ít nhầm lẫn:
1. **Định hướng rõ theo vai trò người dùng:** Màn hình đăng nhập gọn gàng, điều hướng một chạm sang Keycloak SSO; sau khi đăng nhập, thanh điều hướng tự động hiển thị đúng chức năng theo vai trò (*Cổng Sinh viên* hoặc *Cổng Điều hành Phòng ban*).
2. **Trang Trợ lý AI v3.0 chuyên biệt `[I]`:** Tách thành màn hình hội thoại riêng hỗ trợ tra cứu thủ tục 5 phòng ban, thống kê đơn theo RBAC và phân nhóm theo Lớp/Ban từ dữ liệu thật (0% bịa số), không gây rối biểu mẫu tạo đơn.
3. **Chọn Loại yêu cầu trước - tự động khóa đúng Phòng ban:** Sinh viên chọn *Loại yêu cầu* trước để hệ thống tự điền và khóa đúng *Phòng ban tiếp nhận* (đối chiếu lại ở Backend bằng `400 CATEGORY_DEPARTMENT_MISMATCH`), chống gửi nhầm phòng ban.
4. **Cập nhật trực tiếp, bảng gọn 1 dòng & khóa Trao đổi chống spam:** Thông báo mới, trạng thái duyệt đơn và bình luận 2 chiều cập nhật tức thì qua Socket.IO; bảng `Quản lý & Phê duyệt` cắt gọn tiêu đề 1 dòng + `...` đồng bộ chế độ *Gom theo Lớp / Ban*; mục **Trao đổi** chỉ mở khi đơn đã `APPROVED` (`403 COMMENTS_ONLY_WHEN_APPROVED`).
5. **Giữ nguyên dữ liệu khi báo lỗi & Xóa đơn an toàn:** Khi thiếu thông tin bắt buộc, biểu mẫu hiển thị thông báo nhắc lỗi ngay bên dưới trường nhập mà không làm mất nội dung sinh viên đã gõ; thao tác xóa đơn áp dụng cơ chế ẩn độc lập 2 phía (`hidden_by_sender` / `hidden_by_receiver`) kèm hộp thoại xác nhận rõ ràng.
6. **Hiển thị trạng thái toàn vẹn lịch sử & In phiếu xác nhận:** Màn hình chi tiết yêu cầu hiển thị trạng thái kiểm tra chuỗi mã băm **`SHA-256 Verified`** (`audit_integrity.valid = true`) và hỗ trợ sinh viên in phiếu xác nhận yêu cầu.

> Bước tiếp theo: [Bước 4 - Kiểm thử đơn vị (Unit Test)](04-unit-test.md).

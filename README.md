
<p align="center">
  <img src="docs/images/logo-3d.png" width="96" alt="Logo UniRequest-OS" />
</p>

![UniRequest-OS: Nền tảng Quản lý Yêu cầu Đại học (Student Request Management)](docs/images/banner.jpg)

# UniRequest-OS: Nền tảng Quản lý Yêu cầu Đại học (Student Request Management)

> Đồ án dự thi **Olympic Tin học Sinh viên Việt Nam 2026 - Khối Phần mềm Nguồn mở (OLP PMNM 2026)** của đội **NAU_OverFlow** (*Trường Đại học Nghệ An - Khoa Công nghệ Thông tin*): nền tảng tiếp nhận, phân loại tự động và xử lý yêu cầu sinh viên tập trung theo mô hình **DX-OS Open-Core** (`v1.0.1`).
>
> **Thành viên thực hiện:** Nguyễn Đại Thắng · Nguyễn Bá Bổng · Đoàn Văn Lộc | **GVHD:** TS. Nguyễn Văn Dũng
> **Báo cáo hoàn thiện vòng Chung kết:** [`docs/du-thi/NAU_OverFlow_Bao_Cao_Hoan_Thien.docx`](docs/du-thi/NAU_OverFlow_Bao_Cao_Hoan_Thien.docx)

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![OLP PMNM 2026](https://img.shields.io/badge/OLP_PMNM_2026-DX--OS_Open--Core-orange.svg)](https://olp.vn)
[![Docker Compose](https://img.shields.io/badge/Docker-Compose-2496ED.svg)](docker-compose.yml)
[![React 19](https://img.shields.io/badge/Frontend-React_19_PWA-61DAFB.svg)](apps/demo-app/package.json)
[![Node.js](https://img.shields.io/badge/Backend-Node.js_20-339933.svg)](apps/backend-api/package.json)
[![Keycloak](https://img.shields.io/badge/SSO-Keycloak_26-4D4D4D.svg)](config/keycloak/realm-export.json)
[![Kestra](https://img.shields.io/badge/Workflow-Kestra_OSS-7C3AED.svg)](config/kestra/flows)

---

## 1. Bài toán thực tế tại trường đại học & Giải pháp của nhóm

Tại nhiều trường đại học, mỗi học kỳ phát sinh hàng nghìn yêu cầu từ sinh viên và giảng viên như xin giấy xác nhận, gia hạn học phí, phúc khảo bảng điểm hay báo hỏng thiết bị phòng học. Khi tiếp nhận rời rạc qua đơn giấy, email hoặc tin nhắn nhóm, dữ liệu bị phân tán giữa các phòng ban, sinh viên không biết đơn của mình đang ở bước nào, còn cán bộ phải tổng hợp thủ công rất tốn công sức.

Nhóm xây dựng **UniRequest-OS: Nền tảng Quản lý Yêu cầu Đại học (Student Request Management)** theo mô hình **kiến trúc 3 tầng nguồn mở (DX-OS Open-Core)**: tách riêng phần hạ tầng dùng chung (`Keycloak`, `Kong`, `Kestra`, `PostgreSQL`, `MinIO`) khỏi ứng dụng Cổng Quản lý Yêu cầu Đại học (`React 19 PWA` + `Node.js/Express`). Nhờ đó, nhà trường vừa giải quyết được bài toán tiếp nhận và xử lý yêu cầu tập trung, vừa có sẵn nền tảng đăng nhập một lần (SSO), lưu trữ file và điều phối quy trình để phát triển thêm các phần mềm khác trong trường.

### Ai dùng - Dùng cái gì - Dùng như thế nào?

| Ai dùng? (Nhóm người dùng)                              | Dùng cái gì? (Phân hệ trên hệ thống)                                                        | Dùng như thế nào? (Thao tác thực tế)                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| :----------------------------------------------------------- | :-------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sinh viên** (`sinhvien`)                          | **Cổng Sinh viên & Trợ lý AI** (`React 19 PWA` trên máy tính và điện thoại)      | Đăng nhập SSO (`PKCE S256`) -> Chọn **Loại yêu cầu** để hệ thống tự điền & khóa đúng Phòng ban tiếp nhận (chống gửi nhầm ban) -> Đính kèm file minh chứng (kiểm tra chữ ký thật `Magic Bytes` trong RAM trước khi lưu MinIO Private) -> Hỏi **Trợ lý AI v3.0** tra thủ tục/thống kê đơn cá nhân -> Trao đổi bình luận 2 chiều (chỉ mở khi đơn đã `APPROVED` chống spam) & in phiếu xác nhận.   |
| **Cán bộ / Giảng viên** (`canbo`, `giangvien`) | **Cổng Điều hành Phòng ban** (`CTSV`, `KETOAN`, `Phòng Quản trị Thiết bị`...) | Nhận thông báo trực tiếp qua Socket.IO, Web Push VAPID và **Gmail SMTP** (cảnh báo đơn quá hạn SLA & **báo cáo cuối ngày riêng của Ban** không lộ dữ liệu Ban khác) -> Quản lý hàng đợi gọn 1 dòng, lọc/gom hồ sơ theo **Lớp / Nhóm người gửi** (`K11A1`, `k11A2`... đồng bộ từ Keycloak) -> Hỏi **Trợ lý AI v3.0** thống kê lớp/quá hạn SLA -> Phê duyệt/từ chối kèm chuỗi `SHA-256`. |
| **Quản trị viên & Nhà trường** (`admin`)       | **Keycloak Console, Kestra UI & Bảng thống kê `[D]`**                                    | Thêm/sửa cây phòng ban, lớp & email cán bộ trên Keycloak (Portal tự đồng bộ không cần sửa code), giám sát 3 quy trình Kestra (`unirequest.dxos`), xem thống kê 7 ngày (`+07:00`), tải báo cáo CSV trên MinIO và nhận **Email tổng hợp toàn trường cuối ngày (17:30 `Asia/Ho_Chi_Minh`)** qua Gmail SMTP.                                                                                                                       |

---

## 2. Hướng dẫn chạy nhanh (Quick Start)

* [ ] **Yêu cầu môi trường:** Docker Engine `24.0+`, Docker Compose `v2.20+`, GNU Make `4.0+`, RAM `>= 4 GB` *(khuyến nghị `6 GB`; mức tiêu thụ đo thực tế bằng `docker stats` đạt `~2.61–2.66 GiB` trên 8/8 container chạy dài hạn `(healthy)` — tổng 11 service Compose gồm 3 job init/migration one-shot — đã tối ưu JVM Kestra `-Xmx1024m -XX:+UseG1GC`)*.

```bash
git clone https://github.com/vothuong1706/UniRequest-OS.git
cd UniRequest-OS
make build
# Hệ thống tự nạp dữ liệu mẫu khi DB trống (hoặc chạy bất kỳ lúc nào: make seed)
# Đợi các dịch vụ Keycloak, Kong và Kestra khởi tạo xong cấu hình, sau đó chạy kiểm thử:
make unit-test && make test
```

- **Tùy chọn bật Trợ lý AI cục bộ (Ollama) & Gmail SMTP (Kestra):**
  - **Ollama (tùy chọn):** Cài Ollama và chạy `ollama pull qwen2.5:3b` trên máy chủ (mặc định kết nối `OLLAMA_URL=http://host.docker.internal:11434`). Nếu máy chấm thi không có GPU/không bật Ollama, hệ thống tự động chuyển sang bộ xử lý tiếng Việt giữ dấu nội bộ (`< 5ms`), không lỗi.
  - **Gmail SMTP (tùy chọn):** Điền `SMTP_USER`, `SMTP_PASS` (Google App Password 16 ký tự) và `SMTP_ALERT_TO` trong `.env` rồi chạy `docker compose up -d backend`. Khi để trống `SMTP_PASS`, hệ thống tự bỏ qua gửi mail an toàn (`skipped: true`) để chạy offline hoàn toàn.

> Trên Windows WSL2, có thể chạy trực tiếp tệp [`scripts/windows/Start_UniRequest.bat`](scripts/windows/Start_UniRequest.bat).

### Mở Public HTTPS để chia sẻ & dùng thử qua Internet (Nginx Same-Origin Proxy)

Container `frontend` ([`apps/demo-app/nginx.conf`](apps/demo-app/nginx.conf), cổng `:3000`) đã đóng sẵn **Nginx Same-Origin Proxy** hợp nhất giao diện React, Keycloak (`/auth/*`), Kong/Backend (`/api/*`), Socket.IO (`/api/socket.io`) và MinIO (`/api/upload/files/*`) về chung 1 origin để trình duyệt chạy được Web Crypto PKCE `S256` qua HTTPS *(lưu ý: truy cập HTTP bằng IP LAN như `192.168.x.x:3000` sẽ bị trình duyệt chặn PKCE `S256`)*. Hỗ trợ đầy đủ cả **2 cách chia sẻ public từ máy cá nhân** và **2 cách triển khai trên VPS** (xem thêm tại [`docs/operations.md`](docs/operations.md#1-hướng-dẫn-cài-đặt-từ-máy-sạch--mở-demo-https-qua-internet)):

1. **Cách 1 - Cloudflare Quick Tunnel (không cần tài khoản/domain):**

   ```bash
   bash scripts/internet-demo.sh
   ```

   Tự tạo đường dẫn `https://<random>.trycloudflare.com` trỏ thẳng về Nginx `http://localhost:3000`. *(Nếu server miễn phí `trycloudflare.com` báo `429` rate-limit, chuyển sang Cách 2 bên dưới).*
2. **Cách 2 - ngrok HTTPS Tunnel (`ngrok http 3000`):**

   - Cài đặt & nạp token cá nhân **trực tiếp trên máy trạm** *(cấm tuyệt đối đưa authtoken lên Git, `.env` hay tài liệu)*:
     ```bash
     ngrok config add-authtoken <NGROK_AUTHTOKEN_CUA_BAN>   # lưu ngoài repo ở cấu hình cá nhân
     bash scripts/internet-demo.sh ngrok                   # hoặc chạy: ngrok http 3000
     ```
   - Giữ nguyên `Host` header mặc định *(không thêm `--host-header=rewrite`)* để Keycloak PKCE `S256` nhận đúng tên miền `https://*.ngrok-free.app`. Lần đầu mở trên trình duyệt lạ, bấm **Visit Site** 1 lần để qua màn hình chào bản miễn phí.
3. **VPS có tên miền riêng (Caddy Automatic HTTPS trong Docker):**

   ```bash
   PUBLIC_DOMAIN=unirequest.domain.vn bash scripts/internet-demo.sh caddy
   ```
4. **VPS đã cài sẵn Nginx ở cổng `80/443` (Reverse Proxy về `:3000`):**

   ```nginx
   server {
       listen 443 ssl http2;
       server_name unirequest.domain.vn;
       client_max_body_size 25m;

       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection "upgrade";
       }
   }
   ```

### Tài khoản dùng thử (`config/keycloak/realm-export.json`)

| Tài khoản          |          Mật khẩu          | Vai trò      | Nhóm trên Keycloak | Phạm vi truy cập dữ liệu                                         |
| :------------------- | :--------------------------: | :------------ | :------------------- | :------------------------------------------------------------------- |
| `sinhvien`         |        `Admin@123`        | `sinhvien`  | `/Lớp/K11A1`      | Chỉ xem và quản lý các yêu cầu do chính mình gửi           |
| `sinhvien2`        |          `123456`          | `sinhvien`  | `/Lớp/k11A2`      | Tách biệt hoàn toàn dữ liệu với tài khoản `sinhvien`      |
| `canbo`            |          `123456`          | `canbo`     | `/CTSV`            | Tiếp nhận, phản hồi và duyệt yêu cầu gửi về Ban `CTSV`   |
| `giangvien`        |          `123456`          | `giangvien` | `/KETOAN`          | Tiếp nhận, phản hồi và duyệt yêu cầu gửi về Ban `KETOAN` |
| *Admin hệ thống* | *Khai báo trong `.env`* | `admin`     | Keycloak Console     | Quản trị toàn hệ thống qua Keycloak Console                     |

### Địa chỉ truy cập các dịch vụ

| Dịch vụ                                       | Địa chỉ truy cập                                                | Ghi chú                                                                                                |
| :---------------------------------------------- | :------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------ |
| **UniRequest Portal (Giao diện chính)** | [http://localhost:3000](http://localhost:3000)                       | Cổng giao diện cho người dùng (Nginx tự chuyển tiếp `/api` và `/auth`)                     |
| **Kestra Workflow Engine UI**             | [http://localhost:8085](http://localhost:8085)                       | `KESTRA_BASIC_AUTH_USER` / `KESTRA_BASIC_AUTH_PASSWORD` trong `.env`                              |
| **Keycloak Admin Console**                | [http://localhost:8080](http://localhost:8080)                       | `KC_ADMIN_USER` / `KC_ADMIN_PASSWORD` trong `.env`                                                |
| **MinIO S3 Console**                      | [http://localhost:9001](http://localhost:9001)                       | `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` trong `.env`                                            |
| **Kong API Gateway (Health Check)**       | [http://localhost:8000/api/health](http://localhost:8000/api/health) | Kong chỉ chuyển tiếp `/api/*` và `/auth/*` *(đường dẫn gốc `/` không mở giao diện)* |

---

## 3. Cấu trúc hệ thống & Lựa chọn công nghệ nguồn mở

Hệ thống được nhóm chia thành **3 tầng rõ ràng**:

- **Tầng 1 - Hạ tầng dịch vụ lõi (Headless Core):** Gồm `Keycloak 26.0` (đăng nhập SSO và quản lý cây phòng ban), `Kong Gateway` (cổng API kiểm tra giới hạn truy cập Rate-Limit và gắn mã truy vết `X-Correlation-ID`), `Kestra OSS` (điều phối quy trình tự động bằng YAML), `PostgreSQL 16` (lưu trữ dữ liệu và lịch sử xử lý) cùng `MinIO S3` (lưu trữ file đính kèm và báo cáo CSV).
- **Tầng 2 - Các module nghiệp vụ dùng chung `H-P-D-I`:** Cung cấp các dịch vụ xử lý phân quyền theo nhóm người dùng `[H]`, định tuyến quy trình và danh mục `[P]`, kiểm tra file cùng lịch sử dữ liệu `[D]`, và gợi ý phân loại bằng AI `[I]`.
- **Tầng 3 - Ứng dụng Cổng Quản lý Yêu cầu Đại học (UniRequest Portal):** Giao diện `React 19 PWA` kết hợp `Express REST API`, kết nối đồng nhất qua Nginx Same-Origin (`:3000`) và cổng Kong (`:8000`).

![Sơ đồ kiến trúc 3 tầng của UniRequest-OS](docs/images/architecture-animated.svg)

> Xem thêm: [Báo cáo hoàn thiện NAU_OverFlow (.docx)](docs/du-thi/NAU_OverFlow_Bao_Cao_Hoan_Thien.docx) · [Hướng dẫn đọc tài liệu](docs/README.md) · [Hồ sơ dự thi OLP PMNM 2026](docs/du-thi/README.md) · [Quá trình nghiên cứu &amp; kiểm thử 7 bước SDLC](docs/research/README.md) · [Thiết kế kiến trúc &amp; Cơ sở dữ liệu](docs/architecture.md) · [Bộ sơ đồ UML 2.x](docs/uml.md) · [Hướng dẫn vận hành &amp; kết quả kiểm thử](docs/operations.md) · [Hỏi - Đáp kỹ thuật](docs/hoi-dap-hoi-dong.md).

| Nhóm chức năng                  | Công nghệ sử dụng                                                                               |            Giấy phép OSI            | Vai trò trong dự án                                                                                                                                                                                                                                                                                                               |
| :--------------------------------- | :-------------------------------------------------------------------------------------------------- | :-----------------------------------: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đăng nhập & Phân nhóm `[H]` | **Keycloak** `26.0`                                                                         |            `Apache-2.0`            | Xác thực OIDC PKCE `S256`, cấp token JWT `RS256`, quản lý cây Group phòng ban                                                                                                                                                                                                                                             |
| Cổng API & Reverse Proxy          | **Kong OSS** `3.7.1` + Nginx + Caddy                                                        |        `Apache-2.0`, `BSD`        | Chuyển tiếp `/api`, `/auth`, Socket.IO, giới hạn tần suất gọi API & hỗ trợ HTTPS                                                                                                                                                                                                                                        |
| Điều phối quy trình `[P]`    | **Kestra OSS** `v2.0.11` (`unirequest.dxos`) + **Nodemailer**                       |  **`Apache-2.0`**, `MIT-0`  | Chạy 3 quy trình YAML: tiếp nhận đơn mới, quét cảnh báo quá hạn SLA (chuông Web + Gmail SMTP) và báo cáo CSV cuối ngày kèm **Gmail 2 cấp** (riêng từng Ban + Ban Giám hiệu)                                                                                                                            |
| Cơ sở dữ liệu `[D]`          | **PostgreSQL** `16-alpine`                                                                  |            `PostgreSQL`            | Lưu **7 bảng tác nghiệp cốt lõi** + 1 bảng `request_embeddings` dự phòng hạ tầng RAG `v1.1` (13 SQL migrations `01..13`), giao dịch ACID + khóa hàng `FOR UPDATE`, cột `sender_group` đồng bộ lớp từ Keycloak, xóa đơn độc lập 2 phía và nối mã băm `SHA-256` cho lịch sử xử lý |
| Lưu trữ file `[D]`             | **MinIO S3** (`pgsty/silo:RELEASE.2026-11-12T00-00-00Z`) + **`@aws-sdk/client-s3`** | `AGPL-3.0-or-later`, `Apache-2.0` | Lưu trữ file minh chứng ở bucket Private kèm chữ ký HMAC ngắn hạn + kiểm soát BOLA/IDOR *(chạy container tách biệt qua S3 HTTP nên không xung đột `Apache-2.0`; `npm audit --omit=dev` đạt **0 lỗ hổng**)*                                                                                         |
| Trợ lý AI `[I]`                | **Ollama** (`qwen2.5:3b` Enum Router) + Hybrid Catalog                                      |                `MIT`                | Trang **Trợ lý AI v3.0** tra cứu hồ sơ & hướng dẫn thủ tục theo RBAC, phản hồi `~352ms`, cấu hình ngoài [`config/ai/assistant-config.json`](config/ai/assistant-config.json)                                                                                                                                 |
| Giao diện & Máy chủ API         | **React 19 PWA**, Node.js `20`, Express                                                     |                `MIT`                | Giao diện Sáng/Tối, hỗ trợ cài đặt PWA, cập nhật trực tiếp qua Socket.IO & Web Push VAPID                                                                                                                                                                                                                                |

### Cách nhóm áp dụng các nguyên tắc thiết kế nguồn mở

| Nguyên tắc thiết kế                                  | Cách nhóm thực hiện trong dự án                                                                                                                                                                                       | Tệp mã nguồn & cấu hình                                                                                                                                                                                                       |
| :------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Kết nối các phần mềm nguồn mở chuẩn** | Sử dụng image chính thức của `Keycloak`, `Kong`, `Kestra`, `PostgreSQL`, `MinIO` và cấu hình qua script tự động.                                                                                       | [`docker-compose.yml`](docker-compose.yml), [`kong-setup.sh`](kong-setup.sh), [`config/kestra/flows/`](config/kestra/flows)                                                                                                     |
| **2. Tách phần hạ tầng lõi khỏi giao diện** | Tầng hạ tầng không gắn chặt vào giao diện; ứng dụng Cổng Quản lý Yêu cầu giao tiếp hoàn toàn qua `/api` và `/auth`.                                                                                  | [`docs/architecture.md`](docs/architecture.md), [`apps/demo-app/nginx.conf`](apps/demo-app/nginx.conf)                                                                                                                           |
| **3. Liên kết mạch lạc `H -> P -> D -> I`**  | Từ tài khoản và nhóm Keycloak `[H]` → định tuyến về đúng phòng ban & chạy quy trình Kestra `[P]` → lưu CSDL có mã băm `SHA-256` & kiểm tra file `[D]` → gợi ý phân loại bằng AI `[I]`. | [`request-service.ts`](apps/backend-api/src/services/request-service.ts), [`audit-hash-chain.ts`](apps/backend-api/src/utils/audit-hash-chain.ts), [`ai-triage-service.ts`](apps/backend-api/src/services/ai-triage-service.ts) |
| **4. Tuân thủ 100% giấy phép chuẩn OSI**      | Chọn **Kestra OSS (`Apache-2.0`)** thay cho n8n (*Sustainable Use License*); giao tiếp với MinIO qua giao thức S3 HTTP độc lập.                                                                            | [`LICENSE`](LICENSE), [`NOTICE`](NOTICE), [`sdlc-compliance-hygiene.test.ts`](apps/backend-api/tests/sdlc-compliance-hygiene.test.ts)                                                                                           |

---

## 4. Các chức năng chính & Luồng xử lý yêu cầu

- **`[H]` Quản lý người dùng & tương tác:** Đăng nhập tập trung qua Keycloak SSO; tự động trích xuất nhãn Lớp/Nhóm người gửi (`sender_group`: `K11A1`, `k11A2`...) từ Keycloak; bảng `Quản lý & Phê duyệt` cắt gọn 1 dòng + `...` hỗ trợ gom nhóm theo Lớp/Ban; mục **Trao đổi** chỉ mở khi đơn đã `APPROVED` để chống spam; thông báo realtime qua Socket.IO, Web Push VAPID và **Gmail SMTP** (tự lấy email cán bộ theo Ban từ Keycloak, tự bỏ qua an toàn khi chạy offline).
- **`[P]` Định tuyến phòng ban động & quy trình tự động:** Form tạo yêu cầu chọn **Loại yêu cầu** trước để tự động điền & khóa đúng Phòng ban (`CATEGORY_DEPARTMENT_MISMATCH` ở Backend); đồng bộ cây phòng ban động từ Keycloak (`/api/departments`), xóa đơn độc lập 2 phía (`hidden_by_sender` / `hidden_by_receiver`); 3 quy trình Kestra giám sát SLA (chống lặp 6h + gửi Gmail) và xuất báo cáo CSV cuối ngày kèm **Email 2 cấp chuẩn Zero-Trust** (Tầng 1 gửi riêng số liệu & top 5 đơn tồn cho từng Phòng ban qua email thật trên Keycloak; Tầng 2 gửi tổng hợp toàn trường về Ban Giám hiệu).
- **`[D]` Bảo vệ dữ liệu & thống kê báo cáo:** Lưu lịch sử xử lý kèm mã băm `SHA-256` nối tiếp (`prev_hash -> entry_hash`) trong bảng `request_audit_logs`; kiểm tra định dạng file thật (`Magic Bytes`) trong RAM trước khi lưu MinIO Private + chữ ký HMAC ngắn hạn; bảng thống kê 7 ngày và báo cáo CSV cuối ngày.
- **`[I]` Trợ lý AI v3.0 (`POST /api/ai/assistant`) & Phân tuyến tiếng Việt:** Kiến trúc **Ultra-Lean JSON-Schema Enum Router** trên `Ollama qwen2.5:3b` (đạt `34/34` kịch bản Live Eval, TB `~352ms`/lượt trong môi trường thử nghiệm) kết hợp **Hybrid Catalog** từ dữ liệu thật (`request_categories` + 5 Phòng ban Keycloak), đọc toàn bộ cấu hình prompt/danh mục từ [`config/ai/assistant-config.json`](config/ai/assistant-config.json), tự động phân nhóm theo Lớp người gửi (với Cán bộ) hoặc Phòng ban tiếp nhận (với Sinh viên), chống Prompt Injection, chống lộ thông tin hạ tầng và có bộ dự phòng nội bộ khi không bật Ollama.

**Luồng xử lý một yêu cầu:** Sinh viên hỏi **Trợ lý AI v3.0** (nếu cần) rồi chọn **Loại yêu cầu** (tự động khóa đúng Phòng ban) và đính kèm minh chứng (kiểm tra `Magic Bytes` trong RAM) -> Cổng Kong kiểm tra Rate-Limit (`120 req/phút`), chặn tuyến nội bộ `/api/internal/*` (`403`) và gắn `X-Correlation-ID` -> Express Backend (`auth-middleware.ts`) xác minh chữ ký JWT `RS256` từ Keycloak, tự trích nhãn lớp `sender_group` và lưu PostgreSQL kèm mã băm `SHA-256` -> Kestra tiếp nhận sự kiện vòng đời (`fetch` timeout 3s), giám sát quá hạn SLA (Socket.IO + Web Push + Gmail) và gửi báo cáo cuối ngày 2 cấp -> Cán bộ đúng phòng ban phê duyệt/từ chối -> Trạng thái cập nhật tức thì cho sinh viên và mở mục **Trao đổi** khi đơn đã `APPROVED`.

---

## 5. Hình ảnh giao diện thực tế & Kết quả kiểm thử

Toàn bộ ảnh dưới đây được nhóm chụp trực tiếp khi chạy hệ thống `v1.0.1` trên Docker/WSL2 và truy cập từ điện thoại qua kết nối HTTPS (xem danh sách đầy đủ 14 ảnh tại [`docs/images/README.md`](docs/images/README.md)):

|                                     Tạo yêu cầu & khóa Phòng ban                                     |                                  Trợ lý AI v3.0 & cảnh báo SLA                                  |                                  Bảng gọn 1 dòng & gom theo Lớp (`CTSV`)                                  |                                        Chi tiết duyệt & chuỗi `SHA-256`                                        |
| :--------------------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------------: |
| [![Tạo yêu cầu khóa Ban](docs/images/screenshots/TaoYeuCau.png)](docs/images/screenshots/TaoYeuCau.png) | [![Trợ lý AI v3.0](docs/images/screenshots/TroLyAI_v3.png)](docs/images/screenshots/TroLyAI_v3.png) | [![Quản lý CTSV gom theo Lớp](docs/images/screenshots/CTSV_Group.png)](docs/images/screenshots/CTSV_Group.png) | [![Chi tiết đơn SHA-256](docs/images/screenshots/ChiTiet_SHA256.png)](docs/images/screenshots/ChiTiet_SHA256.png) |

| Lệnh kiểm tra                    | Nội dung kiểm thử trong dự án                                                                                                                                                                                                                                                                                                                                                                                                                                     | Kết quả chạy thực tế                                                   |
| :--------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------- |
| `make unit-test`                 | Chạy Vitest + Supertest kiểm tra phân quyền, giao dịch ACID `FOR UPDATE`, vòng đời danh mục (chặn danh mục ẩn/đang tham chiếu), Trợ lý AI v3.0, khóa Trao đổi chống spam, Gmail SMTP 2 cấp, chống BOLA/Signing Oracle, chống SSRF Web Push, bảo mật OWASP & CORS (`trycloudflare`/`ngrok`), tệp `Magic Bytes`, chữ ký HMAC S3, `/api/metrics` & JSON log, Nginx headers, dữ liệu mẫu, giao diện bảng & mã băm `SHA-256` | Backend `116/116` + Frontend `12/12` (**128/128 bài test PASS**) |
| `make lint`                      | Kiểm tra kiểu dữ liệu TypeScript `tsc`, ESLint, Prettier, đóng gói giao diện Vite PWA, cấu hình Docker Compose, tệp JSON Keycloak, Seed Data & AI Config                                                                                                                                                                                                                                                                                                  | **Đạt 100%**                                                        |
| `make test`                      | Kiểm thử tích hợp 7 bước trên 8/8 container chạy dài hạn `(healthy)` (Kong, OIDC, Health `200`/`503`, chặn 401 khi thiếu JWT/chữ ký tệp, chặn 403 `/api/internal/*` từ Nginx/Kong, MinIO, PWA, Socket.IO, 3 Kestra flows)                                                                                                                                                                                                                     | **7/7 bước PASS**                                                   |
| `npm audit --omit=dev`           | Kiểm tra lỗ hổng chuỗi cung ứng production cho cả Backend (`@aws-sdk/client-s3`, `engine.io@6.6.13`, `ws@8.23.1`) và Frontend (`ws@8.23.1`) tích hợp trong CI GitHub Actions                                                                                                                                                                                                                                                                          | **0 vulnerabilities (Backend & Frontend)**                            |
| `eval-ai.js`                     | Đánh giá trực tiếp Trợ lý AI v3.0 trên dữ liệu thật PostgreSQL + Keycloak + Ollama `qwen2.5:3b` (đơn lượt, đa lượt 3 bước, không dấu, chống Prompt Injection)                                                                                                                                                                                                                                                                                 | **34/34 PASS (100%), TB `352ms`**                                   |
| `make seed`                      | Nạp dữ liệu mẫu idempotent từ tệp ngoài [`config/seed/demo-data.json`](config/seed/demo-data.json) (15 danh mục, 18 yêu cầu rải 7 ngày, chuỗi `SHA-256` hợp lệ 100%)                                                                                                                                                                                                                                                                                 | **18/18 chuỗi SHA-256 hợp lệ**                                     |
| `make backup` / `make restore` | Sao lưu đủ 3 CSDL (`postgres`, `kestra`, `kong`) + MinIO kèm tệp đối chiếu mã băm `SHA256SUMS` và kiểm tra khôi phục (`MODE=apply` khi khôi phục thật)                                                                                                                                                                                                                                                                                      | **Khôi phục toàn vẹn 100%**                                       |

---

## 6. Hướng phát triển tiếp theo

- **Kho dữ liệu thống kê nhiều năm học (Lakehouse):** Kết hợp thêm `Redpanda`, `Apache Iceberg` và `Trino/DuckDB` để đồng bộ dữ liệu yêu cầu qua các năm học phục vụ báo cáo tổng hợp cho nhà trường mà không làm chậm cơ sở dữ liệu PostgreSQL đang chạy hằng ngày.
- **Trợ lý AI tra cứu quy chế nhà trường (RAG + Qdrant):** Tích hợp cơ sở dữ liệu vector `Qdrant` để nạp sổ tay sinh viên và quy chế đào tạo, giúp hệ thống trích dẫn đúng điều khoản quy định khi hướng dẫn sinh viên hoặc gợi ý câu trả lời cho cán bộ.
- **Tăng cường bảo mật & giám sát vận hành:** Bổ sung xác thực hai lớp (`WebAuthn/TOTP`) cho tài khoản cán bộ và quản trị viên, bổ sung tài liệu OpenAPI tự động và bảng theo dõi tài nguyên máy chủ bằng `Prometheus + Grafana`.

---

## Giấy phép nguồn mở, Minh bạch AI & Lịch sử phiên bản

- **Đội dự thi:** **NAU_OverFlow** (Nguyễn Đại Thắng, Nguyễn Bá Bổng, Đoàn Văn Lộc - GVHD: TS. Nguyễn Văn Dũng, Khoa CNTT, Trường Đại học Nghệ An) - **Olympic Tin học Sinh viên Việt Nam 2026 - Khối Phần mềm Nguồn mở (OLP PMNM 2026)**.
- **Giấy phép & Quản trị OSS:** Phát hành theo giấy phép **[Apache License 2.0](LICENSE)** kèm **[`NOTICE`](NOTICE)**, **[`CHANGELOG.md`](CHANGELOG.md)**, **[`CONTRIBUTING.md`](CONTRIBUTING.md)** và **[`SECURITY.md`](SECURITY.md)**; toàn bộ 120 tệp `.ts/.tsx` có header `SPDX-License-Identifier: Apache-2.0`.
- **Tính độc lập của mã nguồn & Minh bạch sử dụng AI:** Toàn bộ mã nguồn ứng dụng, cơ chế đồng bộ phòng ban & lớp từ Keycloak, Trợ lý AI v3.0, tích hợp Kestra + Gmail SMTP 2 cấp và bộ 128 bài kiểm thử tự động ([`docs/research/README.md`](docs/research/README.md)) do nhóm tự nghiên cứu, lập trình và chạy kiểm tra thực tế. Các hình ảnh minh họa tạo bằng AI trong `docs/images/`, chức năng AI `[I]` và việc dùng công cụ AI hỗ trợ rà soát mã nguồn/tài liệu đều được nhóm ghi rõ tại [`docs/images/README.md`](docs/images/README.md) và [`NOTICE`](NOTICE).
- **Lịch sử cập nhật ([`CHANGELOG.md`](CHANGELOG.md) - chi tiết 9 giai đoạn tại [`docs/du-thi/ke-hoach-phat-trien.md`](docs/du-thi/ke-hoach-phat-trien.md)):**
  - `v1.0.1` (*Gia cố bảo mật, toàn vẹn dữ liệu & giám sát nội bộ*): Bọc ghi nhận/duyệt đơn & chuỗi `SHA-256` trong giao dịch ACID (`withTransaction` + `SELECT ... FOR UPDATE`, chặn `PENDING -> PENDING`), vá triệt để BOLA/IDOR tải tệp qua `Bearer JWT` + Signing Oracle trên `POST /api/requests`, chặn Blind SSRF 2 lớp ở Web Push, thay `minio` bằng `@aws-sdk/client-s3` (`Apache-2.0`) và cập nhật chuỗi `engine.io@6.6.13`/`ws@8.23.1` đưa `npm audit --omit=dev` về **0 lỗ hổng** trên cả Backend & Frontend (tích hợp CI), bổ sung hỗ trợ `ngrok` (`*.ngrok-free.app`/`*.ngrok-free.dev`) vào `realm-export.json` & CORS, chặn gửi đơn vào danh mục đang Ẩn (`400 CATEGORY_INACTIVE`) & chặn xóa cứng danh mục đã tham chiếu (`409 CATEGORY_IN_USE`), siết kiểm tra JWT (`iss`/`azp`/`typ`, gỡ lộ lỗi thô ở `401`), `/api/health` trả `503 DEGRADED`, khóa 6 cổng quản trị về `127.0.0.1`, bổ sung `healthcheck` đạt **8/8 container chạy dài hạn `(healthy)`**, giữ đầy đủ security headers ở `nginx.conf`, bổ sung JSON structured logging + `GET /api/metrics` (JSON & Prometheus), `AppErrorBoundary` + `React.lazy` giảm bundle chính từ `594.5 kB` xuống `394.7 kB` và nâng bộ kiểm thử lên **128/128 PASS** (**120** tệp SPDX).
  - `v1.0.0` (*Bản phát hành dự thi hoàn chỉnh*): Bổ sung trang **Trợ lý AI v3.0** (Ultra-Lean Enum Router trên `qwen2.5:3b`, `34/34` Live Eval PASS TB `352ms`, cấu hình ngoài `config/ai/assistant-config.json`), đồng bộ nhãn lớp `sender_group` động từ Keycloak (`K11A1`, `k11A2`...), khóa nhất quán Loại yêu cầu <-> Phòng ban trên form tạo đơn, khóa mục Trao đổi chỉ mở khi `APPROVED` chống spam, tối ưu bảng `Quản lý & Phê duyệt` gọn 1 dòng + `...` đồng bộ chế độ Gom nhóm, tích hợp **Gmail SMTP 2 cấp** (`nodemailer`) cho Kestra SLA Watchdog & Daily Report (riêng từng Ban + Ban Giám hiệu), tối ưu JVM Kestra `-Xmx1024m`, dữ liệu mẫu idempotent `config/seed/demo-data.json`, MinIO Private + HMAC Signed URL, chặn `/api/internal/*` (403), chuẩn hóa SPDX và đạt **108/108** unit tests.
  - `v0.9.0` (*Giai đoạn 7*): Bổ sung API gợi ý phân loại AI `[I]` (`POST /api/requests/ai-suggest`), hỗ trợ chạy thử qua Internet HTTPS (`Same-Origin Proxy` + `Caddyfile`), kiểm tra chữ ký file thật `Magic Bytes`, lưu mã băm lịch sử `SHA-256` và cặp lệnh `make backup`/`restore`.
  - `v0.7.0` (*Giai đoạn 6*): Đồng bộ danh sách phòng ban động từ cây Group Keycloak, tách danh mục thủ tục theo từng phòng ban, hỗ trợ xóa đơn độc lập 2 phía và tích hợp 3 quy trình tự động trên Kestra (`unirequest.dxos`).
  - `v0.6.0` (*Giai đoạn 5*): Dựng hạ tầng Docker Compose đồng bộ, tích hợp SSO OIDC (`PKCE S256`), bình luận trao đổi 2 chiều, thông báo trực tiếp qua Socket.IO đi qua cổng Kong và thông báo đẩy Web Push VAPID.
  - `v0.1.0 -> v0.5.0` (*Giai đoạn 0 -> 4*): Khởi tạo cấu trúc dự án trên WSL2/Docker (`apps/`, `config/`, `scripts/`, `docs/`), cấu hình `PostgreSQL 16`, `Keycloak`, `Kong Gateway` (`/auth/*`, `/api/*`), `MinIO S3`, `Express API`, giao diện `React PWA` và tối ưu multi-stage `Dockerfile`.

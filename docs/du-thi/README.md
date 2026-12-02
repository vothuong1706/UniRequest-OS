# Hồ sơ Dự thi OLP Phần mềm Nguồn mở 2026 - UniRequest-OS

Thư mục `docs/du-thi/` tổng hợp các tài liệu phục vụ cuộc thi **Olympic Tin học Sinh viên Việt Nam 2026 - Khối Phần mềm Nguồn mở (OLP PMNM 2026)** của nhóm sinh viên nghiên cứu và phát triển dự án **UniRequest-OS: Nền tảng Quản lý Yêu cầu Đại học (Student Request Management)**.

---

## 1. Danh mục Tài liệu trong `docs/du-thi/`

| Tệp tài liệu | Nội dung chính |
| :--- | :--- |
| [`NAU_OverFlow_Bao_Cao_Hoan_Thien.docx`](NAU_OverFlow_Bao_Cao_Hoan_Thien.docx) | Báo cáo sản phẩm dự thi vòng Chung kết OLP PMNM 2026 bản hoàn thiện của đội **NAU_OverFlow** (Trường Đại học Nghệ An). |
| [`pof-checklist.md`](pof-checklist.md) | Bảng tự rà soát 6 tiêu chí Phần mềm Nguồn mở (quản lý mã nguồn Git, giấy phép `Apache-2.0`, phiên bản phát hành, cài đặt từ mã nguồn qua `.env`, sử dụng thư viện/Docker image gốc không đóng gói `node_modules/`, tài liệu hướng dẫn) kèm lệnh kiểm tra thực tế trên kho mã nguồn. |
| [`ke-hoach-phat-trien.md`](ke-hoach-phat-trien.md) | Quá trình nhóm sinh viên nghiên cứu và phát triển dự án qua các giai đoạn (`v0.1.0` -> `v1.0.1`), bảng phân chia hạng mục ưu tiên và định hướng phát triển tiếp theo. |
| [`hoi-dap-hoi-dong.md`](hoi-dap-hoi-dong.md) | 18 câu hỏi thường gặp & phản biện chuyên sâu về kiến trúc 3 tầng, giấy phép nguồn mở, bảo mật, AI, vận hành thực tế kèm đường dẫn tới mã nguồn và bài kiểm thử. |

---

## 2. Liên kết nhanh tới Tài liệu Kỹ thuật & Nghiên cứu 7 Bước SDLC

- **Trang chủ dự án & Hướng dẫn chạy nhanh:** [`README.md`](../../README.md)
- **Tổng quan hệ thống tài liệu:** [`docs/README.md`](../README.md)
- **Quy trình nghiên cứu & phát triển 7 bước SDLC (`128/128` bài test):** [`docs/research/README.md`](../research/README.md)
  - [Bước 1: Phân tích yêu cầu bài toán đại học](../research/01-phan-tich-yeu-cau.md)
  - [Bước 2: Thiết kế kiến trúc 3 tầng & CSDL (7 bảng tác nghiệp + 1 bảng dự phòng RAG)](../research/02-thiet-ke-kien-truc.md)
  - [Bước 3: Lập trình từng module & Giao diện người dùng](../research/03-lap-trinh-tung-module.md)
  - [Bước 4: Kiểm thử đơn vị (Unit Test)](../research/04-unit-test.md)
  - [Bước 5: Rà soát mã nguồn & Kiểm thử tích hợp](../research/05-review-kiem-thu.md)
  - [Bước 6: Kiểm tra an toàn thông tin](../research/06-kiem-tra-bao-mat.md)
  - [Bước 7: Đóng gói Docker Compose & Bàn giao](../research/07-dong-goi-ban-giao.md)
- **Thiết kế kiến trúc & CSDL PostgreSQL:** [`docs/architecture.md`](../architecture.md)
- **Hướng dẫn vận hành & Quy trình Kestra:** [`docs/operations.md`](../operations.md)
- **Bộ 6 sơ đồ UML 2.x:** [`docs/uml.md`](../uml.md)
- **Danh mục hình ảnh & 14 ảnh chụp giao diện thực tế:** [`docs/images/README.md`](../images/README.md)

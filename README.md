# Ứng dụng Quản lý Công việc Cá nhân trên Cloud

Dự án môn **Cloud Computing**: Xây dựng, đóng gói Docker và triển khai ứng dụng web quản lý công việc cá nhân lên nền tảng đám mây, kết nối cơ sở dữ liệu PostgreSQL bền vững, quản lý cấu hình bảo mật qua biến môi trường và giám sát vận hành (Observability).

---

## 1. Mô tả Project & Thành viên Nhóm

* **Đề tài:** Ứng dụng web quản lý công việc cá nhân (**CloudTask**).
* **Tên nhóm:** **soaw1110** (Nhóm 5 sinh viên).
* **URL Ứng dụng hoạt động 24/7 trên Microsoft Azure (HTTPS):** **https://cloudtask-app.wittycoast-cae2352e.eastasia.azurecontainerapps.io**
* **Health Check trực tiếp:** https://cloudtask-app.wittycoast-cae2352e.eastasia.azurecontainerapps.io/health
* **Metrics giám sát trực tiếp:** https://cloudtask-app.wittycoast-cae2352e.eastasia.azurecontainerapps.io/metrics
* **Chức năng chính:**
  1. Tạo tài khoản và đăng nhập bảo mật (mã hóa mật khẩu `bcrypt`, xác thực `JWT`), kèm sẵn **Tài khoản Demo & dữ liệu mẫu** cho giảng viên kiểm thử.
  2. Thêm công việc mới (biểu tượng, tên, mô tả, thời hạn, thời gian dự kiến, danh mục).
  3. Xem danh sách công việc cá nhân.
  4. Cập nhật thông tin hoặc đánh dấu nhanh trạng thái công việc.
  5. Xóa công việc.
  6. Lọc công việc theo trạng thái `Chưa hoàn thành` và `Đã hoàn thành`.
  7. Lưu dữ liệu bền vững trên **PostgreSQL**.
  8. Kiểm tra sức khỏe hệ thống qua `GET /health` và xem thông số tài nguyên/request qua `GET /metrics`.

### Danh sách thành viên nhóm `soaw1110` (5 sinh viên)

| STT | Họ và tên | MSSV | Vai trò phụ trách | Tỷ lệ đóng góp |
| :-: | :--- | :--- | :--- | :-: |
| 1 | *(Điền tên TV 1)* | *(MSSV)* | Backend API & Xác thực bảo mật | 20% |
| 2 | *(Điền tên TV 2)* | *(MSSV)* | Thiết kế Database & Dữ liệu mẫu | 20% |
| 3 | *(Điền tên TV 3)* | *(MSSV)* | Giao diện Frontend & Tích hợp API | 20% |
| 4 | *(Điền tên TV 4)* | *(MSSV)* | Docker hóa, CI/CD & Triển khai Cloud | 20% |
| 5 | *(Điền tên TV 5)* | *(MSSV)* | Kiểm thử T1–T7, Giám sát, Chi phí & Báo cáo | 20% |

---

## 2. Sơ đồ Kiến trúc

![Sơ đồ kiến trúc hệ thống](docs/architecture.png)

---

## 3. Công nghệ và Dịch vụ Cloud Sử dụng

* **Frontend:** HTML5, CSS3, JavaScript (Fetch API).
* **Backend:** Node.js 22 LTS, Express.js, `pg` (PostgreSQL Pool), `bcryptjs`, `jsonwebtoken`.
* **Database:** PostgreSQL 16 (bảng `users` và `tasks` có khóa ngoại và chỉ mục tối ưu).
* **Đóng gói Container:** Docker (`node:22-alpine`, user non-root `node`, tích hợp `HEALTHCHECK`), Docker Compose.
* **CI/CD:** GitHub Actions (`docs/ci-cd.yml`).
* **Cloud Platform (Đã triển khai thực tế 24/7):** **Microsoft Azure (`Azure for Students` — Region `East Asia`)**:
  * **Resource Group:** `rg-cloudtask-project`
  * **Container Registry:** Azure Container Registry `acrcloudtask2612.azurecr.io/task-app:v1.0`
  * **Compute:** Azure Container Apps `cloudtask-app` (`0.5 vCPU`, `1 GiB RAM`, Ingress HTTPS `:443 -> :8080`, Auto-scale `1–3` replicas)
  * **Managed Database:** Azure Database for PostgreSQL 16 Flexible Server `psql-cloudtask-2612.postgres.database.azure.com` (`Burstable Standard_B1ms`, `32 GB SSD`, SSL/TLS bắt buộc, database `task_manager`)
  * **Observability & Cost:** Azure Log Analytics Workspace `law-cloudtask-2612` + Azure Monthly Budget Alert `budget-cloudtask-monthly` (`$15/tháng`, cảnh báo 80%).
  * *(Hỗ trợ thêm Blueprint `render.yaml` nếu muốn triển khai dự phòng lên Render Cloud).*

---

## 4. Cấu trúc Repository

```text
project-cloud/
├── frontend/                   # Giao diện Web (index.html, styles.css, app.js)
├── backend/                    # Mã nguồn Node.js/Express + kết nối PostgreSQL
├── docs/
│   ├── architecture.png        # Sơ đồ kiến trúc hệ thống
│   ├── ci-cd.yml               # Cấu hình Pipeline GitHub Actions CI/CD
│   └── test-results.md         # Kết quả kiểm thử thực tế T1 -> T7 trên Azure
├── .env.example                # Cấu hình biến môi trường mẫu (không chứa secret)
├── .gitignore                  # Chặn .env, node_modules, file nhạy cảm
├── .dockerignore               # Loại bỏ file thừa & .env khỏi Docker image
├── Dockerfile                  # Đóng gói ứng dụng
├── docker-compose.yml          # Chạy App + PostgreSQL cục bộ
├── render.yaml                 # Blueprint triển khai tự động lên Render Cloud
└── README.md                   # Tài liệu hướng dẫn triển khai
```

---

## 5. Các Biến Môi trường Cần Cấu hình

Sao chép `.env.example` thành `.env` (tuyệt đối **không** đẩy `.env` lên Git):

| Tên biến | Bắt buộc | Ví dụ mẫu | Mô tả |
| :--- | :-: | :--- | :--- |
| `PORT` | Có | `8080` | Cổng lắng nghe HTTP của ứng dụng |
| `NODE_ENV` | Có | `production` | Môi trường chạy (`development` / `production`) |
| `APP_VERSION` | Không | `v1.0` | Phiên bản hiển thị trên `/health` |
| `JWT_SECRET` | Có | `chuoi-ngau-nhien-dai-32-ky-tu` | Khóa bí mật ký JWT xác thực người dùng |
| `DATABASE_URL` | Tùy chọn | `postgresql://user:pass@host:5432/db` | Chuỗi kết nối PostgreSQL đầy đủ (ưu tiên nếu có) |
| `DB_HOST` | Có (nếu ko dùng URL) | `db` hoặc `psql-host` | Địa chỉ máy chủ PostgreSQL |
| `DB_PORT` | Có | `5432` | Cổng PostgreSQL |
| `DB_NAME` | Có | `task_manager` | Tên cơ sở dữ liệu |
| `DB_USER` | Có | `task_user` | Tài khoản kết nối cơ sở dữ liệu |
| `DB_PASSWORD` | Có | `mat_khau_manh` | Mật khẩu cơ sở dữ liệu |
| `DB_SSL` | Không | `false` (`true` trên Azure DB) | Bật mã hóa SSL khi kết nối Managed DB |
| `SEED_DEMO_DATA` | Không | `true` | Tự động tạo tài khoản Demo & 5 công việc mẫu |

**Thông tin tài khoản Demo mặc định:**
* Email: `demo@cloudproject.edu.vn`
* Mật khẩu: `DemoPassword123!`

---

## 6. Cách Chạy trên Máy Cá nhân

```bash
cp .env.example .env
docker compose up -d --build
```
Mở trình duyệt truy cập: **http://localhost:8080**

---

## 7. Cách Build Docker Image

```bash
docker build -t soaw1110/task-app:v1.0 --build-arg APP_VERSION=v1.0 .
docker run --env-file .env -p 8080:8080 soaw1110/task-app:v1.0
```

---

## 8. Các Bước Triển khai lên Cloud

### Phương án 1 (Chính thức): Triển khai lên Microsoft Azure (Container Apps + PostgreSQL 16)
1. Bật MFA cho tài khoản Cloud, chọn region **`eastasia`** và tạo Resource Group + **Budget Alert** (`$15/tháng`):
   ```bash
   az group create --name rg-cloudtask-project --location eastasia
   ```
2. Khởi tạo **Azure Container Registry (ACR)** và đẩy Docker image `soaw1110/task-app:v1.0` lên Cloud:
   ```bash
   az acr create -g rg-cloudtask-project -n acrcloudtask2612 --sku Basic --admin-enabled true
   az acr login -n acrcloudtask2612
   docker build -t soaw1110/task-app:v1.0 --build-arg APP_VERSION=v1.0 .
   docker tag soaw1110/task-app:v1.0 acrcloudtask2612.azurecr.io/task-app:v1.0
   docker push acrcloudtask2612.azurecr.io/task-app:v1.0
   ```
3. Khởi tạo **Azure Database for PostgreSQL 16 Flexible Server** (`Standard_B1ms`, `32 GB SSD`), tạo database `task_manager` và chỉ mở Firewall cho dịch vụ nội bộ Azure (`0.0.0.0`):
   ```bash
   az postgres flexible-server create -g rg-cloudtask-project -n psql-cloudtask-2612 -l eastasia \
     --tier Burstable --sku-name Standard_B1ms --version 16 --storage-size 32 \
     --admin-user task_user --admin-password "<DB_PASSWORD>" --public-access 0.0.0.0 --yes
   az postgres flexible-server db create -g rg-cloudtask-project -s psql-cloudtask-2612 -d task_manager
   ```
4. Khởi tạo **Azure Container Apps Environment** (gắn `Log Analytics`) và **Container App `cloudtask-app`** với External HTTPS Ingress cổng `8080`, khai báo Secrets (`db-pass`, `jwt-secret`) và biến môi trường (`DB_HOST`, `DB_NAME=task_manager`, `DB_USER=task_user`, `DB_SSL=true`, `PORT=8080`, `APP_VERSION=v1.0`).

### Phương án 2 (Dự phòng): Triển khai 1-Click lên Render Cloud (Singapore)
1. Đẩy repository này lên GitHub.
2. Đăng nhập https://dashboard.render.com -> chọn **New + -> Blueprint** -> kết nối repository -> bấm **Apply** (`render.yaml`).

---

## 9. Cách Kiểm thử và Xem Log

* **Kiểm tra trạng thái & Metrics trực tiếp trên Cloud:**
  * Health check: `curl https://cloudtask-app.wittycoast-cae2352e.eastasia.azurecontainerapps.io/health`
  * Thông số tài nguyên & số request: `curl https://cloudtask-app.wittycoast-cae2352e.eastasia.azurecontainerapps.io/metrics`
* **Xem log ứng dụng (JSON structured logs):**
  ```bash
  az containerapp logs show -g rg-cloudtask-project -n cloudtask-app --tail 30
  # Hoặc trên máy cá nhân: docker compose logs -f app
  ```
* **Bảng kết quả 7 kịch bản kiểm thử `T1`–`T7`:** Xem chi tiết tại `docs/test-results.md`.

---

## 10. Cách Xóa Tài nguyên Cloud sau khi Chấm

* **Trên máy cá nhân:**
  ```bash
  docker compose down -v
  ```
* **Trên nền tảng Cloud (sau khi hoàn tất chấm điểm):**
  1. Trên Render: Xóa Web Service `cloudtask-app` và PostgreSQL `cloudtask-db` trong Dashboard.
  2. Trên Azure: Xóa toàn bộ Resource Group (`az group delete --name rg-cloudtask-project --yes`) để dọn sạch đồng thời Compute, Database, Disk, Public IP và kiểm tra trang Billing sau 24 giờ về `$0.00`.

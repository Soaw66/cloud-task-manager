# Kết quả Kiểm thử Hệ thống trên Microsoft Azure (T1 – T7 & Mở rộng)

Tài liệu ghi nhận kết quả kiểm thử thực tế trên môi trường Cloud **Microsoft Azure (`East Asia`)**:
* **URL Công khai (HTTPS 24/7):** `https://cloudtask-app.wittycoast-cae2352e.eastasia.azurecontainerapps.io`
* **Container Image:** `acrcloudtask2612.azurecr.io/task-app:v1.0`
* **Managed Database:** `psql-cloudtask-2612.postgres.database.azure.com` (PostgreSQL 16, SSL/TLS)

---

## 1. Bảng Kết quả 7 Tình huống Kiểm thử Bắt buộc (`T1` – `T7`)

| Mã | Tình huống | Các bước thực hiện trên Azure | Kết quả mong đợi | Kết quả thực tế ghi nhận | Trạng thái |
| :-: | :--- | :--- | :--- | :--- | :-: |
| **T1** | Mở URL công khai | Truy cập `GET https://cloudtask-app.wittycoast-cae2352e.eastasia.azurecontainerapps.io/` | Trang web hiển thị bình thường | Trả về `HTTP 200 OK` (`267.7 ms`), chứng chỉ TLS hợp lệ, hiển thị giao diện vàng Neo-Brutalist & nút Demo | **PASS** |
| **T2** | Đăng ký và đăng nhập | Đăng ký tài khoản email bất kỳ (`POST /api/auth/register`) & đăng nhập Demo (`POST /api/auth/demo`) | Người dùng truy cập được chức năng cá nhân | Đăng ký trả về `HTTP 201` (`261.2 ms`), mật khẩu băm `bcrypt`, đăng nhập cấp `JWT` vào trang cá nhân | **PASS** |
| **T3** | Thêm, sửa, lọc, xóa công việc | Tạo công việc có emoji + danh mục, đổi trạng thái sang `completed` (`PUT`), lọc `pending`/`completed`, xóa công việc tạm (`DELETE`) | Dữ liệu thay đổi đúng trong database PostgreSQL 16 | `POST=201`, `PUT=200`, `DELETE=200`; bộ lọc `status=completed` (`1`) và `status=pending` (`0` sau xóa) khớp 100% DB | **PASS** |
| **T4** | Khởi động lại ứng dụng | Gọi Azure ARM `Stop` -> `Start` toàn bộ Container App `cloudtask-app` rồi truy vấn lại danh sách công việc | Dữ liệu vẫn còn nguyên vẹn | Container khởi động tiến trình mới (`uptimeSeconds` reset về `9s`), toàn bộ công việc trên PostgreSQL 16 giữ nguyên 100% | **PASS** |
| **T5** | Gọi `/health` | Gửi request `GET /health` tới URL công khai Azure | Trả về trạng thái thành công | Trả về `HTTP 200 OK` (`172.8 ms`): `status: "ok"`, `version: "v1.0"`, `database.connected: true`, `latencyMs: 1.18` | **PASS** |
| **T6** | Gửi dữ liệu không hợp lệ | Gửi tên công việc rỗng `"   "`, `status: "invalid_status"`, và chuỗi JSON lỗi cú pháp `{broken_json:` | Ứng dụng báo lỗi phù hợp (`400`), không bị dừng | Cả 3 trường hợp đều trả về `HTTP 400 Bad Request` an toàn; gọi lại `/health` ngay sau đó vẫn `HTTP 200 OK` | **PASS** |
| **T7** | Xem log trên Cloud | Trích xuất trực tiếp luồng Log Stream của replica `cloudtask-app` trên Azure Container Apps / Log Analytics | Tìm được request và lỗi thử nghiệm | Thu thập đầy đủ các dòng JSON structured log từ `stdout` trên Azure (`INFO` cho request hợp lệ, `WARN` cho lỗi `400`) | **PASS** |

---

## 2. Minh chứng Phản hồi Thực tế từ Microsoft Azure

### Minh chứng `T5` — Phản hồi `GET /health` trên Azure
```json
{
  "status": "ok",
  "service": "cloud-task-manager",
  "version": "v1.0",
  "environment": "production",
  "timestamp": "2026-12-23T17:13:20.824Z",
  "uptimeSeconds": 199,
  "database": {
    "connected": true,
    "latencyMs": 1.18
  },
  "memoryMB": 72.27
}
```

### Minh chứng Giám sát — Phản hồi `GET /metrics` sau khi Restart (`T4`) & Kiểm thử tải
```json
{
  "service": "cloud-task-manager",
  "version": "v1.0",
  "uptimeSeconds": 11,
  "requests": {
    "total": 103,
    "clientErrors4xx": 0,
    "serverErrors5xx": 0
  },
  "resources": {
    "rssMemoryMB": 74.55,
    "heapUsedMB": 12.2,
    "cpuCores": 1
  }
}
```

### Minh chứng `T7` — Trích xuất Log JSON từ Azure Container Apps Log Stream
```text
2026-12-23T17:13:47.406534503+00:00 stdout {"timestamp":"2026-12-23T17:13:47.406Z","level":"INFO","message":"HTTP request completed","method":"GET","path":"/health","statusCode":200,"durationMs":2.51}
2026-12-23T17:13:47.646698410+00:00 stdout {"timestamp":"2026-12-23T17:13:47.646Z","level":"INFO","message":"HTTP request completed","method":"GET","path":"/metrics","statusCode":200,"durationMs":1.11}
```

---

## 3. Kiểm thử Mở rộng (Điểm cộng)

1. **Kiểm thử tải thực tế qua HTTPS (`100 requests`, `20 kết nối song song` từ Việt Nam tới Azure `East Asia`):**
   * Tỷ lệ thành công: **`100/100` (`100% HTTP 200 OK`, `0` lỗi `5xx`)**
   * Độ trễ mạng + TLS + truy vấn DB trung bình: **`213.2 ms`** | Trung vị (**P50**): **`187.0 ms`** | **P95**: **`470.3 ms`**
   * Thời gian xử lý nội bộ tại container (ghi nhận trong log): **`1.11 ms – 2.51 ms`**.
2. **Kiểm chứng Sao lưu Database (`pg_dump` qua kết nối mã hóa `PGSSLMODE=require`):**
   * Trích xuất thành công bản sao lưu logic toàn bộ schema (`users`, `tasks`) và dữ liệu từ `psql-cloudtask-2612.postgres.database.azure.com` (`7,690 bytes`), kết hợp chế độ Automated Backup 7 ngày của Azure PostgreSQL Flexible Server.

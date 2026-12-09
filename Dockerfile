# Dockerfile đóng gói Frontend React + Vite thành 1 Docker Image siêu nhẹ chạy bằng Nginx.
# Mình cũng dùng kỹ thuật Multi-stage build (chia 2 giai đoạn):
# - Giai đoạn 1 (build): dùng máy có Node.js 22 để cài thư viện và biên dịch TypeScript/React ra thư mục tĩnh dist/.
# - Giai đoạn 2 (chạy thật): bỏ hẳn Node.js nặng nề, chỉ copy đúng thư mục dist/ sang máy Nginx Alpine siêu nhẹ (~20MB RAM).

# --- GIAI ĐOẠN 1: BUILD CODE REACT + TYPESCRIPT RA FILE TĨNH (DIST) ---

# Lấy môi trường nền có sẵn Node.js bản 22 trên Alpine Linux, đặt tên giai đoạn này là "build".
FROM node:22-alpine AS build

# Đặt thư mục làm việc bên trong container build là /app.
WORKDIR /app

# Copy riêng package.json và package-lock.json vào trước khi copy toàn bộ mã nguồn.
# Mục đích tận dụng bộ nhớ đệm (cache) của Docker: nếu mình chỉ sửa giao diện mà không cài thêm thư viện npm mới,
# Docker sẽ bỏ qua bước npm ci rất nhanh thay vì tải lại toàn bộ node_modules từ internet.
COPY package*.json ./

# Cài đặt chính xác đúng phiên bản thư viện đã khóa trong package-lock.json (npm ci sạch hơn và ổn định hơn npm install khi chạy CI/CD).
RUN npm ci

# Sau khi cài thư viện xong mới copy toàn bộ mã nguồn Frontend còn lại vào thư mục /app (những thứ trong .dockerignore sẽ tự bị loại bỏ).
COPY . .

# Khai báo 2 tham số đầu vào lúc build (ARG) để GitHub Actions truyền địa chỉ API production vào từ bên ngoài.
# Vì React/Vite nhúng cứng biến VITE_* vào file JavaScript ngay tại thời điểm chạy "npm run build" (không đọc .env lúc chạy như Spring Boot),
# nên bắt buộc phải truyền VITE_API_URL ngay trong bước build này.
ARG VITE_API_URL
# Thời gian chờ tối đa mỗi request API (30 giây), có giá trị mặc định nếu không truyền.
ARG VITE_API_TIMEOUT=30000

# Chuyển 2 biến ARG ở trên thành biến môi trường (ENV) để lệnh "npm run build" của Vite đọc được qua import.meta.env.VITE_*.
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_API_TIMEOUT=$VITE_API_TIMEOUT

# Chạy lệnh build trong package.json (tsc -b && vite build) để kiểm tra lỗi TypeScript và xuất file tĩnh vào /app/dist.
RUN npm run build

# --- GIAI ĐOẠN 2: ĐƯA FILE TĨNH VÀO NGINX ĐỂ PHỤC VỤ WEB ---

# Bắt đầu môi trường chạy thật chỉ gồm Nginx trên nền Alpine Linux (không chứa Node.js hay mã nguồn TypeScript gốc).
FROM nginx:alpine

# Copy file cấu hình Nginx nội bộ (hỗ trợ F5 không bị 404 với React Router) đè lên cấu hình mặc định của Nginx.
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Chỉ lấy duy nhất thư mục dist/ thành phẩm từ giai đoạn "build" đặt vào thư mục gốc phục vụ web của Nginx.
COPY --from=build /app/dist /usr/share/nginx/html

# Ghi chú container này lắng nghe ở cổng 80 nội bộ trong mạng Docker leby-net.
EXPOSE 80

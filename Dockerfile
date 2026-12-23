# ============================================================================
# Dockerfile - Dong goi ung dung CloudTask (Node.js + Express + Frontend Web)
# Build: docker build -t dami1705/task-app:v1.0 --build-arg APP_VERSION=v1.0 .
# Run:   docker run --env-file .env -p 8080:8080 dami1705/task-app:v1.0
# ============================================================================

FROM node:22-alpine

WORKDIR /app

# Cai dat thu vien production cho backend (tan dung Docker layer cache)
COPY backend/package*.json ./backend/
RUN cd backend && npm install --omit=dev && npm cache clean --force

# Sao chep ma nguon backend va giao dien frontend (KHONG sao chep .env nho .dockerignore)
COPY backend/src ./backend/src
COPY frontend ./frontend

# Nhan phien ban tu build-arg (dong bo quy trinh giua ky, khong dung tag latest)
ARG APP_VERSION=v1.0
ENV APP_VERSION=$APP_VERSION
ENV NODE_ENV=production
ENV PORT=8080

# Chay bang tai khoan non-root de tang bao mat container
RUN chown -R node:node /app
USER node

EXPOSE 8080

# Tu dong kiem tra suc khoe container qua endpoint /health
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/health || exit 1

CMD ["node", "backend/src/server.js"]

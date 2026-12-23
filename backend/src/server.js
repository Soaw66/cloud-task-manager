require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const path = require('path');
const express = require('express');
const cors = require('cors');

const { pool, initSchemaAndSeed, checkDatabaseHealth } = require('./db');
const { logger, requestLoggerMiddleware, getSystemMetrics } = require('./logger');
const authRoutes = require('./routes/auth');
const taskRoutes = require('./routes/tasks');

const app = express();
const PORT = Number(process.env.PORT || 8080);
const APP_VERSION = process.env.APP_VERSION || 'v1.0';

// Basic security headers
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(cors());
app.use(express.json({ limit: '256kb' }));
app.use(requestLoggerMiddleware);

// Endpoint kiem tra trang thai ung dung & ket noi DB (Muc 3.1 & Tinh huong T5)
app.get('/health', async (req, res) => {
  try {
    const dbStatus = await checkDatabaseHealth();
    const sys = getSystemMetrics();
    return res.status(200).json({
      status: 'ok',
      service: 'cloud-task-manager',
      version: APP_VERSION,
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString(),
      uptimeSeconds: sys.uptimeSeconds,
      database: dbStatus,
      memoryMB: sys.resources.rssMemoryMB
    });
  } catch (err) {
    logger.error('Health check failed', { error: err.message });
    return res.status(503).json({
      status: 'unhealthy',
      service: 'cloud-task-manager',
      version: APP_VERSION,
      timestamp: new Date().toISOString(),
      database: {
        connected: false,
        error: 'Database connection unavailable'
      }
    });
  }
});

// Endpoint Observability Metrics (Muc 3.3 & Buoc 6: CPU, RAM, so request, loi HTTP)
app.get('/metrics', (req, res) => {
  return res.status(200).json({
    service: 'cloud-task-manager',
    version: APP_VERSION,
    ...getSystemMetrics()
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);

// Tra loi 404 JSON cho cac duong dan /api/* khong ton tai
app.use('/api/*', (req, res) => {
  return res.status(404).json({ error: 'API endpoint không tồn tại.' });
});

// Phuc vu giao dien Web tinh tu thu muc ../frontend
const frontendPath = path.resolve(__dirname, '../../frontend');
app.use(express.static(frontendPath));

app.get('*', (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// Xu ly loi JSON sai cu phap (T6: Gui du lieu khong hop le -> khong bi crash)
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    logger.warn('Malformed JSON payload rejected', { error: err.message, path: req.originalUrl });
    return res.status(400).json({
      error: 'Dữ liệu JSON gửi lên không đúng định dạng.'
    });
  }

  logger.error('Unhandled application error', {
    error: err.message,
    stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
    path: req.originalUrl
  });

  return res.status(500).json({
    error: 'Đã xảy ra lỗi hệ thống phía máy chủ. Vui lòng thử lại sau.'
  });
});

let server;

async function start() {
  try {
    await initSchemaAndSeed();
    server = app.listen(PORT, '0.0.0.0', () => {
      logger.info('Cloud Task Manager server started', {
        port: PORT,
        version: APP_VERSION,
        nodeEnv: process.env.NODE_ENV || 'development'
      });
    });
  } catch (err) {
    logger.error('Failed to start application', { error: err.message });
    process.exit(1);
  }
}

async function shutdown(signal) {
  logger.info('Received shutdown signal, closing resources gracefully...', { signal });
  if (server) {
    server.close(async () => {
      await pool.end();
      logger.info('PostgreSQL pool closed. Exiting.');
      process.exit(0);
    });
  } else {
    await pool.end();
    process.exit(0);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start();

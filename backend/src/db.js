const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const { logger } = require('./logger');

function buildPoolConfig() {
  const useSsl = String(process.env.DB_SSL || 'false').toLowerCase() === 'true';
  const sslConfig = useSsl ? { rejectUnauthorized: false } : false;

  if (process.env.DATABASE_URL) {
    return {
      connectionString: process.env.DATABASE_URL,
      ssl: sslConfig,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000
    };
  }

  return {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || 'task_manager',
    user: process.env.DB_USER || 'task_user',
    password: process.env.DB_PASSWORD || '',
    ssl: sslConfig,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000
  };
}

const pool = new Pool(buildPoolConfig());

pool.on('error', (err) => {
  logger.error('Unexpected PostgreSQL idle client error', { error: err.message });
});

async function waitForDatabase(maxRetries = 15, delayMs = 2000) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await pool.query('SELECT 1');
      logger.info('Connected to PostgreSQL successfully', { attempt });
      return;
    } catch (err) {
      logger.warn('Waiting for PostgreSQL to become ready...', {
        attempt,
        maxRetries,
        error: err.message
      });
      if (attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

async function initSchemaAndSeed() {
  await waitForDatabase();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      full_name VARCHAR(100) NOT NULL,
      email VARCHAR(150) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title VARCHAR(200) NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      due_date DATE,
      estimated_minutes INTEGER,
      icon VARCHAR(32) NOT NULL DEFAULT '🤪',
      categories JSONB NOT NULL DEFAULT '[]'::jsonb,
      status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    ALTER TABLE tasks ADD COLUMN IF NOT EXISTS estimated_minutes INTEGER;
    ALTER TABLE tasks ADD COLUMN IF NOT EXISTS icon VARCHAR(32) NOT NULL DEFAULT '🤪';
    ALTER TABLE tasks ADD COLUMN IF NOT EXISTS categories JSONB NOT NULL DEFAULT '[]'::jsonb;
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_tasks_user_status ON tasks(user_id, status);
  `);

  logger.info('Database schema verified');

  const shouldSeed = String(process.env.SEED_DEMO_DATA || 'true').toLowerCase() === 'true';
  if (!shouldSeed) {
    return;
  }

  const demoEmail = (process.env.DEMO_EMAIL || 'demo@cloudproject.edu.vn').trim().toLowerCase();
  const demoPassword = process.env.DEMO_PASSWORD || 'DemoPassword123!';

  const existingUser = await pool.query('SELECT id FROM users WHERE email = $1', [demoEmail]);
  let demoUserId;

  if (existingUser.rows.length === 0) {
    const hash = await bcrypt.hash(demoPassword, 10);
    const created = await pool.query(
      'INSERT INTO users (full_name, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
      ['Sinh viên Demo (Cloud Computing)', demoEmail, hash]
    );
    demoUserId = created.rows[0].id;

    const sampleTasks = [
      {
        title: 'Hoàn thiện Dockerfile và .dockerignore cho ứng dụng',
        description: 'Đóng gói ứng dụng Node.js với image tag v1.0, đảm bảo không chứa file .env.',
        due_date: '2026-12-25',
        estimated_minutes: 45,
        icon: '🐳',
        categories: ['lap-trinh', 'giao-duc'],
        status: 'completed'
      },
      {
        title: 'Thiết lập cơ sở dữ liệu PostgreSQL trên Cloud',
        description: 'Cấu hình Security Group chỉ mở cổng 5432 nội bộ cho Compute Service.',
        due_date: '2026-12-26',
        estimated_minutes: 60,
        icon: '🗄️',
        categories: ['lap-trinh', 'cong-viec'],
        status: 'completed'
      },
      {
        title: 'Cấu hình giám sát Log, Metrics và Budget Alert',
        description: 'Chụp ảnh minh chứng log ứng dụng, biểu đồ CPU/RAM và cảnh báo ngân sách tháng.',
        due_date: '2026-12-28',
        estimated_minutes: 30,
        icon: '📊',
        categories: ['cong-viec'],
        status: 'pending'
      },
      {
        title: 'Thực hiện 7 kịch bản kiểm thử sau triển khai (T1 - T7)',
        description: 'Kiểm tra URL công khai, đăng nhập, CRUD, restart giữ dữ liệu, /health và dữ liệu lỗi.',
        due_date: '2026-12-29',
        estimated_minutes: 50,
        icon: '🧪',
        categories: ['lap-trinh', 'giao-duc'],
        status: 'pending'
      },
      {
        title: 'Chạy bộ buổi chiều & chuẩn bị slide báo cáo nhóm',
        description: 'Tập thể dục 30 phút rồi rà soát kịch bản quay video demo 5-7 phút.',
        due_date: '2026-12-30',
        estimated_minutes: 40,
        icon: '💪',
        categories: ['suc-khoe', 'ca-nhan'],
        status: 'pending'
      }
    ];

    for (const t of sampleTasks) {
      await pool.query(
        `INSERT INTO tasks (user_id, title, description, due_date, estimated_minutes, icon, categories, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)`,
        [
          demoUserId,
          t.title,
          t.description,
          t.due_date,
          t.estimated_minutes,
          t.icon,
          JSON.stringify(t.categories),
          t.status
        ]
      );
    }

    logger.info('Seeded demo account and sample tasks', {
      demoEmail,
      sampleTaskCount: sampleTasks.length
    });
  } else {
    logger.info('Demo account already exists, preserving existing tasks', { demoEmail });
  }
}

async function checkDatabaseHealth() {
  const start = process.hrtime.bigint();
  await pool.query('SELECT 1');
  const latencyMs = Number(process.hrtime.bigint() - start) / 1e6;
  return {
    connected: true,
    latencyMs: Number(latencyMs.toFixed(2))
  };
}

module.exports = {
  pool,
  initSchemaAndSeed,
  checkDatabaseHealth
};

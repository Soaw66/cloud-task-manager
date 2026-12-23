const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../db');
const { signUserToken, requireAuth } = require('../middleware/auth');
const { logger, metrics } = require('../logger');

const router = express.Router();

// Chap nhan MOI ten mien email (@gmail.com, @yahoo.com, @outlook.com, ...), khong gioi han loai email
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/register', async (req, res, next) => {
  try {
    const fullName = String(req.body.full_name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!fullName || fullName.length < 2 || fullName.length > 100) {
      metrics.validationErrors += 1;
      return res.status(400).json({
        error: 'Họ và tên phải có độ dài từ 2 đến 100 ký tự.'
      });
    }

    if (!EMAIL_REGEX.test(email) || email.length > 150) {
      metrics.validationErrors += 1;
      return res.status(400).json({
        error: 'Địa chỉ email không hợp lệ (ví dụ: tenban@gmail.com).'
      });
    }

    if (password.length < 6 || password.length > 128) {
      metrics.validationErrors += 1;
      return res.status(400).json({
        error: 'Mật khẩu phải có ít nhất 6 ký tự.'
      });
    }

    const exists = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (exists.rows.length > 0) {
      metrics.validationErrors += 1;
      return res.status(409).json({
        error: 'Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng email khác.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (full_name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, full_name, email, created_at`,
      [fullName, email, passwordHash]
    );

    const user = result.rows[0];
    const token = signUserToken(user);

    logger.info('New user registered', { userId: user.id, email: user.email });
    return res.status(201).json({
      message: 'Tạo tài khoản thành công.',
      token,
      user
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      metrics.validationErrors += 1;
      return res.status(400).json({
        error: 'Vui lòng nhập đầy đủ email và mật khẩu.'
      });
    }

    const result = await pool.query(
      'SELECT id, full_name, email, password_hash, created_at FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      metrics.authFailures += 1;
      return res.status(401).json({
        error: 'Email hoặc mật khẩu không chính xác.'
      });
    }

    const dbUser = result.rows[0];
    const valid = await bcrypt.compare(password, dbUser.password_hash);
    if (!valid) {
      metrics.authFailures += 1;
      return res.status(401).json({
        error: 'Email hoặc mật khẩu không chính xác.'
      });
    }

    const user = {
      id: dbUser.id,
      full_name: dbUser.full_name,
      email: dbUser.email,
      created_at: dbUser.created_at
    };
    const token = signUserToken(user);

    logger.info('User logged in', { userId: user.id, email: user.email });
    return res.json({
      message: 'Đăng nhập thành công.',
      token,
      user
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/demo', async (req, res, next) => {
  try {
    const enabled = String(process.env.SEED_DEMO_DATA || 'true').toLowerCase() === 'true';
    if (!enabled) {
      return res.status(403).json({
        error: 'Tài khoản demo đang bị tắt trên môi trường này.'
      });
    }

    const demoEmail = (process.env.DEMO_EMAIL || 'demo@cloudproject.edu.vn').trim().toLowerCase();
    const result = await pool.query(
      'SELECT id, full_name, email, created_at FROM users WHERE email = $1',
      [demoEmail]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Không tìm thấy tài khoản demo.'
      });
    }

    const user = result.rows[0];
    const token = signUserToken(user);
    logger.info('Demo account quick login', { userId: user.id });

    return res.json({
      message: 'Đăng nhập tài khoản Demo thành công.',
      token,
      user
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, full_name, email, created_at FROM users WHERE id = $1',
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy người dùng.' });
    }
    return res.json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

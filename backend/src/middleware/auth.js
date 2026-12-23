const jwt = require('jsonwebtoken');
const { metrics } = require('../logger');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev-fallback-secret-do-not-use-in-prod';
}

function signUserToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, full_name: user.full_name },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    metrics.authFailures += 1;
    return res.status(401).json({
      error: 'Vui lòng đăng nhập để tiếp tục (thiếu token xác thực).'
    });
  }

  const token = authHeader.slice(7).trim();
  try {
    const payload = jwt.verify(token, getJwtSecret());
    req.user = payload;
    return next();
  } catch (err) {
    metrics.authFailures += 1;
    return res.status(401).json({
      error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.'
    });
  }
}

module.exports = {
  signUserToken,
  requireAuth
};

const os = require('os');

const metrics = {
  startedAt: new Date().toISOString(),
  totalRequests: 0,
  httpErrors4xx: 0,
  httpErrors5xx: 0,
  authFailures: 0,
  validationErrors: 0,
  byRoute: {}
};

function formatLog(level, message, meta = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...meta
  };
  return JSON.stringify(entry);
}

const logger = {
  info(message, meta) {
    console.log(formatLog('INFO', message, meta));
  },
  warn(message, meta) {
    console.warn(formatLog('WARN', message, meta));
  },
  error(message, meta) {
    console.error(formatLog('ERROR', message, meta));
  }
};

function requestLoggerMiddleware(req, res, next) {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    metrics.totalRequests += 1;

    const routeKey = `${req.method} ${req.baseUrl || ''}${req.route ? req.route.path : req.path}`;
    metrics.byRoute[routeKey] = (metrics.byRoute[routeKey] || 0) + 1;

    if (res.statusCode >= 400 && res.statusCode < 500) {
      metrics.httpErrors4xx += 1;
    } else if (res.statusCode >= 500) {
      metrics.httpErrors5xx += 1;
    }

    const logMeta = {
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Number(durationMs.toFixed(2)),
      ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress,
      userId: req.user ? req.user.id : undefined
    };

    if (res.statusCode >= 500) {
      logger.error('HTTP request server error', logMeta);
    } else if (res.statusCode >= 400) {
      logger.warn('HTTP request client error', logMeta);
    } else {
      logger.info('HTTP request completed', logMeta);
    }
  });
  next();
}

function getSystemMetrics() {
  const mem = process.memoryUsage();
  const cpus = os.cpus();
  return {
    startedAt: metrics.startedAt,
    uptimeSeconds: Math.floor(process.uptime()),
    requests: {
      total: metrics.totalRequests,
      clientErrors4xx: metrics.httpErrors4xx,
      serverErrors5xx: metrics.httpErrors5xx,
      validationErrors: metrics.validationErrors,
      authFailures: metrics.authFailures,
      byRoute: metrics.byRoute
    },
    resources: {
      rssMemoryMB: Number((mem.rss / 1024 / 1024).toFixed(2)),
      heapUsedMB: Number((mem.heapUsed / 1024 / 1024).toFixed(2)),
      systemFreeMemMB: Number((os.freemem() / 1024 / 1024).toFixed(2)),
      systemTotalMemMB: Number((os.totalmem() / 1024 / 1024).toFixed(2)),
      cpuCores: cpus ? cpus.length : 1,
      loadAvg1m: Number(os.loadavg()[0].toFixed(2))
    }
  };
}

module.exports = {
  logger,
  metrics,
  requestLoggerMiddleware,
  getSystemMetrics
};

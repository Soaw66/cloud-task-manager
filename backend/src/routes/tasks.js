const express = require('express');
const { pool } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { logger, metrics } = require('../logger');

const router = express.Router();

const VALID_STATUSES = ['pending', 'completed'];
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function validateDateString(dateStr) {
  if (dateStr === null || dateStr === undefined || dateStr === '') {
    return { ok: true, value: null };
  }
  const trimmed = String(dateStr).trim();
  if (!DATE_REGEX.test(trimmed)) {
    return { ok: false, error: 'Thời hạn phải có định dạng YYYY-MM-DD (ví dụ: 2026-12-30).' };
  }
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== trimmed) {
    return { ok: false, error: 'Ngày thời hạn không hợp lệ.' };
  }
  return { ok: true, value: trimmed };
}

function validateEstimatedMinutes(val) {
  if (val === null || val === undefined || val === '') {
    return { ok: true, value: null };
  }
  const num = Number(val);
  if (!Number.isInteger(num) || num < 1 || num > 10080) {
    return { ok: false, error: 'Thời gian dự kiến (phút) phải là số nguyên từ 1 đến 10080.' };
  }
  return { ok: true, value: num };
}

function validateCategories(cats) {
  if (cats === undefined || cats === null) {
    return { ok: true, value: [] };
  }
  if (!Array.isArray(cats)) {
    return { ok: false, error: 'Danh mục phải là một danh sách.' };
  }
  const cleaned = cats
    .map((c) => String(c || '').trim())
    .filter(Boolean);
  if (cleaned.length > 3) {
    return { ok: false, error: 'Chỉ được chọn tối đa 3 danh mục cho một công việc.' };
  }
  return { ok: true, value: cleaned };
}

router.use(requireAuth);

// Xem danh sach cong viec + Loc theo trang thai (Chua hoan thanh / Da hoan thanh)
router.get('/', async (req, res, next) => {
  try {
    const statusFilter = req.query.status ? String(req.query.status).trim() : 'all';
    const search = req.query.search ? String(req.query.search).trim() : '';

    if (statusFilter !== 'all' && !VALID_STATUSES.includes(statusFilter)) {
      metrics.validationErrors += 1;
      return res.status(400).json({
        error: 'Trạng thái lọc không hợp lệ. Chỉ chấp nhận: all, pending (Chưa hoàn thành), completed (Đã hoàn thành).'
      });
    }

    const params = [req.user.id];
    const conditions = ['user_id = $1'];

    if (statusFilter !== 'all') {
      params.push(statusFilter);
      conditions.push(`status = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(title ILIKE $${params.length} OR description ILIKE $${params.length})`);
    }

    const sql = `
      SELECT id, user_id, title, description,
             TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
             estimated_minutes, icon, categories,
             status, created_at, updated_at
      FROM tasks
      WHERE ${conditions.join(' AND ')}
      ORDER BY
        CASE WHEN status = 'pending' THEN 0 ELSE 1 END,
        due_date ASC NULLS LAST,
        id DESC
    `;

    const result = await pool.query(sql, params);
    return res.json({
      tasks: result.rows,
      count: result.rows.length
    });
  } catch (err) {
    return next(err);
  }
});

// Them cong viec moi
router.post('/', async (req, res, next) => {
  try {
    const title = req.body.title !== undefined ? String(req.body.title).trim() : '';
    const description = req.body.description !== undefined ? String(req.body.description).trim() : '';
    const status = req.body.status !== undefined ? String(req.body.status).trim() : 'pending';
    const icon = req.body.icon ? String(req.body.icon).trim().slice(0, 16) : '🤪';

    if (!title) {
      metrics.validationErrors += 1;
      return res.status(400).json({
        error: 'Tên công việc không được để trống.'
      });
    }

    if (title.length > 200) {
      metrics.validationErrors += 1;
      return res.status(400).json({
        error: 'Tên công việc không được vượt quá 200 ký tự.'
      });
    }

    if (description.length > 2000) {
      metrics.validationErrors += 1;
      return res.status(400).json({
        error: 'Mô tả công việc không được vượt quá 2000 ký tự.'
      });
    }

    if (!VALID_STATUSES.includes(status)) {
      metrics.validationErrors += 1;
      return res.status(400).json({
        error: 'Trạng thái công việc không hợp lệ (chỉ chấp nhận pending hoặc completed).'
      });
    }

    const dateCheck = validateDateString(req.body.due_date);
    if (!dateCheck.ok) {
      metrics.validationErrors += 1;
      return res.status(400).json({ error: dateCheck.error });
    }

    const minCheck = validateEstimatedMinutes(req.body.estimated_minutes);
    if (!minCheck.ok) {
      metrics.validationErrors += 1;
      return res.status(400).json({ error: minCheck.error });
    }

    const catCheck = validateCategories(req.body.categories);
    if (!catCheck.ok) {
      metrics.validationErrors += 1;
      return res.status(400).json({ error: catCheck.error });
    }

    const result = await pool.query(
      `INSERT INTO tasks (user_id, title, description, due_date, estimated_minutes, icon, categories, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
       RETURNING id, user_id, title, description,
                 TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
                 estimated_minutes, icon, categories,
                 status, created_at, updated_at`,
      [
        req.user.id,
        title,
        description,
        dateCheck.value,
        minCheck.value,
        icon,
        JSON.stringify(catCheck.value),
        status
      ]
    );

    const task = result.rows[0];
    logger.info('Task created', { userId: req.user.id, taskId: task.id });
    return res.status(201).json({
      message: 'Thêm công việc thành công.',
      task
    });
  } catch (err) {
    return next(err);
  }
});

// Cap nhat ten, mo ta, thoi han, bieu tuong, danh muc hoac trang thai cong viec
router.put('/:id', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      metrics.validationErrors += 1;
      return res.status(400).json({ error: 'Mã công việc (ID) không hợp lệ.' });
    }

    const existingRes = await pool.query(
      `SELECT id, title, description, TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
              estimated_minutes, icon, categories, status
       FROM tasks WHERE id = $1 AND user_id = $2`,
      [taskId, req.user.id]
    );

    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy công việc cần cập nhật.' });
    }

    const current = existingRes.rows[0];

    const title = req.body.title !== undefined ? String(req.body.title).trim() : current.title;
    const description =
      req.body.description !== undefined ? String(req.body.description).trim() : current.description;
    const status = req.body.status !== undefined ? String(req.body.status).trim() : current.status;
    const icon = req.body.icon !== undefined ? String(req.body.icon).trim().slice(0, 16) || '🤪' : current.icon;

    if (!title) {
      metrics.validationErrors += 1;
      return res.status(400).json({ error: 'Tên công việc không được để trống.' });
    }

    if (title.length > 200) {
      metrics.validationErrors += 1;
      return res.status(400).json({ error: 'Tên công việc không được vượt quá 200 ký tự.' });
    }

    if (description.length > 2000) {
      metrics.validationErrors += 1;
      return res.status(400).json({ error: 'Mô tả công việc không được vượt quá 2000 ký tự.' });
    }

    if (!VALID_STATUSES.includes(status)) {
      metrics.validationErrors += 1;
      return res.status(400).json({
        error: 'Trạng thái công việc không hợp lệ (chỉ chấp nhận pending hoặc completed).'
      });
    }

    let dueDate = current.due_date;
    if (req.body.due_date !== undefined) {
      const dateCheck = validateDateString(req.body.due_date);
      if (!dateCheck.ok) {
        metrics.validationErrors += 1;
        return res.status(400).json({ error: dateCheck.error });
      }
      dueDate = dateCheck.value;
    }

    let estimatedMinutes = current.estimated_minutes;
    if (req.body.estimated_minutes !== undefined) {
      const minCheck = validateEstimatedMinutes(req.body.estimated_minutes);
      if (!minCheck.ok) {
        metrics.validationErrors += 1;
        return res.status(400).json({ error: minCheck.error });
      }
      estimatedMinutes = minCheck.value;
    }

    let categories = current.categories || [];
    if (req.body.categories !== undefined) {
      const catCheck = validateCategories(req.body.categories);
      if (!catCheck.ok) {
        metrics.validationErrors += 1;
        return res.status(400).json({ error: catCheck.error });
      }
      categories = catCheck.value;
    }

    const updatedRes = await pool.query(
      `UPDATE tasks
       SET title = $1,
           description = $2,
           due_date = $3,
           estimated_minutes = $4,
           icon = $5,
           categories = $6::jsonb,
           status = $7,
           updated_at = NOW()
       WHERE id = $8 AND user_id = $9
       RETURNING id, user_id, title, description,
                 TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
                 estimated_minutes, icon, categories,
                 status, created_at, updated_at`,
      [
        title,
        description,
        dueDate,
        estimatedMinutes,
        icon,
        JSON.stringify(categories),
        status,
        taskId,
        req.user.id
      ]
    );

    const task = updatedRes.rows[0];
    logger.info('Task updated', { userId: req.user.id, taskId: task.id, status: task.status });
    return res.json({
      message: 'Cập nhật công việc thành công.',
      task
    });
  } catch (err) {
    return next(err);
  }
});

// Xoa cong viec
router.delete('/:id', async (req, res, next) => {
  try {
    const taskId = Number(req.params.id);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      metrics.validationErrors += 1;
      return res.status(400).json({ error: 'Mã công việc (ID) không hợp lệ.' });
    }

    const deleted = await pool.query(
      'DELETE FROM tasks WHERE id = $1 AND user_id = $2 RETURNING id',
      [taskId, req.user.id]
    );

    if (deleted.rows.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy công việc cần xóa.' });
    }

    logger.info('Task deleted', { userId: req.user.id, taskId });
    return res.json({
      message: 'Đã xóa công việc thành công.',
      deletedId: taskId
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

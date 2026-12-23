const TOKEN_KEY = 'taskapp_jwt';
const USER_KEY = 'taskapp_user';
const CATS_KEY = 'taskapp_categories_v1';

// Danh sách danh mục mặc định khớp 100% với bộ ảnh mẫu
const DEFAULT_CATEGORIES = [
  { id: 'lap-trinh', name: 'Lập trình', emoji: '💻', color: '#7b5cfa', textColor: '#ffffff', favorite: true },
  { id: 'nha-cua', name: 'Nhà cửa', emoji: '🏠', color: '#44dc60', textColor: '#0a0a0a', favorite: false },
  { id: 'cong-viec', name: 'Công việc', emoji: '🏢', color: '#228bf6', textColor: '#ffffff', favorite: false },
  { id: 'suc-khoe', name: 'Sức khỏe/Thể thao', emoji: '💪', color: '#fce07d', textColor: '#0a0a0a', favorite: false },
  { id: 'giao-duc', name: 'Giáo dục', emoji: '📚', color: '#fa9846', textColor: '#0a0a0a', favorite: false },
  { id: 'ca-nhan', name: 'Cá nhân', emoji: '👤', color: '#e884fa', textColor: '#0a0a0a', favorite: false }
];

const EMOJI_CHOICES = [
  '🤪', '💻', '🐳', '☁️', '📚', '🏢',
  '🏠', '💪', '🎯', '🚀', '🧪', '📊',
  '🛒', '🎨', '🎵', '⚽', '🍎', '✈️',
  '💡', '📝', '🔥', '⏰', '💰', '🎉'
];

function loadCategories() {
  try {
    const saved = JSON.parse(localStorage.getItem(CATS_KEY) || 'null');
    if (Array.isArray(saved) && saved.length > 0) return saved;
  } catch (_) {}
  return DEFAULT_CATEGORIES;
}

function saveCategories(cats) {
  localStorage.setItem(CATS_KEY, JSON.stringify(cats));
}

let state = {
  token: localStorage.getItem(TOKEN_KEY) || null,
  user: JSON.parse(localStorage.getItem(USER_KEY) || 'null'),
  categories: loadCategories(),
  allTasks: [],
  filterStatus: 'all',
  selectedEmoji: '🤪',
  selectedCatIds: [],
  editingTaskId: null
};

// Views
const authView = document.getElementById('auth-view');
const homeView = document.getElementById('home-view');
const formView = document.getElementById('form-view');
const toastBox = document.getElementById('toast-box');

// Auth elements
const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const btnDemoLogin = document.getElementById('btn-demo-login');
const btnLogout = document.getElementById('btn-logout');

// Home elements
const greetingTitle = document.getElementById('greeting-title');
const greetingDate = document.getElementById('greeting-date');
const currentUserName = document.getElementById('current-user-name');
const emptyHome = document.getElementById('empty-home');
const tasksContainer = document.getElementById('tasks-container');
const filterGroup = document.getElementById('filter-group');
const filterChips = document.querySelectorAll('.filter-chip');
const btnOpenCreate = document.getElementById('btn-open-create');

// Form elements
const btnBackHome = document.getElementById('btn-back-home');
const formViewTitle = document.getElementById('form-view-title');
const taskForm = document.getElementById('task-form');
const selectedEmojiEl = document.getElementById('selected-emoji');
const selectedEmojiCircle = document.getElementById('selected-emoji-circle');
const emojiPopover = document.getElementById('emoji-popover');
const btnAiEmoji = document.getElementById('btn-ai-emoji');

const inputTitle = document.getElementById('input-title');
const inputDesc = document.getElementById('input-desc');
const inputDue = document.getElementById('input-due');
const inputMinutes = document.getElementById('input-minutes');
const statusFieldWrap = document.getElementById('status-field-wrap');
const inputStatus = document.getElementById('input-status');

const btnCatDropdown = document.getElementById('btn-cat-dropdown');
const catTriggerLabel = document.getElementById('cat-trigger-label');
const catTriggerArrow = document.getElementById('cat-trigger-arrow');
const catDropdownPanel = document.getElementById('cat-dropdown-panel');
const catSelectedText = document.getElementById('cat-selected-text');
const catFavSection = document.getElementById('cat-fav-section');
const catFavList = document.getElementById('cat-fav-list');
const catOtherList = document.getElementById('cat-other-list');
const btnEditCategories = document.getElementById('btn-edit-categories');
const btnSubmitTask = document.getElementById('btn-submit-task');

// Category Modal
const catModal = document.getElementById('cat-modal');
const btnCloseCatModal = document.getElementById('btn-close-cat-modal');
const manageCatList = document.getElementById('manage-cat-list');
const addCatForm = document.getElementById('add-cat-form');

let toastTimer = null;
function showToast(msg, type = '') {
  clearTimeout(toastTimer);
  toastBox.textContent = msg;
  toastBox.className = `toast-box ${type}`.trim();
  toastBox.classList.remove('hidden');
  toastTimer = setTimeout(() => toastBox.classList.add('hidden'), 3200);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Lời chào & Ngày tháng tiếng Việt chuẩn ảnh 4
function updateGreetingAndDate() {
  const now = new Date();
  const h = now.getHours();
  let period = 'Chào buổi sáng';
  if (h >= 12 && h < 18) period = 'Chào buổi chiều';
  else if (h >= 18) period = 'Chào buổi tối';

  greetingTitle.textContent = `👋 ${period}`;

  const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const wd = weekdays[now.getDay()];
  const d = now.getDate();
  const m = now.getMonth() + 1;
  const y = now.getFullYear();
  greetingDate.textContent = `🗓️ ${wd}, ngày ${d} tháng ${m} năm ${y}`;
}

async function apiRequest(url, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (res.status === 401 && state.token && !url.includes('/api/auth/login')) {
      clearSession();
      showView('auth');
    }
    throw new Error(data.error || `Lỗi HTTP ${res.status}`);
  }
  return data;
}

function saveSession(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
  state.token = null;
  state.user = null;
  state.allTasks = [];
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

function showView(name) {
  authView.classList.toggle('hidden', name !== 'auth');
  homeView.classList.toggle('hidden', name !== 'home');
  formView.classList.toggle('hidden', name !== 'form');

  if (name === 'home' && state.user) {
    updateGreetingAndDate();
    currentUserName.textContent = state.user.full_name;
    loadTasks();
  }
}

// ==================== AUTH EVENTS ====================
tabLogin.addEventListener('click', () => {
  tabLogin.classList.add('active');
  tabRegister.classList.remove('active');
  loginForm.classList.remove('hidden');
  registerForm.classList.add('hidden');
});

tabRegister.addEventListener('click', () => {
  tabRegister.classList.add('active');
  tabLogin.classList.remove('active');
  registerForm.classList.remove('hidden');
  loginForm.classList.add('hidden');
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: document.getElementById('login-email').value,
        password: document.getElementById('login-password').value
      })
    });
    saveSession(data.token, data.user);
    loginForm.reset();
    showToast('Đăng nhập thành công!', 'success');
    showView('home');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        full_name: document.getElementById('reg-name').value,
        email: document.getElementById('reg-email').value,
        password: document.getElementById('reg-password').value
      })
    });
    saveSession(data.token, data.user);
    registerForm.reset();
    showToast('Tạo tài khoản thành công!', 'success');
    showView('home');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

btnDemoLogin.addEventListener('click', async () => {
  try {
    const data = await apiRequest('/api/auth/demo', { method: 'POST' });
    saveSession(data.token, data.user);
    showToast('Đã vào Tài khoản Mẫu!', 'success');
    showView('home');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

btnLogout.addEventListener('click', () => {
  clearSession();
  showView('auth');
});

// ==================== HOME & TASKS LIST ====================
function findCategory(idOrName) {
  return (
    state.categories.find((c) => c.id === idOrName || c.name === idOrName) || {
      id: idOrName,
      name: idOrName,
      emoji: '🏷️',
      color: '#e2e8f0',
      textColor: '#0a0a0a'
    }
  );
}

async function loadTasks() {
  try {
    const allRes = await apiRequest('/api/tasks?status=all');
    state.allTasks = allRes.tasks || [];

    const total = state.allTasks.length;
    const completed = state.allTasks.filter((t) => t.status === 'completed').length;
    const pending = total - completed;

    document.getElementById('cnt-all').textContent = total;
    document.getElementById('cnt-pending').textContent = pending;
    document.getElementById('cnt-completed').textContent = completed;

    if (total === 0) {
      filterGroup.classList.add('hidden');
      tasksContainer.classList.add('hidden');
      emptyHome.classList.remove('hidden');
      return;
    }

    filterGroup.classList.remove('hidden');

    const filteredRes =
      state.filterStatus === 'all'
        ? allRes
        : await apiRequest(`/api/tasks?status=${encodeURIComponent(state.filterStatus)}`);

    const list = filteredRes.tasks || [];
    if (list.length === 0) {
      emptyHome.classList.add('hidden');
      tasksContainer.classList.remove('hidden');
      tasksContainer.innerHTML = `
        <div class="task-card">
          <div>Không có công việc nào ở trạng thái này.</div>
        </div>
      `;
      return;
    }

    emptyHome.classList.add('hidden');
    tasksContainer.classList.remove('hidden');
    renderTaskCards(list);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderTaskCards(tasks) {
  tasksContainer.innerHTML = tasks
    .map((t) => {
      const done = t.status === 'completed';
      const cats = Array.isArray(t.categories) ? t.categories : [];
      const catBadges = cats
        .map((cid) => {
          const c = findCategory(cid);
          return `<span class="cat-pill" style="background:${escapeHtml(c.color)};color:${escapeHtml(
            c.textColor || '#000'
          )}">${escapeHtml(c.emoji)} ${escapeHtml(c.name)}</span>`;
        })
        .join('');

      const dueBadge = t.due_date ? `<span class="meta-pill">📅 ${escapeHtml(t.due_date)}</span>` : '';
      const minBadge = t.estimated_minutes
        ? `<span class="meta-pill">⏱️ ${escapeHtml(t.estimated_minutes)} phút</span>`
        : '';
      const statusBadge = done
        ? '<span class="meta-pill status-pill-done">✓ Đã hoàn thành</span>'
        : '<span class="meta-pill status-pill-pending">Chưa hoàn thành</span>';

      return `
        <article class="task-card ${done ? 'done' : ''}">
          <div class="task-card-left">
            <div class="task-icon-bubble">${escapeHtml(t.icon || '🤪')}</div>
            <div class="task-info">
              <div class="task-title-row">
                <span class="task-card-title">${escapeHtml(t.title)}</span>
              </div>
              ${t.description ? `<p class="task-card-desc">${escapeHtml(t.description)}</p>` : ''}
              <div class="task-tags-row">
                ${statusBadge}
                ${catBadges}
                ${dueBadge}
                ${minBadge}
              </div>
            </div>
          </div>

          <div class="task-card-actions">
            <button type="button" class="mini-neo-btn complete-btn" data-action="toggle" data-id="${t.id}">
              ${done ? 'Hoàn tác' : '✓ Xong'}
            </button>
            <button type="button" class="mini-neo-btn edit-btn" data-action="edit" data-id="${t.id}">Sửa</button>
            <button type="button" class="mini-neo-btn del-btn" data-action="delete" data-id="${t.id}">Xóa</button>
          </div>
        </article>
      `;
    })
    .join('');
}

filterChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    filterChips.forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    state.filterStatus = chip.dataset.status;
    loadTasks();
  });
});

tasksContainer.addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const id = Number(btn.dataset.id);
  const task = state.allTasks.find((t) => t.id === id);
  if (!task) return;

  if (btn.dataset.action === 'toggle') {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      await apiRequest(`/api/tasks/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus })
      });
      await loadTasks();
    } catch (err) {
      showToast(err.message, 'error');
    }
  } else if (btn.dataset.action === 'edit') {
    openEditForm(task);
  } else if (btn.dataset.action === 'delete') {
    if (!window.confirm(`Xóa công việc "${task.title}"?`)) return;
    try {
      await apiRequest(`/api/tasks/${id}`, { method: 'DELETE' });
      showToast('Đã xóa công việc.', 'success');
      await loadTasks();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }
});

// ==================== CREATE / EDIT TASK FORM ====================
function renderEmojiPopover() {
  emojiPopover.innerHTML = EMOJI_CHOICES.map(
    (em) => `<button type="button" class="emoji-opt" data-emoji="${em}">${em}</button>`
  ).join('');
}
renderEmojiPopover();

selectedEmojiCircle.addEventListener('click', (e) => {
  e.stopPropagation();
  emojiPopover.classList.toggle('hidden');
});

emojiPopover.addEventListener('click', (e) => {
  e.stopPropagation();
  const btn = e.target.closest('.emoji-opt');
  if (!btn) return;
  state.selectedEmoji = btn.dataset.emoji;
  selectedEmojiEl.textContent = state.selectedEmoji;
  emojiPopover.classList.add('hidden');
});

document.addEventListener('click', () => {
  emojiPopover.classList.add('hidden');
});

// Nút ✨ TÌM BIỂU TƯỢNG BẰNG AI (gợi ý thông minh theo từ khóa tiếng Việt)
btnAiEmoji.addEventListener('click', () => {
  const text = `${inputTitle.value} ${inputDesc.value}`.toLowerCase();
  const rules = [
    { kw: ['docker', 'container'], icon: '🐳' },
    { kw: ['cloud', 'azure', 'aws', 'triển khai', 'deploy'], icon: '☁️' },
    { kw: ['code', 'lập trình', 'api', 'web', 'bug', 'database', 'sql'], icon: '💻' },
    { kw: ['test', 'kiểm thử', 'health'], icon: '🧪' },
    { kw: ['log', 'metric', 'chi phí', 'báo cáo', 'slide'], icon: '📊' },
    { kw: ['học', 'bài tập', 'ôn thi', 'đọc sách', 'trường'], icon: '📚' },
    { kw: ['chạy', 'gym', 'thể thao', 'tập', 'sức khỏe'], icon: '💪' },
    { kw: ['nhà', 'dọn', 'nấu', 'phòng'], icon: '🏠' },
    { kw: ['mua', 'siêu thị', 'chợ'], icon: '🛒' },
    { kw: ['họp', 'công ty', 'văn phòng', 'deadline'], icon: '🏢' },
    { kw: ['tiền', 'ngân sách', 'thanh toán'], icon: '💰' }
  ];

  let chosen = null;
  for (const r of rules) {
    if (r.kw.some((k) => text.includes(k))) {
      chosen = r.icon;
      break;
    }
  }
  if (!chosen) {
    if (state.selectedCatIds.length > 0) {
      chosen = findCategory(state.selectedCatIds[0]).emoji;
    } else {
      const pool = ['🚀', '🎯', '💡', '🔥', '📝', '✨'];
      chosen = pool[Math.floor(Math.random() * pool.length)];
    }
  }

  state.selectedEmoji = chosen;
  selectedEmojiEl.textContent = chosen;
  showToast(`Đã chọn biểu tượng phù hợp: ${chosen}`);
});

// Dropdown Danh mục (tối đa 3)
function renderCategoryDropdown() {
  const favs = state.categories.filter((c) => c.favorite);
  const others = state.categories.filter((c) => !c.favorite);

  catFavSection.classList.toggle('hidden', favs.length === 0);

  const makeBtn = (c) => {
    const isSel = state.selectedCatIds.includes(c.id);
    return `
      <button
        type="button"
        class="cat-item-btn ${isSel ? 'selected' : ''}"
        data-cat-id="${escapeHtml(c.id)}"
        style="background:${escapeHtml(c.color)};color:${escapeHtml(c.textColor || '#0a0a0a')}"
      >
        <span>${escapeHtml(c.emoji)} &nbsp;${escapeHtml(c.name)}</span>
        <span>${isSel ? '✓' : ''}</span>
      </button>
    `;
  };

  catFavList.innerHTML = favs.map(makeBtn).join('');
  catOtherList.innerHTML = others.map(makeBtn).join('');

  if (state.selectedCatIds.length === 0) {
    catSelectedText.textContent = 'chưa có';
    catTriggerLabel.textContent = 'Chọn danh mục';
  } else {
    const names = state.selectedCatIds.map((id) => findCategory(id).name).join(', ');
    catSelectedText.textContent = names;
    catTriggerLabel.textContent = names;
  }
}

btnCatDropdown.addEventListener('click', () => {
  const isHidden = catDropdownPanel.classList.toggle('hidden');
  catTriggerArrow.classList.toggle('open', !isHidden);
});

catDropdownPanel.addEventListener('click', (e) => {
  const btn = e.target.closest('.cat-item-btn');
  if (!btn) return;
  const catId = btn.dataset.catId;

  if (state.selectedCatIds.includes(catId)) {
    state.selectedCatIds = state.selectedCatIds.filter((id) => id !== catId);
  } else {
    if (state.selectedCatIds.length >= 3) {
      showToast('Chỉ được chọn tối đa 3 danh mục!', 'error');
      return;
    }
    state.selectedCatIds.push(catId);
  }
  renderCategoryDropdown();
});

function openCreateForm() {
  state.editingTaskId = null;
  state.selectedEmoji = '🤪';
  state.selectedCatIds = [];
  selectedEmojiEl.textContent = '🤪';
  taskForm.reset();
  inputDue.type = 'text';
  statusFieldWrap.classList.add('hidden');
  inputStatus.value = 'pending';

  formViewTitle.textContent = 'Thêm Công Việc Mới';
  btnSubmitTask.textContent = 'Tạo Công Việc';
  catDropdownPanel.classList.add('hidden');
  catTriggerArrow.classList.remove('open');
  renderCategoryDropdown();
  showView('form');
}

function openEditForm(task) {
  state.editingTaskId = task.id;
  state.selectedEmoji = task.icon || '🤪';
  state.selectedCatIds = Array.isArray(task.categories) ? [...task.categories] : [];
  selectedEmojiEl.textContent = state.selectedEmoji;

  inputTitle.value = task.title || '';
  inputDesc.value = task.description || '';
  if (task.due_date) {
    inputDue.type = 'date';
    inputDue.value = task.due_date;
  } else {
    inputDue.type = 'text';
    inputDue.value = '';
  }
  inputMinutes.value = task.estimated_minutes || '';
  inputStatus.value = task.status || 'pending';
  statusFieldWrap.classList.remove('hidden');

  formViewTitle.textContent = 'Cập Nhật Công Việc';
  btnSubmitTask.textContent = 'Lưu Thay Đổi';
  catDropdownPanel.classList.add('hidden');
  catTriggerArrow.classList.remove('open');
  renderCategoryDropdown();
  showView('form');
}

btnOpenCreate.addEventListener('click', openCreateForm);
btnBackHome.addEventListener('click', () => showView('home'));

taskForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    title: inputTitle.value,
    description: inputDesc.value,
    due_date: inputDue.value || null,
    estimated_minutes: inputMinutes.value ? Number(inputMinutes.value) : null,
    icon: state.selectedEmoji,
    categories: state.selectedCatIds,
    status: state.editingTaskId ? inputStatus.value : 'pending'
  };

  try {
    if (state.editingTaskId) {
      await apiRequest(`/api/tasks/${state.editingTaskId}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      showToast('Đã cập nhật công việc!', 'success');
    } else {
      await apiRequest('/api/tasks', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      showToast('Đã tạo công việc mới!', 'success');
    }
    showView('home');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

// ==================== MODAL CHỈNH SỬA DANH MỤC ====================
function renderManageCategories() {
  manageCatList.innerHTML = state.categories
    .map(
      (c) => `
      <div class="manage-cat-row" style="background:${escapeHtml(c.color)};color:${escapeHtml(
        c.textColor || '#0a0a0a'
      )}">
        <span>${escapeHtml(c.emoji)} ${escapeHtml(c.name)}</span>
        <div class="manage-cat-actions">
          <button type="button" class="icon-mini-btn" data-m-action="fav" data-id="${escapeHtml(c.id)}" title="Đánh dấu Yêu thích">
            ${c.favorite ? '★' : '☆'}
          </button>
          <button type="button" class="icon-mini-btn" data-m-action="del" data-id="${escapeHtml(c.id)}" title="Xóa danh mục">
            🗑️
          </button>
        </div>
      </div>
    `
    )
    .join('');
}

btnEditCategories.addEventListener('click', () => {
  renderManageCategories();
  catModal.classList.remove('hidden');
});

btnCloseCatModal.addEventListener('click', () => catModal.classList.add('hidden'));
catModal.addEventListener('click', (e) => {
  if (e.target === catModal) catModal.classList.add('hidden');
});

manageCatList.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-m-action]');
  if (!btn) return;
  const id = btn.dataset.id;
  const act = btn.dataset.mAction;

  if (act === 'fav') {
    state.categories = state.categories.map((c) =>
      c.id === id ? { ...c, favorite: !c.favorite } : c
    );
  } else if (act === 'del') {
    if (state.categories.length <= 1) {
      showToast('Cần giữ lại ít nhất 1 danh mục!', 'error');
      return;
    }
    state.categories = state.categories.filter((c) => c.id !== id);
    state.selectedCatIds = state.selectedCatIds.filter((cid) => cid !== id);
  }

  saveCategories(state.categories);
  renderManageCategories();
  renderCategoryDropdown();
});

addCatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const emoji = document.getElementById('new-cat-emoji').value.trim() || '🏷️';
  const name = document.getElementById('new-cat-name').value.trim();
  const color = document.getElementById('new-cat-color').value || '#38bdf8';
  if (!name) return;

  const id = 'cat-' + Date.now();
  state.categories.push({
    id,
    name,
    emoji,
    color,
    textColor: '#0a0a0a',
    favorite: false
  });
  saveCategories(state.categories);
  document.getElementById('new-cat-name').value = '';
  renderManageCategories();
  renderCategoryDropdown();
  showToast(`Đã thêm danh mục "${name}"!`);
});

// Khởi tạo màn hình ban đầu
if (state.token && state.user) {
  showView('home');
} else {
  showView('auth');
}

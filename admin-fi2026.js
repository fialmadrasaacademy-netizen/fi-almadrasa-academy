/**
 * Fi Almadrasa Academy - Hidden Admin Dashboard Logic
 * Uses Supabase Auth (JWT) + Row Level Security (no hardcoded passwords or secret keys)
 */

const SUPABASE_URL = 'https://xggolwfcgggopkrqzprr.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_gP5k5XTvb5p_G4evxdlk7Q_fmkdsrsN';
const ADMIN_ALIAS_EMAIL = 'admin@fialmadrasa.com';
const SESSION_TOKEN_KEY = 'fi_admin_jwt';
const SESSION_EMAIL_KEY = 'fi_admin_email';

let enrollmentsCache = [];
let sessionsCache = [];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getAuthHeaders(extra = {}) {
  const token = sessionStorage.getItem(SESSION_TOKEN_KEY);
  return {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${token}`,
    ...extra
  };
}

function showToast(msg, isError = false) {
  const toast = document.getElementById('admin-toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.className = isError
    ? 'mb-6 p-3.5 rounded-2xl text-xs font-bold bg-rose-50 border border-rose-200 text-rose-700'
    : 'mb-6 p-3.5 rounded-2xl text-xs font-bold bg-emerald-50 border border-emerald-200 text-emerald-700';
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 4000);
}

function resolveAdminEmail(input) {
  const trimmed = input.trim();
  if (!trimmed.includes('@') && trimmed.toLowerCase() === 'admin') {
    return ADMIN_ALIAS_EMAIL;
  }
  return trimmed;
}

document.addEventListener('DOMContentLoaded', () => {
  initLogin();
  initTabs();
  initFilters();
  initSessionForm();

  const existingToken = sessionStorage.getItem(SESSION_TOKEN_KEY);
  if (existingToken) {
    enterDashboard();
  }
});

function initLogin() {
  const loginForm = document.getElementById('admin-login-form');
  const toggleBtn = document.getElementById('toggle-pass-btn');
  const passInput = document.getElementById('admin-pass');
  const errBox = document.getElementById('login-error-box');
  const loginBtn = document.getElementById('login-submit-btn');
  const logoutBtn = document.getElementById('admin-logout-btn');
  const refreshBtn = document.getElementById('refresh-all-btn');

  if (toggleBtn && passInput) {
    toggleBtn.addEventListener('click', () => {
      const isPass = passInput.type === 'password';
      passInput.type = isPass ? 'text' : 'password';
      toggleBtn.textContent = isPass ? 'إخفاء' : 'إظهار';
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      errBox.classList.add('hidden');
      const email = resolveAdminEmail(document.getElementById('admin-user').value);
      const password = passInput.value;

      loginBtn.disabled = true;
      loginBtn.textContent = 'جاري التحقق...';

      try {
        const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
          method: 'POST',
          headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ email, password })
        });

        const data = await res.json();
        if (!res.ok || !data.access_token) {
          throw new Error(data.error_description || data.msg || 'بيانات الدخول غير صحيحة');
        }

        sessionStorage.setItem(SESSION_TOKEN_KEY, data.access_token);
        sessionStorage.setItem(SESSION_EMAIL_KEY, data.user?.email || email);
        enterDashboard();
      } catch (err) {
        errBox.textContent = `❌ تعذر تسجيل الدخول: ${err.message}`;
        errBox.classList.remove('hidden');
      } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = 'تسجيل الدخول للوحة الإدارة ←';
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      sessionStorage.removeItem(SESSION_TOKEN_KEY);
      sessionStorage.removeItem(SESSION_EMAIL_KEY);
      document.getElementById('admin-dashboard-view').classList.add('hidden');
      document.getElementById('admin-login-view').classList.remove('hidden');
      if (loginForm) loginForm.reset();
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => loadAllData());
  }
}

async function enterDashboard() {
  document.getElementById('admin-login-view').classList.add('hidden');
  document.getElementById('admin-dashboard-view').classList.remove('hidden');
  const emailBadge = document.getElementById('admin-email-badge');
  if (emailBadge) {
    emailBadge.textContent = sessionStorage.getItem(SESSION_EMAIL_KEY) || ADMIN_ALIAS_EMAIL;
  }
  await loadAllData();
}

async function loadAllData() {
  await Promise.all([loadEnrollments(), loadSessions()]);
  updateStats();
}

function updateStats() {
  const total = enrollmentsCache.length;
  const pending = enrollmentsCache.filter(e => e.status === 'pending').length;
  const done = enrollmentsCache.filter(e => e.status === 'contacted' || e.status === 'enrolled').length;
  const activeSessions = sessionsCache.filter(s => s.is_active).length;

  document.getElementById('stat-total-enrollments').textContent = total;
  document.getElementById('stat-pending-enrollments').textContent = pending;
  document.getElementById('stat-done-enrollments').textContent = done;
  document.getElementById('stat-active-sessions').textContent = activeSessions;
}

function initTabs() {
  const btnEnr = document.getElementById('tab-enrollments-btn');
  const btnSes = document.getElementById('tab-sessions-btn');
  const panelEnr = document.getElementById('tab-enrollments-panel');
  const panelSes = document.getElementById('tab-sessions-panel');

  if (!btnEnr || !btnSes) return;

  btnEnr.addEventListener('click', () => {
    btnEnr.className = 'admin-tab-btn px-5 py-2.5 rounded-xl bg-slate-900 text-white font-black text-sm shadow-sm transition';
    btnSes.className = 'admin-tab-btn px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-sm transition';
    panelEnr.classList.remove('hidden');
    panelSes.classList.add('hidden');
  });

  btnSes.addEventListener('click', () => {
    btnSes.className = 'admin-tab-btn px-5 py-2.5 rounded-xl bg-slate-900 text-white font-black text-sm shadow-sm transition';
    btnEnr.className = 'admin-tab-btn px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-sm transition';
    panelSes.classList.remove('hidden');
    panelEnr.classList.add('hidden');
  });
}

// ================= ENROLLMENTS CRUD =================
async function loadEnrollments() {
  const tbody = document.getElementById('enrollments-tbody');
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/enrollments?select=*&order=created_at.desc`, {
      headers: getAuthHeaders({ Accept: 'application/json' })
    });
    if (res.status === 401 || res.status === 403) {
      showToast('⚠️ ليس لديك صلاحية الإدارة في Supabase أو انتهت الجلسة. تأكد من تشغيل SQL صلاحيات الأدمن.', true);
      enrollmentsCache = [];
      renderEnrollments();
      return;
    }
    if (!res.ok) throw new Error('فشل تحميل طلبات التسجيل');
    enrollmentsCache = await res.json();
    renderEnrollments();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="9" class="py-8 text-center text-rose-600 font-bold">${escapeHtml(err.message)}</td></tr>`;
  }
}

function initFilters() {
  ['filter-search', 'filter-track', 'filter-status'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', renderEnrollments);
  });
}

function renderEnrollments() {
  const tbody = document.getElementById('enrollments-tbody');
  const q = (document.getElementById('filter-search')?.value || '').trim().toLowerCase();
  const trackF = document.getElementById('filter-track')?.value || 'all';
  const statusF = document.getElementById('filter-status')?.value || 'all';

  const filtered = enrollmentsCache.filter(row => {
    if (trackF !== 'all' && row.track !== trackF) return false;
    if (statusF !== 'all' && row.status !== statusF) return false;
    if (q) {
      const hay = `${row.parent_name} ${row.student_name} ${row.country} ${row.phone} ${row.grade_stage}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" class="py-10 text-center text-slate-400 font-bold">لا توجد طلبات مطابقة حالياً</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(row => {
    const dateStr = row.created_at ? new Date(row.created_at).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
    const cleanPhone = String(row.phone || '').replace(/[^\d]/g, '');
    const waHref = cleanPhone ? `https://wa.me/${cleanPhone}` : '#';

    return `
      <tr class="hover:bg-slate-50/80 transition">
        <td class="py-3.5 px-4 text-slate-500 whitespace-nowrap">${escapeHtml(dateStr)}</td>
        <td class="py-3.5 px-4 font-black text-slate-900">${escapeHtml(row.parent_name)}</td>
        <td class="py-3.5 px-4 font-bold text-slate-800">${escapeHtml(row.student_name)}</td>
        <td class="py-3.5 px-4 font-semibold text-slate-600">${escapeHtml(row.country)}</td>
        <td class="py-3.5 px-4">
          <span class="block font-bold text-slate-800">${escapeHtml(row.track)}</span>
          <span class="text-[11px] text-slate-500">${escapeHtml(row.grade_stage)}</span>
        </td>
        <td class="py-3.5 px-4 font-semibold text-slate-700">${escapeHtml(row.package_name)}</td>
        <td class="py-3.5 px-4 whitespace-nowrap">
          <div class="flex items-center gap-2">
            <span dir="ltr" class="font-mono font-bold text-slate-800">${escapeHtml(row.phone)}</span>
            ${cleanPhone ? `<a href="${waHref}" target="_blank" class="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold hover:bg-emerald-600 hover:text-white transition">واتساب</a>` : ''}
          </div>
        </td>
        <td class="py-3.5 px-4">
          <select class="enr-status-select px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-xs" data-id="${escapeHtml(row.id)}">
            <option value="pending" ${row.status === 'pending' ? 'selected' : ''}>⏳ قيد الانتظار</option>
            <option value="contacted" ${row.status === 'contacted' ? 'selected' : ''}>📞 تم التواصل</option>
            <option value="enrolled" ${row.status === 'enrolled' ? 'selected' : ''}>✅ مشترك بالفعل</option>
          </select>
        </td>
        <td class="py-3.5 px-4">
          <button class="delete-enr-btn px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white font-bold transition" data-id="${escapeHtml(row.id)}">
            حذف
          </button>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.enr-status-select').forEach(sel => {
    sel.addEventListener('change', async () => {
      await updateEnrollmentStatus(sel.getAttribute('data-id'), sel.value);
    });
  });

  tbody.querySelectorAll('.delete-enr-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (confirm('هل أنت متأكد من حذف هذا الطلب؟')) {
        await deleteEnrollment(btn.getAttribute('data-id'));
      }
    });
  });
}

async function updateEnrollmentStatus(id, newStatus) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/enrollments?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: getAuthHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
    body: JSON.stringify({ status: newStatus })
  });
  if (res.ok) {
    const item = enrollmentsCache.find(e => e.id === id);
    if (item) item.status = newStatus;
    updateStats();
    showToast('✅ تم تحديث حالة الطلب بنجاح');
  } else {
    showToast('❌ تعذر تحديث الحالة', true);
  }
}

async function deleteEnrollment(id) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/enrollments?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  if (res.ok) {
    enrollmentsCache = enrollmentsCache.filter(e => e.id !== id);
    renderEnrollments();
    updateStats();
    showToast('🗑️ تم حذف الطلب');
  } else {
    showToast('❌ تعذر حذف الطلب', true);
  }
}

// ================= LIVE SESSIONS CRUD =================
const trackNames = {
  arabic_track: 'قسم المنهج العربي',
  languages_track: 'قسم اللغات',
  quran_track: 'تحفيظ القرآن',
  vip_investor: 'المستثمر الصغير VIP'
};

async function loadSessions() {
  const tbody = document.getElementById('sessions-admin-tbody');
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/live_sessions?select=*&order=track_key.asc,sort_order.asc,id.asc`, {
      headers: getAuthHeaders({ Accept: 'application/json' })
    });
    if (!res.ok) throw new Error('فشل تحميل السيشنات');
    sessionsCache = await res.json();
    renderAdminSessions();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-rose-600 font-bold">${escapeHtml(err.message)}</td></tr>`;
  }
}

function renderAdminSessions() {
  const tbody = document.getElementById('sessions-admin-tbody');
  const visible = sessionsCache.filter(s => s.track_key !== 'international_track');

  if (visible.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="py-10 text-center text-slate-400 font-bold">لا توجد سيشنات بعد</td></tr>';
    return;
  }

  tbody.innerHTML = visible.map(s => {
    const isLive = s.status === 'live';
    return `
      <tr class="hover:bg-slate-50/80 transition ${s.is_active ? '' : 'opacity-50'}">
        <td class="py-3.5 px-4 font-bold text-slate-700 whitespace-nowrap">${escapeHtml(trackNames[s.track_key] || s.track_key)}</td>
        <td class="py-3.5 px-4 font-black text-slate-900">${escapeHtml(s.subject)}</td>
        <td class="py-3.5 px-4 font-semibold text-slate-700">${escapeHtml(s.teacher)}</td>
        <td class="py-3.5 px-4 text-slate-600">${escapeHtml(s.session_time)}</td>
        <td class="py-3.5 px-4 whitespace-nowrap">
          <button class="toggle-live-btn px-3 py-1 rounded-full font-extrabold text-[11px] ${isLive ? 'bg-rose-500 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'} transition" data-id="${s.id}" data-status="${s.status}">
            ${isLive ? '🔴 جارية الآن (Live)' : '⏳ مجدولة (تفعيل Live)'}
          </button>
        </td>
        <td class="py-3.5 px-4">
          <a href="${escapeHtml(s.meeting_link)}" target="_blank" class="text-teal-700 font-bold hover:underline block truncate max-w-[160px]" dir="ltr">${escapeHtml(s.meeting_link)}</a>
          <span class="text-[11px] font-mono text-slate-500">Pass: ${escapeHtml(s.passcode)}</span>
        </td>
        <td class="py-3.5 px-4 whitespace-nowrap">
          <div class="flex items-center gap-1.5">
            <button class="edit-sess-btn px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-800 font-bold transition" data-id="${s.id}">تعديل</button>
            <button class="toggle-active-btn px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-500 hover:text-white text-amber-800 font-bold transition" data-id="${s.id}" data-active="${s.is_active}">
              ${s.is_active ? 'إخفاء' : 'إظهار'}
            </button>
            <button class="delete-sess-btn px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 font-bold transition" data-id="${s.id}">حذف</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.toggle-live-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const nextStatus = btn.getAttribute('data-status') === 'live' ? 'upcoming' : 'live';
      await patchSession(id, { status: nextStatus }, '✅ تم تحديث حالة البث المباشر');
    });
  });

  tbody.querySelectorAll('.toggle-active-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const nextActive = btn.getAttribute('data-active') !== 'true';
      await patchSession(id, { is_active: nextActive }, nextActive ? '✅ تم إظهار السيشن للطلاب' : 'تم إخفاء السيشن');
    });
  });

  tbody.querySelectorAll('.edit-sess-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-id'));
      const item = sessionsCache.find(x => x.id === id);
      if (item) populateSessionForm(item);
    });
  });

  tbody.querySelectorAll('.delete-sess-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (confirm('هل أنت متأكد من حذف هذا السيشن؟')) {
        const id = btn.getAttribute('data-id');
        const res = await fetch(`${SUPABASE_URL}/rest/v1/live_sessions?id=eq.${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: getAuthHeaders()
        });
        if (res.ok) {
          await loadSessions();
          updateStats();
          showToast('🗑️ تم حذف السيشن');
        } else {
          showToast('❌ تعذر حذف السيشن', true);
        }
      }
    });
  });
}

function populateSessionForm(item) {
  document.getElementById('edit-session-id').value = item.id;
  document.getElementById('sess-track').value = item.track_key;
  document.getElementById('sess-subject').value = item.subject;
  document.getElementById('sess-teacher').value = item.teacher;
  document.getElementById('sess-time').value = item.session_time;
  document.getElementById('sess-room').value = item.room;
  document.getElementById('sess-passcode').value = item.passcode;
  document.getElementById('sess-link').value = item.meeting_link;
  document.getElementById('sess-status').value = item.status;
  document.getElementById('session-form-title').textContent = `✏️ تعديل السيشن: ${item.subject}`;
  document.getElementById('cancel-edit-session-btn').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function initSessionForm() {
  const form = document.getElementById('session-admin-form');
  const cancelBtn = document.getElementById('cancel-edit-session-btn');

  if (!form) return;

  const resetForm = () => {
    form.reset();
    document.getElementById('edit-session-id').value = '';
    document.getElementById('session-form-title').textContent = '➕ إضافة أو تعديل سيشن مباشر';
    cancelBtn.classList.add('hidden');
  };

  if (cancelBtn) cancelBtn.addEventListener('click', resetForm);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = document.getElementById('edit-session-id').value;
    const payload = {
      track_key: document.getElementById('sess-track').value,
      subject: document.getElementById('sess-subject').value.trim(),
      teacher: document.getElementById('sess-teacher').value.trim(),
      session_time: document.getElementById('sess-time').value.trim(),
      room: document.getElementById('sess-room').value.trim(),
      passcode: document.getElementById('sess-passcode').value.trim(),
      meeting_link: document.getElementById('sess-link').value.trim(),
      status: document.getElementById('sess-status').value,
      is_active: true
    };

    if (editId) {
      await patchSession(editId, payload, '✅ تم حفظ تعديلات السيشن');
      resetForm();
    } else {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/live_sessions`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        resetForm();
        await loadSessions();
        updateStats();
        showToast('✅ تم إضافة السيشن الجديد وسيظهر للطلاب فوراً');
      } else {
        showToast('❌ تعذر إضافة السيشن (تأكد من صلاحيات الأدمن في Supabase)', true);
      }
    }
  });
}

async function patchSession(id, bodyObj, successMsg) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/live_sessions?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: getAuthHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
    body: JSON.stringify(bodyObj)
  });
  if (res.ok) {
    await loadSessions();
    updateStats();
    showToast(successMsg);
  } else {
    showToast('❌ تعذر التحديث (تأكد من تشغيل SQL صلاحيات الأدمن)', true);
  }
}

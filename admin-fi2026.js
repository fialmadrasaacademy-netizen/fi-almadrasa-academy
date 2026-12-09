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
let studentsCache = [];
let videosCache = [];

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
  initVideoForm();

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
  await Promise.all([loadStudents(), loadVideos(), loadEnrollments(), loadSessions()]);
  updateStats();
}

function updateStats() {
  const totalEnr = enrollmentsCache.length;
  const pendingEnr = enrollmentsCache.filter(e => e.status === 'pending').length;
  const totalStudents = studentsCache.length;
  const paidStudents = studentsCache.filter(s => s.payment_status === 'paid').length;
  const activeContent = sessionsCache.filter(s => s.is_active).length + videosCache.filter(v => v.is_active).length;

  const setStat = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setStat('stat-total-enrollments', totalEnr);
  setStat('stat-pending-enrollments', pendingEnr);
  setStat('stat-total-students', totalStudents);
  setStat('stat-paid-students', paidStudents);
  setStat('stat-active-sessions', activeContent);
}

function initTabs() {
  const tabBtns = document.querySelectorAll('.admin-tab-btn');
  const panels = {
    students: document.getElementById('tab-students-panel'),
    videos: document.getElementById('tab-videos-panel'),
    sessions: document.getElementById('tab-sessions-panel'),
    enrollments: document.getElementById('tab-enrollments-panel')
  };

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetKey = btn.getAttribute('data-tab');
      tabBtns.forEach(b => {
        b.className = 'admin-tab-btn px-5 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-sm transition';
      });
      btn.className = 'admin-tab-btn px-5 py-2.5 rounded-xl bg-slate-900 text-white font-black text-sm shadow-sm transition';

      Object.entries(panels).forEach(([key, panel]) => {
        if (!panel) return;
        panel.classList.toggle('hidden', key !== targetKey);
      });
    });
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
  ['student-filter-search', 'student-filter-payment'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', renderAdminStudents);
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


// ================= STUDENTS & PAYMENT APPROVAL =================
async function loadStudents() {
  const tbody = document.getElementById('students-admin-tbody');
  if (!tbody) return;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/student_profiles?select=*&order=created_at.desc`, {
      headers: getAuthHeaders({ Accept: 'application/json' })
    });
    if (!res.ok) throw new Error('يرجى تشغيل كود SQL المحدّث لإدارة الطلاب في Supabase');
    studentsCache = await res.json();
    renderAdminStudents();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-rose-600 font-bold">${escapeHtml(err.message)}</td></tr>`;
  }
}

function renderAdminStudents() {
  const tbody = document.getElementById('students-admin-tbody');
  if (!tbody) return;

  const q = (document.getElementById('student-filter-search')?.value || '').trim().toLowerCase();
  const payFilter = document.getElementById('student-filter-payment')?.value || 'all';

  const filtered = studentsCache.filter(row => {
    if (payFilter !== 'all' && row.payment_status !== payFilter) return false;
    if (q) {
      const hay = `${row.student_full_name} ${row.parent_phone} ${row.email} ${row.track} ${row.package_name}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="py-10 text-center text-slate-400 font-bold">لا يوجد طلاب مسجلون مطابقون حالياً</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(row => {
    const isPaid = row.payment_status === 'paid';
    const dateStr = row.created_at ? new Date(row.created_at).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' }) : '';
    const cleanPhone = String(row.parent_phone || '').replace(/[^\d]/g, '');
    const waHref = cleanPhone ? `https://wa.me/${cleanPhone}` : '#';
    const providerBadge = row.auth_provider === 'google'
      ? '<span class="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-black">Google</span>'
      : '<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">Email</span>';

    return `
      <tr class="hover:bg-slate-50/80 transition">
        <td class="py-3.5 px-4 text-slate-500 whitespace-nowrap">${escapeHtml(dateStr)}</td>
        <td class="py-3.5 px-4 font-black text-slate-900">${escapeHtml(row.student_full_name || '(بانتظار استكمال الاسم)')}</td>
        <td class="py-3.5 px-4 whitespace-nowrap">
          <div class="flex items-center gap-2">
            <span dir="ltr" class="font-mono font-bold text-slate-800">${escapeHtml(row.parent_phone || '-')}</span>
            ${cleanPhone ? `<a href="${waHref}" target="_blank" class="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold hover:bg-emerald-600 hover:text-white transition">واتساب</a>` : ''}
          </div>
        </td>
        <td class="py-3.5 px-4">
          <div class="flex items-center gap-1.5">
            ${providerBadge}
            <span dir="ltr" class="text-[11px] font-mono text-slate-600">${escapeHtml(row.email || '-')}</span>
          </div>
        </td>
        <td class="py-3.5 px-4">
          <span class="block font-bold text-slate-800">${escapeHtml(row.track)} ${row.grade_stage ? `(${escapeHtml(row.grade_stage)})` : ''}</span>
          <span class="text-[11px] text-rose-600 font-bold">${escapeHtml(row.package_name)}</span>
        </td>
        <td class="py-3.5 px-4 whitespace-nowrap">
          ${isPaid
            ? '<span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-black text-[11px]">✅ مدفوع ومفعّل</span>'
            : '<span class="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-black text-[11px]">🔒 بانتظار الدفع</span>'}
        </td>
        <td class="py-3.5 px-4 whitespace-nowrap">
          <div class="flex items-center gap-1.5">
            <button class="toggle-pay-btn px-3 py-1.5 rounded-lg font-black transition ${isPaid ? 'bg-amber-50 hover:bg-amber-500 text-amber-800 hover:text-white' : 'bg-emerald-600 hover:bg-emerald-700 text-white'}" data-id="${escapeHtml(row.id)}" data-paid="${isPaid}">
              ${isPaid ? 'إلغاء التفعيل' : '✅ تأكيد الدفع وفتح الكورسات'}
            </button>
            <button class="delete-student-btn px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white font-bold transition" data-id="${escapeHtml(row.id)}">
              حذف
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.toggle-pay-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const currentlyPaid = btn.getAttribute('data-paid') === 'true';
      const nextStatus = currentlyPaid ? 'pending' : 'paid';
      const res = await fetch(`${SUPABASE_URL}/rest/v1/student_profiles?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: getAuthHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({
          payment_status: nextStatus,
          paid_at: nextStatus === 'paid' ? new Date().toISOString() : null
        })
      });
      if (res.ok) {
        await loadStudents();
        updateStats();
        showToast(nextStatus === 'paid' ? '✅ تم تأكيد الدفع وفتح الفيديوهات والكورسات للطالب!' : '🔒 تم إقفال الفيديوهات على الطالب');
      } else {
        showToast('❌ تعذر تحديث حالة الدفع', true);
      }
    });
  });

  tbody.querySelectorAll('.delete-student-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('هل تريد حذف بيانات هذا الطالب من الجدول؟')) return;
      const id = btn.getAttribute('data-id');
      const res = await fetch(`${SUPABASE_URL}/rest/v1/student_profiles?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      if (res.ok) {
        await loadStudents();
        updateStats();
        showToast('🗑️ تم حذف ملف الطالب');
      } else {
        showToast('❌ تعذر حذف ملف الطالب', true);
      }
    });
  });
}

// ================= COURSE VIDEOS CRUD =================
async function loadVideos() {
  const tbody = document.getElementById('videos-admin-tbody');
  if (!tbody) return;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/course_videos?select=*&order=track_key.asc,sort_order.asc,id.asc`, {
      headers: getAuthHeaders({ Accept: 'application/json' })
    });
    if (!res.ok) throw new Error('يرجى تشغيل كود SQL لجدول الفيديوهات في Supabase');
    videosCache = await res.json();
    renderAdminVideos();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5" class="py-8 text-center text-rose-600 font-bold">${escapeHtml(err.message)}</td></tr>`;
  }
}

function renderAdminVideos() {
  const tbody = document.getElementById('videos-admin-tbody');
  if (!tbody) return;

  if (videosCache.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="py-10 text-center text-slate-400 font-bold">لا توجد فيديوهات مضافة بعد</td></tr>';
    return;
  }

  tbody.innerHTML = videosCache.map(v => `
    <tr class="hover:bg-slate-50/80 transition ${v.is_active ? '' : 'opacity-50'}">
      <td class="py-3.5 px-4 font-bold text-slate-700 whitespace-nowrap">${escapeHtml(trackNames[v.track_key] || v.track_key)}</td>
      <td class="py-3.5 px-4">
        <span class="block font-black text-slate-900">${escapeHtml(v.title)}</span>
        <span class="text-[11px] font-bold text-rose-600">${escapeHtml(v.subject)}</span>
      </td>
      <td class="py-3.5 px-4">
        <span class="block font-semibold text-slate-700">${escapeHtml(v.teacher)}</span>
        <span class="text-[11px] text-slate-500">⏱️ ${escapeHtml(v.duration)}</span>
      </td>
      <td class="py-3.5 px-4">
        <a href="${escapeHtml(v.video_url)}" target="_blank" class="text-teal-700 font-bold hover:underline block truncate max-w-[180px]" dir="ltr">${escapeHtml(v.video_url)}</a>
      </td>
      <td class="py-3.5 px-4 whitespace-nowrap">
        <div class="flex items-center gap-1.5">
          <button class="edit-vid-btn px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-900 hover:text-white text-slate-800 font-bold transition" data-id="${v.id}">تعديل</button>
          <button class="toggle-vid-btn px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-500 hover:text-white text-amber-800 font-bold transition" data-id="${v.id}" data-active="${v.is_active}">
            ${v.is_active ? 'إخفاء' : 'إظهار'}
          </button>
          <button class="delete-vid-btn px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 font-bold transition" data-id="${v.id}">حذف</button>
        </div>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.edit-vid-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-id'));
      const item = videosCache.find(x => x.id === id);
      if (!item) return;
      document.getElementById('edit-video-id').value = item.id;
      document.getElementById('vid-track').value = item.track_key;
      document.getElementById('vid-subject').value = item.subject;
      document.getElementById('vid-title').value = item.title;
      document.getElementById('vid-teacher').value = item.teacher;
      document.getElementById('vid-duration').value = item.duration;
      document.getElementById('vid-desc').value = item.description || '';
      document.getElementById('vid-url').value = item.video_url;
      document.getElementById('video-form-title').textContent = `✏️ تعديل الفيديو: ${item.title}`;
      document.getElementById('cancel-edit-video-btn').classList.remove('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  tbody.querySelectorAll('.toggle-vid-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const nextActive = btn.getAttribute('data-active') !== 'true';
      const res = await fetch(`${SUPABASE_URL}/rest/v1/course_videos?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: getAuthHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({ is_active: nextActive })
      });
      if (res.ok) {
        await loadVideos();
        updateStats();
        showToast(nextActive ? '✅ تم إظهار الفيديو للطلاب المدفوعين' : 'تم إخفاء الفيديو');
      } else {
        showToast('❌ تعذر التحديث', true);
      }
    });
  });

  tbody.querySelectorAll('.delete-vid-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('هل تريد حذف هذا الفيديو؟')) return;
      const id = btn.getAttribute('data-id');
      const res = await fetch(`${SUPABASE_URL}/rest/v1/course_videos?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      if (res.ok) {
        await loadVideos();
        updateStats();
        showToast('🗑️ تم حذف الفيديو');
      } else {
        showToast('❌ تعذر حذف الفيديو', true);
      }
    });
  });
}

function initVideoForm() {
  const form = document.getElementById('video-admin-form');
  const cancelBtn = document.getElementById('cancel-edit-video-btn');
  if (!form) return;

  const resetForm = () => {
    form.reset();
    document.getElementById('edit-video-id').value = '';
    document.getElementById('video-form-title').textContent = '➕ إضافة أو تعديل فيديو كورس (يظهر للمدفوعين فقط)';
    cancelBtn.classList.add('hidden');
  };

  if (cancelBtn) cancelBtn.addEventListener('click', resetForm);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = document.getElementById('edit-video-id').value;
    const payload = {
      track_key: document.getElementById('vid-track').value,
      subject: document.getElementById('vid-subject').value.trim(),
      title: document.getElementById('vid-title').value.trim(),
      teacher: document.getElementById('vid-teacher').value.trim(),
      duration: document.getElementById('vid-duration').value.trim(),
      description: document.getElementById('vid-desc').value.trim(),
      video_url: document.getElementById('vid-url').value.trim(),
      is_active: true
    };

    const url = editId
      ? `${SUPABASE_URL}/rest/v1/course_videos?id=eq.${encodeURIComponent(editId)}`
      : `${SUPABASE_URL}/rest/v1/course_videos`;
    const method = editId ? 'PATCH' : 'POST';

    const res = await fetch(url, {
      method,
      headers: getAuthHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      resetForm();
      await loadVideos();
      updateStats();
      showToast(editId ? '✅ تم تعديل الفيديو بنجاح' : '✅ تم إضافة الفيديو لمكتبة المدفوعين');
    } else {
      showToast('❌ تعذر حفظ الفيديو (تأكد من تشغيل SQL الجديد في Supabase)', true);
    }
  });
}

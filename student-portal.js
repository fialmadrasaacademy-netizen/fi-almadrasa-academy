/**
 * Fi Almadrasa Academy - Integrated Student Registration, Google Login & Payment-Gated Classroom
 * Enforces triple name, parent phone, Google OAuth inside Student Panel, and paid-only access via Supabase RLS.
 */
(function () {

const SUPABASE_URL = 'https://xggolwfcgggopkrqzprr.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_gP5k5XTvb5p_G4evxdlk7Q_fmkdsrsN';
const STUDENT_SESSION_KEY = 'fi_student_session';

const TRACK_LABELS = {
  arabic_track: 'قسم المنهج العربي',
  languages_track: 'قسم اللغات والتجريبي',
  quran_track: 'تحفيظ القرآن الكريم',
  vip_investor: 'المستثمر الصغير VIP'
};

let currentSession = null;
let currentProfile = null;
let videosCache = [];
let activeVideoFilter = 'all';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeHttpUrl(url) {
  try {
    const u = new URL(String(url || '').trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function showToast(msg, isError = false) {
  const box = document.getElementById('portal-toast');
  if (!box) return;
  box.textContent = msg;
  box.className = isError
    ? 'mb-6 p-4 rounded-2xl text-xs sm:text-sm font-bold shadow-sm bg-rose-50 border border-rose-200 text-rose-700'
    : 'mb-6 p-4 rounded-2xl text-xs sm:text-sm font-bold shadow-sm bg-emerald-50 border border-emerald-200 text-emerald-700';
  box.classList.remove('hidden');
  setTimeout(() => box.classList.add('hidden'), 5000);
}

function getStudentHeaders(extra = {}) {
  const token = currentSession?.access_token || '';
  return {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${token}`,
    ...extra
  };
}

function saveSession(sessionObj) {
  currentSession = sessionObj;
  localStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(sessionObj));
}

function clearSession() {
  currentSession = null;
  currentProfile = null;
  videosCache = [];
  localStorage.removeItem(STUDENT_SESSION_KEY);
}

function loadStoredSession() {
  try {
    const raw = localStorage.getItem(STUDENT_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function isValidTripleName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return parts.length >= 3;
}

function isValidPhone(phone) {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  return digits.length >= 8;
}

function isProfileComplete(profile) {
  return profile && isValidTripleName(profile.student_full_name) && isValidPhone(profile.parent_phone);
}

function openStudentModal() {
  const modal = document.getElementById('student-portal-modal');
  if (!modal) return;
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeStudentModal() {
  const modal = document.getElementById('student-portal-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function updateTopPortalButtons(isLoggedIn) {
  document.querySelectorAll('.open-student-portal-btn').forEach(btn => {
    const isCompact = btn.classList.contains('lg:hidden') || btn.closest('.lg\\:hidden');
    btn.innerHTML = isLoggedIn
      ? `<span>${isCompact ? 'حسابي' : '🎓 حساب الطالب'}</span>`
      : `<span>${isCompact ? 'تسجيل الدخول' : '🎓 تسجيل دخول الطالب'}</span>`;
  });
}

function initStudentPortalModal() {
  const modal = document.getElementById('student-portal-modal');
  document.querySelectorAll('.open-student-portal-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      openStudentModal();
    });
  });

  document.querySelectorAll('.close-student-portal-btn').forEach(btn => {
    btn.addEventListener('click', closeStudentModal);
  });

  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeStudentModal();
    });
  }
}

function switchView(viewName) {
  const authView = document.getElementById('student-auth-view');
  const compView = document.getElementById('student-complete-profile-view');
  const dashView = document.getElementById('student-dashboard-view');
  const logoutBtn = document.getElementById('student-logout-btn');

  [authView, compView, dashView].forEach(v => v && v.classList.add('hidden'));

  if (viewName === 'auth') {
    if (authView) authView.classList.remove('hidden');
    if (logoutBtn) logoutBtn.classList.add('hidden');
    updateTopPortalButtons(false);
  } else if (viewName === 'complete') {
    if (compView) compView.classList.remove('hidden');
    if (logoutBtn) logoutBtn.classList.remove('hidden');
    updateTopPortalButtons(true);
  } else if (viewName === 'dashboard') {
    if (dashView) dashView.classList.remove('hidden');
    if (logoutBtn) logoutBtn.classList.remove('hidden');
    updateTopPortalButtons(true);
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  initStudentPortalModal();
  initAuthTabsAndToggles();
  initGoogleAuthButton();
  initRegisterForm();
  initLoginForm();
  initCompleteProfileForm();
  initDashboardControls();
  initVideoPlayerModal();

  await bootstrapSession();
});

function initAuthTabsAndToggles() {
  const tabReg = document.getElementById('auth-tab-register');
  const tabLogin = document.getElementById('auth-tab-login');
  const formReg = document.getElementById('student-register-form');
  const formLogin = document.getElementById('student-login-form');

  if (tabReg && tabLogin && formReg && formLogin) {
    tabReg.addEventListener('click', () => {
      tabReg.className = 'py-2.5 rounded-xl bg-white text-slate-900 font-black text-xs sm:text-sm shadow-sm transition';
      tabLogin.className = 'py-2.5 rounded-xl text-slate-600 hover:text-slate-900 font-bold text-xs sm:text-sm transition';
      formReg.classList.remove('hidden');
      formLogin.classList.add('hidden');
    });

    tabLogin.addEventListener('click', () => {
      tabLogin.className = 'py-2.5 rounded-xl bg-white text-slate-900 font-black text-xs sm:text-sm shadow-sm transition';
      tabReg.className = 'py-2.5 rounded-xl text-slate-600 hover:text-slate-900 font-bold text-xs sm:text-sm transition';
      formLogin.classList.remove('hidden');
      formReg.classList.add('hidden');
    });
  }

  document.querySelectorAll('.toggle-pwd-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.getAttribute('data-target'));
      if (!target) return;
      const isPass = target.type === 'password';
      target.type = isPass ? 'text' : 'password';
      btn.textContent = isPass ? 'إخفاء' : 'إظهار';
    });
  });
}

async function bootstrapSession() {
  // 1. Check OAuth callback params in URL hash
  if (window.location.hash && window.location.hash.length > 1) {
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');
    const errDesc = hashParams.get('error_description');

    if (errDesc) {
      showToast(`❌ تعذر تسجيل الدخول عبر Google: ${errDesc}`, true);
      history.replaceState(null, '', window.location.pathname + window.location.search);
      openStudentModal();
    } else if (accessToken) {
      saveSession({ access_token: accessToken, refresh_token: refreshToken || '' });
      history.replaceState(null, '', window.location.pathname + window.location.search);
      openStudentModal();
    } else if (window.location.hash === '#student-portal') {
      history.replaceState(null, '', window.location.pathname + window.location.search);
      openStudentModal();
    }
  }

  const stored = loadStoredSession();
  if (!stored || !stored.access_token) {
    switchView('auth');
    return;
  }

  currentSession = stored;
  const user = await fetchAuthenticatedUser();
  if (!user) {
    clearSession();
    switchView('auth');
    return;
  }

  currentSession.user = user;
  saveSession(currentSession);
  await loadProfileAndRoute();
}

async function fetchAuthenticatedUser() {
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: getStudentHeaders()
    });
    if (res.ok) {
      return await res.json();
    }
    // Attempt refresh token if expired
    if (res.status === 401 && currentSession?.refresh_token) {
      const refRes = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ refresh_token: currentSession.refresh_token })
      });
      if (refRes.ok) {
        const refData = await refRes.json();
        saveSession({
          access_token: refData.access_token,
          refresh_token: refData.refresh_token || currentSession.refresh_token,
          user: refData.user
        });
        return refData.user || { id: refData.user?.id };
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchOrCreateStudentProfile() {
  const userId = currentSession?.user?.id;
  if (!userId) return null;

  const res = await fetch(`${SUPABASE_URL}/rest/v1/student_profiles?id=eq.${encodeURIComponent(userId)}&select=*`, {
    headers: getStudentHeaders({ Accept: 'application/json' })
  });

  if (res.ok) {
    const rows = await res.json();
    if (Array.isArray(rows) && rows.length > 0) {
      return rows[0];
    }
  }

  // Fallback insert if DB trigger hadn't created row yet
  const meta = currentSession.user?.user_metadata || {};
  const payload = {
    id: userId,
    email: currentSession.user?.email || '',
    student_full_name: meta.student_full_name || '',
    parent_phone: meta.parent_phone || '',
    track: meta.track || 'قسم المنهج العربي',
    grade_stage: meta.grade_stage || '',
    package_name: meta.package_name || 'باقة المواد الأساسية',
    payment_status: 'pending',
    auth_provider: currentSession.user?.app_metadata?.provider || 'email'
  };

  const insRes = await fetch(`${SUPABASE_URL}/rest/v1/student_profiles`, {
    method: 'POST',
    headers: getStudentHeaders({
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    }),
    body: JSON.stringify(payload)
  });

  if (insRes.ok) {
    const created = await insRes.json();
    return Array.isArray(created) ? created[0] : payload;
  }
  return null;
}

async function loadProfileAndRoute() {
  const profile = await fetchOrCreateStudentProfile();
  if (!profile) {
    showToast('⚠️ يرجى تشغيل كود SQL المحدّث لجدول الطلاب في Supabase أولاً.', true);
    switchView('auth');
    return;
  }

  currentProfile = profile;

  if (!isProfileComplete(profile)) {
    const prefillName = profile.student_full_name || currentSession.user?.user_metadata?.full_name || '';
    const nameEl = document.getElementById('comp-full-name');
    if (nameEl && prefillName) nameEl.value = prefillName;
    switchView('complete');
    return;
  }

  switchView('dashboard');
  await renderStudentDashboard();
}

function initGoogleAuthButton() {
  const btn = document.getElementById('google-signin-btn');
  const hintBox = document.getElementById('google-status-hint');
  if (!btn) return;

  btn.addEventListener('click', async () => {
    if (hintBox) hintBox.classList.add('hidden');
    btn.disabled = true;

    try {
      const settingsRes = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY }
      });
      if (settingsRes.ok) {
        const settings = await settingsRes.json();
        if (!settings?.external?.google) {
          if (hintBox) {
            hintBox.textContent = 'ℹ️ تسجيل الدخول بحساب Google يتطلب تفعيله من إدارة الأكاديمية في لوحة Supabase (Authentication → Providers → Google). يمكنك الآن إنشاء حسابك بالبريد الإلكتروني وكلمة المرور بالأسفل.';
            hintBox.classList.remove('hidden');
          }
          btn.disabled = false;
          return;
        }
      }

      const redirectTo = `${window.location.origin}${window.location.pathname}#student-portal`;
      window.location.href = `${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`;
    } catch {
      const redirectTo = `${window.location.origin}${window.location.pathname}#student-portal`;
      window.location.href = `${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`;
    }
  });
}

function initRegisterForm() {
  const form = document.getElementById('student-register-form');
  const errBox = document.getElementById('register-error-box');
  const submitBtn = document.getElementById('reg-submit-btn');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errBox.classList.add('hidden');

    const fullName = document.getElementById('reg-full-name').value.trim();
    const parentPhone = document.getElementById('reg-parent-phone').value.trim();
    const track = document.getElementById('reg-track').value;
    const grade = document.getElementById('reg-grade').value;
    const pkg = document.getElementById('reg-package').value;
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;

    if (!isValidTripleName(fullName)) {
      errBox.textContent = '⚠️ يرجى كتابة اسم الطالب ثلاثياً على الأقل (مثال: ياسين أحمد محمود).';
      errBox.classList.remove('hidden');
      return;
    }

    if (!isValidPhone(parentPhone)) {
      errBox.textContent = '⚠️ يرجى كتابة رقم ولي الأمر بشكل صحيح مع كود الدولة.';
      errBox.classList.remove('hidden');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'جاري إنشاء الحساب...';

    try {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email,
          password,
          data: {
            student_full_name: fullName,
            parent_phone: parentPhone,
            track,
            grade_stage: grade,
            package_name: pkg
          }
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.msg || data.error_description || 'تعذر إنشاء الحساب، تأكد من البيانات أو جرب بريدًا آخر.');
      }

      if (data.access_token) {
        saveSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token || '',
          user: data.user
        });
        showToast('✅ تم إنشاء حساب الطالب بنجاح!');
        await loadProfileAndRoute();
      } else {
        // Email confirmation enabled on Supabase project
        showToast('✅ تم تسجيل حسابك! يرجى فتح بريدك الإلكتروني وتأكيد الرسالة ثم تسجيل الدخول.');
        document.getElementById('auth-tab-login')?.click();
        const loginEmailEl = document.getElementById('login-email');
        if (loginEmailEl) loginEmailEl.value = email;
      }
    } catch (err) {
      errBox.textContent = `❌ ${err.message}`;
      errBox.classList.remove('hidden');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'إنشاء حساب الطالب الآن ←';
    }
  });
}

function initLoginForm() {
  const form = document.getElementById('student-login-form');
  const errBox = document.getElementById('login-error-box');
  const submitBtn = document.getElementById('login-submit-btn');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errBox.classList.add('hidden');

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    submitBtn.disabled = true;
    submitBtn.textContent = 'جاري الدخول...';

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
        throw new Error(data.error_description || data.msg || 'البريد الإلكتروني أو كلمة المرور غير صحيحة');
      }

      saveSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token || '',
        user: data.user
      });

      await loadProfileAndRoute();
    } catch (err) {
      errBox.textContent = `❌ ${err.message}`;
      errBox.classList.remove('hidden');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'تسجيل الدخول لحساب الطالب ←';
    }
  });
}

function initCompleteProfileForm() {
  const form = document.getElementById('complete-profile-form');
  const errBox = document.getElementById('comp-error-box');
  const submitBtn = document.getElementById('comp-submit-btn');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errBox.classList.add('hidden');

    const fullName = document.getElementById('comp-full-name').value.trim();
    const parentPhone = document.getElementById('comp-parent-phone').value.trim();
    const track = document.getElementById('comp-track').value;
    const grade = document.getElementById('comp-grade').value;
    const pkg = document.getElementById('comp-package').value;

    if (!isValidTripleName(fullName)) {
      errBox.textContent = '⚠️ يرجى كتابة اسم الطالب ثلاثياً على الأقل.';
      errBox.classList.remove('hidden');
      return;
    }

    if (!isValidPhone(parentPhone)) {
      errBox.textContent = '⚠️ يرجى كتابة رقم ولي الأمر بشكل صحيح.';
      errBox.classList.remove('hidden');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'جاري الحفظ...';

    try {
      const userId = currentSession?.user?.id;
      const res = await fetch(`${SUPABASE_URL}/rest/v1/student_profiles?id=eq.${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        headers: getStudentHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify({
          student_full_name: fullName,
          parent_phone: parentPhone,
          track,
          grade_stage: grade,
          package_name: pkg
        })
      });

      if (!res.ok) throw new Error('تعذر حفظ البيانات، حاول مرة أخرى');
      const updated = await res.json();
      currentProfile = Array.isArray(updated) && updated[0] ? updated[0] : {
        ...currentProfile,
        student_full_name: fullName,
        parent_phone: parentPhone,
        track,
        grade_stage: grade,
        package_name: pkg
      };

      showToast('✅ تم حفظ بيانات الطالب بنجاح!');
      switchView('dashboard');
      await renderStudentDashboard();
    } catch (err) {
      errBox.textContent = `❌ ${err.message}`;
      errBox.classList.remove('hidden');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'حفظ بيانات الطالب والمتابعة ←';
    }
  });
}

function initDashboardControls() {
  const logoutBtn = document.getElementById('student-logout-btn');
  const compLogoutBtn = document.getElementById('comp-logout-btn');
  const refreshBtn = document.getElementById('refresh-payment-status-btn');
  const filterBtns = document.querySelectorAll('.video-filter-btn');

  const handleLogout = () => {
    clearSession();
    switchView('auth');
    showToast('تم تسجيل الخروج بنجاح');
  };

  if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);
  if (compLogoutBtn) compLogoutBtn.addEventListener('click', handleLogout);

  if (refreshBtn) {
    refreshBtn.addEventListener('click', async () => {
      refreshBtn.disabled = true;
      refreshBtn.textContent = 'جاري التحديث...';
      await loadProfileAndRoute();
      refreshBtn.disabled = false;
      refreshBtn.textContent = '🔄 تحديث حالة الدفع';
    });
  }

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => {
        b.className = 'video-filter-btn px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs transition';
      });
      btn.className = 'video-filter-btn px-3 py-1.5 rounded-xl bg-slate-900 text-white font-black text-xs transition';
      activeVideoFilter = btn.getAttribute('data-track') || 'all';
      renderPaidVideosGrid();
    });
  });
}

async function renderStudentDashboard() {
  if (!currentProfile) return;

  document.getElementById('dash-student-name').textContent = currentProfile.student_full_name;
  document.getElementById('dash-parent-phone').textContent = currentProfile.parent_phone;
  document.getElementById('dash-track').textContent = `${currentProfile.track}${currentProfile.grade_stage ? ' - ' + currentProfile.grade_stage : ''}`;
  document.getElementById('dash-package').textContent = currentProfile.package_name;
  document.getElementById('dash-email').textContent = currentProfile.email || '';

  const badge = document.getElementById('dash-payment-badge');
  const lockedPanel = document.getElementById('payment-locked-panel');
  const paidPanel = document.getElementById('paid-classroom-panel');

  const isPaid = currentProfile.payment_status === 'paid';

  if (!isPaid) {
    badge.textContent = '🔒 بانتظار تأكيد الدفع';
    badge.className = 'px-3 py-1 rounded-full text-xs font-black bg-amber-50 text-amber-800 border border-amber-200';
    lockedPanel.classList.remove('hidden');
    paidPanel.classList.add('hidden');

    const waBtn = document.getElementById('locked-whatsapp-pay-btn');
    if (waBtn) {
      const msg = `مرحباً إدارة أكاديمية في المدرسة 🇪🇬\nأرغب في تأكيد الدفع وتفعيل الكورسات للطالب:\n• اسم الطالب ثلاثي: ${currentProfile.student_full_name}\n• رقم ولي الأمر: ${currentProfile.parent_phone}\n• البريد: ${currentProfile.email || '-'}\n• القسم: ${currentProfile.track}\n• الباقة: ${currentProfile.package_name}`;
      waBtn.href = `https://wa.me/201000000000?text=${encodeURIComponent(msg)}`;
    }
    return;
  }

  // Verified Paid Student ONLY
  badge.textContent = '✅ اشتراك مدفوع ومفعّل';
  badge.className = 'px-3 py-1 rounded-full text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-200';
  lockedPanel.classList.add('hidden');
  paidPanel.classList.remove('hidden');

  await Promise.all([loadPaidVideos(), loadPaidLiveSessions()]);
}

async function loadPaidVideos() {
  const grid = document.getElementById('course-videos-grid');
  if (!grid) return;

  grid.innerHTML = '<div class="col-span-full py-10 text-center text-slate-400 font-bold text-sm">جاري تحميل مكتبة الفيديوهات...</div>';

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/course_videos?is_active=eq.true&order=sort_order.asc,id.asc`, {
      headers: getStudentHeaders({ Accept: 'application/json' })
    });
    if (!res.ok) throw new Error('تعذر تحميل الفيديوهات');
    videosCache = await res.json();
    renderPaidVideosGrid();
  } catch (err) {
    grid.innerHTML = `<div class="col-span-full py-10 text-center text-rose-600 font-bold text-sm">${escapeHtml(err.message)}</div>`;
  }
}

function renderPaidVideosGrid() {
  const grid = document.getElementById('course-videos-grid');
  if (!grid) return;

  const list = activeVideoFilter === 'all'
    ? videosCache
    : videosCache.filter(v => v.track_key === activeVideoFilter);

  if (!list.length) {
    grid.innerHTML = '<div class="col-span-full bg-white rounded-3xl border border-slate-200 p-10 text-center text-slate-500 font-bold text-sm">لا توجد فيديوهات منشورة في هذا القسم حالياً</div>';
    return;
  }

  grid.innerHTML = list.map(v => `
    <article class="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4">
      <div>
        <div class="flex items-center justify-between gap-2 mb-3">
          <span class="px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-extrabold">
            ${escapeHtml(TRACK_LABELS[v.track_key] || v.subject)}
          </span>
          <span class="text-[11px] font-bold text-slate-500">⏱️ ${escapeHtml(v.duration)}</span>
        </div>
        <h4 class="font-black text-slate-900 text-base mb-1.5">${escapeHtml(v.title)}</h4>
        <p class="text-xs font-bold text-rose-600 mb-2">${escapeHtml(v.subject)} • ${escapeHtml(v.teacher)}</p>
        <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(v.description)}</p>
      </div>

      <button class="watch-video-btn w-full py-3 rounded-xl bg-slate-900 hover:bg-rose-600 text-white font-black text-xs transition flex items-center justify-center gap-2" data-id="${v.id}">
        <span>▶ مشاهدة الفيديو الآن</span>
      </button>
    </article>
  `).join('');

  grid.querySelectorAll('.watch-video-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-id'));
      const item = videosCache.find(x => x.id === id);
      if (item) openVideoPlayerModal(item);
    });
  });
}

async function loadPaidLiveSessions() {
  const container = document.getElementById('paid-live-sessions-list');
  if (!container) return;

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/live_sessions?is_active=eq.true&order=sort_order.asc,id.asc`, {
      headers: getStudentHeaders({ Accept: 'application/json' })
    });
    if (!res.ok) throw new Error('تعذر تحميل السيشنات');
    const rows = await res.json();
    const visible = rows.filter(r => r.track_key !== 'international_track');

    if (!visible.length) {
      container.innerHTML = '<div class="bg-white rounded-2xl border border-slate-200 p-6 text-center text-slate-500 font-bold text-xs">لا توجد سيشنات مجدولة حالياً</div>';
      return;
    }

    container.innerHTML = visible.map(item => {
      const isLive = item.status === 'live';
      const safeHref = isSafeHttpUrl(item.meeting_link) ? item.meeting_link : '#';
      return `
        <div class="p-4 sm:p-5 rounded-2xl bg-white border ${isLive ? 'border-rose-300 ring-2 ring-rose-500/15' : 'border-slate-200'} flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div>
            <div class="flex flex-wrap items-center gap-2 mb-1">
              <span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">${escapeHtml(TRACK_LABELS[item.track_key] || item.track_key)}</span>
              <span class="font-black text-slate-900 text-sm sm:text-base">${escapeHtml(item.subject)}</span>
              ${isLive ? '<span class="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200 text-[11px] font-black">🔴 جارية الآن</span>' : ''}
            </div>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 font-semibold">
              <span>👨‍🏫 ${escapeHtml(item.teacher)}</span>
              <span>• ⏰ ${escapeHtml(item.session_time)}</span>
              <span>• 📍 ${escapeHtml(item.room)}</span>
              <span>• 🔑 كود الدخول: <strong class="font-mono text-rose-600">${escapeHtml(item.passcode)}</strong></span>
            </div>
          </div>
          <a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" class="px-5 py-2.5 rounded-xl ${isLive ? 'bg-rose-500 hover:bg-rose-600' : 'bg-slate-900 hover:bg-slate-800'} text-white font-black text-xs text-center whitespace-nowrap transition">
            دخول الحصة المباشرة ←
          </a>
        </div>
      `;
    }).join('');
  } catch (err) {
    container.innerHTML = `<div class="p-6 text-center text-rose-600 font-bold text-xs">${escapeHtml(err.message)}</div>`;
  }
}

function initVideoPlayerModal() {
  const modal = document.getElementById('video-player-modal');
  const closeBtn = document.getElementById('close-video-player-btn');
  const container = document.getElementById('player-embed-container');

  const close = () => {
    if (container) container.innerHTML = '';
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  };

  if (closeBtn) closeBtn.addEventListener('click', close);
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) close();
    });
  }
}

function getYouTubeId(url) {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) {
      return u.pathname.replace('/', '').split('/')[0];
    }
    if (u.hostname.includes('youtube.com')) {
      if (u.searchParams.get('v')) return u.searchParams.get('v');
      const parts = u.pathname.split('/');
      const embedIdx = parts.indexOf('embed');
      if (embedIdx !== -1 && parts[embedIdx + 1]) return parts[embedIdx + 1];
    }
  } catch {
    return null;
  }
  return null;
}

function openVideoPlayerModal(videoItem) {
  const modal = document.getElementById('video-player-modal');
  const container = document.getElementById('player-embed-container');
  document.getElementById('player-video-title').textContent = videoItem.title;
  document.getElementById('player-video-meta').textContent = `${videoItem.subject} • ${videoItem.teacher} (${videoItem.duration})`;

  const url = String(videoItem.video_url || '').trim();
  const ytId = getYouTubeId(url);

  if (ytId) {
    container.innerHTML = `<iframe class="w-full h-full" src="https://www.youtube.com/embed/${encodeURIComponent(ytId)}?rel=0" title="Course Video" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
  } else if (isSafeHttpUrl(url) && /\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
    container.innerHTML = `<video class="w-full h-full" controls playsinline src="${escapeHtml(url)}"></video>`;
  } else if (isSafeHttpUrl(url)) {
    container.innerHTML = `
      <div class="text-center p-8 text-white space-y-4">
        <p class="text-sm font-bold text-slate-300">هذا الفيديو مستضاف على منصة خارجية</p>
        <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="inline-block px-6 py-3 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-black text-sm">
          فتح الفيديو للمشاهدة الآن ←
        </a>
      </div>
    `;
  } else {
    container.innerHTML = '<p class="text-white text-sm font-bold">رابط الفيديو غير صالح</p>';
  }

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

})();

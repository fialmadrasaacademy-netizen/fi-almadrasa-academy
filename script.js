/**
 * Fi Almadrasa Academy (أكاديمية في المدرسة - أبناؤنا في الخارج)
 * Modern EdTech Experience (منهج عربي • منهج لغات)
 * Connected to Supabase (enrollments + live_sessions)
 */

const SUPABASE_CONFIG = {
  url: 'https://xggolwfcgggopkrqzprr.supabase.co',
  publishableKey: 'sb_publishable_gP5k5XTvb5p_G4evxdlk7Q_fmkdsrsN'
};

const STUDENT_SESSION_KEY = 'fi_student_session';

function escapeHtmlSafe(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function getPaidStudentToken() {
  try {
    const raw = localStorage.getItem(STUDENT_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const token = parsed?.access_token;
    const userId = parsed?.user?.id;
    if (!token || !userId) return null;

    const res = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/student_profiles?id=eq.${encodeURIComponent(userId)}&select=payment_status`, {
      headers: {
        apikey: SUPABASE_CONFIG.publishableKey,
        Authorization: `Bearer ${token}`,
        Accept: 'application/json'
      }
    });
    if (!res.ok) return null;
    const rows = await res.json();
    if (Array.isArray(rows) && rows[0]?.payment_status === 'paid') {
      return token;
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchSessionsFromSupabase(trackKey, token) {
  if (!token) return null;
  try {
    const endpoint = `${SUPABASE_CONFIG.url}/rest/v1/live_sessions?track_key=eq.${encodeURIComponent(trackKey)}&is_active=eq.true&order=sort_order.asc,id.asc`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: SUPABASE_CONFIG.publishableKey,
        Authorization: `Bearer ${token}`,
        Accept: 'application/json'
      }
    });

    if (!response.ok) return null;
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length === 0) return [];

    return rows.map(row => ({
      subject: row.subject,
      teacher: row.teacher,
      time: row.session_time,
      status: row.status,
      room: row.room,
      link: row.meeting_link,
      passcode: row.passcode
    }));
  } catch (err) {
    console.warn('Supabase live_sessions error:', err);
    return null;
  }
}

async function saveEnrollmentToSupabase(payload) {
  try {
    const response = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/enrollments`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_CONFIG.publishableKey,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify(payload)
    });

    return response.ok;
  } catch (err) {
    console.warn('Supabase enrollment save error:', err);
    return false;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initScrollReveal();
  initMobileMenu();
  initLearningJourney();
  initLiveSessionsPortal();
  initYoungInvestorGame();
  initPackagesToggle();
  initFAQ();
  initEnrollmentModal();
});

// 0. Subtle Scroll Reveal Motion
function initScrollReveal() {
  const targets = document.querySelectorAll('.reveal-up');
  if (!targets.length) return;

  if (!('IntersectionObserver' in window)) {
    targets.forEach(el => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  targets.forEach(el => observer.observe(el));
}

// 1. Mobile Menu
function initMobileMenu() {
  const menuBtn = document.getElementById('mobile-menu-btn');
  const closeBtn = document.getElementById('close-mobile-menu');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const navLinks = document.querySelectorAll('.mobile-nav-link');

  if (!menuBtn || !mobileDrawer) return;

  menuBtn.addEventListener('click', () => {
    mobileDrawer.classList.remove('hidden');
    setTimeout(() => {
      mobileDrawer.classList.remove('opacity-0');
      mobileDrawer.querySelector('.drawer-content').classList.remove('translate-x-full');
    }, 10);
  });

  const closeMenu = () => {
    mobileDrawer.querySelector('.drawer-content').classList.add('translate-x-full');
    mobileDrawer.classList.add('opacity-0');
    setTimeout(() => {
      mobileDrawer.classList.add('hidden');
    }, 300);
  };

  if (closeBtn) closeBtn.addEventListener('click', closeMenu);
  mobileDrawer.addEventListener('click', (e) => {
    if (e.target === mobileDrawer) closeMenu();
  });
  navLinks.forEach(link => link.addEventListener('click', closeMenu));
}

// 2. PAID-ONLY LIVE SESSIONS PORTAL (No links stored or rendered for unpaid visitors)
async function initLiveSessionsPortal() {
  const lockedBox = document.getElementById('courses-locked-box');
  const unlockedBox = document.getElementById('sessions-unlocked-box');
  const trackBtns = document.querySelectorAll('.session-track-btn');
  const sessionListContainer = document.getElementById('sessions-list-container');
  const sessionModal = document.getElementById('session-access-modal');
  const closeSessionModal = document.getElementById('close-session-modal');

  if (!sessionListContainer || !lockedBox || !unlockedBox) return;

  const paidToken = await getPaidStudentToken();
  if (!paidToken) {
    lockedBox.classList.remove('hidden');
    unlockedBox.classList.add('hidden');
    sessionListContainer.innerHTML = '';
    return;
  }

  lockedBox.classList.add('hidden');
  unlockedBox.classList.remove('hidden');

  function renderSessionRows(list) {
    if (!list || list.length === 0) {
      sessionListContainer.innerHTML = '<div class="p-6 rounded-2xl bg-white text-center text-slate-500 font-bold text-sm">لا توجد سيشنات مجدولة في هذا القسم حالياً</div>';
      return;
    }

    sessionListContainer.innerHTML = list.map((item) => {
      const isLive = item.status === 'live';
      return `
        <div class="session-row p-4 sm:p-5 rounded-2xl bg-white border ${isLive ? 'border-rose-300 shadow-md ring-2 ring-rose-500/15' : 'border-slate-200'} flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="flex items-start sm:items-center gap-3.5">
            <div class="w-12 h-12 rounded-2xl flex-shrink-0 ${isLive ? 'bg-rose-500 text-white' : 'bg-slate-100 text-slate-700'} flex items-center justify-center font-black text-xl shadow-sm">
              ${isLive ? '🔴' : '⏳'}
            </div>
            <div>
              <div class="flex items-center gap-2 mb-1">
                <span class="font-black text-slate-900 text-base">${escapeHtmlSafe(item.subject)}</span>
                ${isLive ? `
                  <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-50 text-rose-600 border border-rose-200 animate-pulse">
                    <span class="w-1.5 h-1.5 rounded-full bg-rose-600"></span> جارية الآن
                  </span>
                ` : `
                  <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                    مجدولة اليوم
                  </span>
                `}
              </div>
              <div class="flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-slate-500 font-semibold">
                <span>👨‍🏫 ${escapeHtmlSafe(item.teacher)}</span>
                <span>•</span>
                <span class="text-slate-700 font-bold">⏰ ${escapeHtmlSafe(item.time)}</span>
                <span>•</span>
                <span>📍 ${escapeHtmlSafe(item.room)}</span>
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2.5">
            <button class="join-session-btn w-full md:w-auto px-5 py-2.5 rounded-xl ${isLive ? 'bg-rose-500 hover:bg-rose-600 text-white font-black shadow-lg shadow-rose-500/25' : 'bg-slate-900 hover:bg-slate-800 text-white font-bold'} text-xs sm:text-sm transition flex items-center justify-center gap-2"
              data-subject="${escapeHtmlSafe(item.subject)}"
              data-teacher="${escapeHtmlSafe(item.teacher)}"
              data-room="${escapeHtmlSafe(item.room)}"
              data-link="${escapeHtmlSafe(item.link)}"
              data-passcode="${escapeHtmlSafe(item.passcode)}"
              data-islive="${isLive}">
              <span>${isLive ? 'دخول الحصة المباشرة الآن' : 'رابط دخول الحصة'}</span>
              <svg class="w-4 h-4 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
            </button>
          </div>
        </div>
      `;
    }).join('');

    sessionListContainer.querySelectorAll('.join-session-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        openSessionModalWithData({
          subject: btn.getAttribute('data-subject'),
          teacher: btn.getAttribute('data-teacher'),
          room: btn.getAttribute('data-room'),
          link: btn.getAttribute('data-link'),
          passcode: btn.getAttribute('data-passcode'),
          isLive: btn.getAttribute('data-islive') === 'true'
        });
      });
    });
  }

  let activeTrackRequest = 0;

  async function renderSessions(trackKey) {
    const requestId = ++activeTrackRequest;
    sessionListContainer.innerHTML = '<div class="p-6 rounded-2xl bg-white text-center text-slate-400 font-bold text-sm">جاري تحميل السيشنات...</div>';
    const remoteList = await fetchSessionsFromSupabase(trackKey, paidToken);
    if (requestId === activeTrackRequest) {
      renderSessionRows(remoteList || []);
    }
  }

  function openSessionModalWithData(data) {
    if (!sessionModal) return;
    document.getElementById('modal-session-title').textContent = data.subject;
    document.getElementById('modal-session-teacher').textContent = `مع: ${data.teacher}`;
    document.getElementById('modal-session-room').textContent = data.room;
    document.getElementById('modal-session-passcode').textContent = data.passcode;
    const directLink = document.getElementById('modal-session-direct-link');
    directLink.href = data.link;

    sessionModal.classList.remove('hidden');
    sessionModal.classList.add('flex');
  }

  if (closeSessionModal) {
    closeSessionModal.addEventListener('click', () => {
      sessionModal.classList.add('hidden');
      sessionModal.classList.remove('flex');
    });
  }

  if (sessionModal) {
    sessionModal.addEventListener('click', (e) => {
      if (e.target === sessionModal) {
        sessionModal.classList.add('hidden');
        sessionModal.classList.remove('flex');
      }
    });
  }

  trackBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      trackBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderSessions(btn.getAttribute('data-track'));
    });
  });

  renderSessions('arabic_track');
}

// 3. INTERACTIVE STUDENT LEARNING JOURNEY (رحلة الطالب في الأكاديمية)
const journeySteps = [
  {
    key: 'step1',
    progress: 25,
    stars: '⭐',
    badge: 'الخطوة الأولى • اكتشف أسلوبنا',
    title: 'حصة تفاعلية مباشرة بدون ملل أو توتر',
    desc: 'فصول صغيرة العدد يشارك فيها الطالب صوتاً وصورة مع معلم متخصص يشرح بأسلوب قصصي ومشوق يناسب طلاب الخارج، مع تسجيل الحصة كاملة للمراجعة في أي وقت.',
    parentTip: 'لولي الأمر: راحة نفسية تامة للطفل من أول حصة بدون أي التزام.'
  },
  {
    key: 'step2',
    progress: 50,
    stars: '⭐⭐',
    badge: 'الخطوة الثانية • تفاعل وتحفيز',
    title: 'مسابقات ذكية، نقاط تشجيعية، وسبورة تفاعلية',
    desc: 'أثناء الشرح يحل الطالب أسئلة فورية وألعاب تعليمية تكسبه نقاطاً وأوسمة تميز، مما يحوّل المذاكرة إلى تحدٍّ ممتع ينتظره الطالب كل يوم بشغف.',
    parentTip: 'لولي الأمر: تحسن ملحوظ في حب الطالب للغة العربية والمواد الدراسية.'
  },
  {
    key: 'step3',
    progress: 75,
    stars: '⭐⭐⭐',
    badge: 'الخطوة الثالثة • متابعة ذكية',
    title: 'تقارير دورية واضحة لولي الأمر وتصحيح للواجبات',
    desc: 'لا داعي للقلق أو المتابعة المرهقة بعد العمل؛ نرسل لولي الأمر تقريراً واضحاً بمستوى الحضور، حل الواجبات، وتطور درجات الطالب في كل مادة.',
    parentTip: 'لولي الأمر: متابعة دقيقة ومطمئنة من هاتفك في أي دولة.'
  },
  {
    key: 'step4',
    progress: 100,
    stars: '🏆 ⭐⭐⭐⭐',
    badge: 'القمة • التفوق في امتحانات السفارة',
    title: 'جاهزية كاملة لامتحانات «أبناؤنا في الخارج»',
    desc: 'تدريب أسبوعي على نماذج امتحانات السفارات والاختبارات الإلكترونية، مع معسكرات مراجعة نهائية تضمن ثقة الطالب وتفوقه بأعلى الدرجات.',
    parentTip: 'لولي الأمر: تفوق دراسي مشرّف مع الحفاظ على الهوية والقرآن.'
  }
];

function initLearningJourney() {
  const stepBtns = document.querySelectorAll('.journey-step-btn');
  const progressBar = document.getElementById('journey-progress-bar');
  const progressText = document.getElementById('journey-progress-pct');
  const starsEl = document.getElementById('journey-stars');
  const badgeEl = document.getElementById('journey-detail-badge');
  const titleEl = document.getElementById('journey-detail-title');
  const descEl = document.getElementById('journey-detail-desc');
  const tipEl = document.getElementById('journey-parent-tip');

  if (!stepBtns.length || !titleEl) return;

  function selectStep(idx, celebrate = false) {
    const data = journeySteps[idx];
    if (!data) return;

    stepBtns.forEach((b, i) => {
      b.classList.toggle('active-step', i === idx);
    });

    if (progressBar) progressBar.style.width = `${data.progress}%`;
    if (progressText) progressText.textContent = `${data.progress}%`;
    if (starsEl) starsEl.textContent = data.stars;
    if (badgeEl) badgeEl.textContent = data.badge;
    titleEl.textContent = data.title;
    if (descEl) descEl.textContent = data.desc;
    if (tipEl) tipEl.textContent = data.parentTip;

    if (celebrate && data.progress === 100 && typeof confetti === 'function') {
      confetti({ particleCount: 55, spread: 70, origin: { y: 0.65 } });
    }
  }

  stepBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => selectStep(idx, true));
  });

  selectStep(0, false);
}

// 4. YOUNG INVESTOR GAME (Need vs Want)
const investorItems = [
  {
    name: 'وجبة طعام صحية ومياه شرب',
    icon: '🥗',
    type: 'need',
    explanation: 'احتياج أساسي (Need): لا يستطيع الإنسان العيش أو الدراسة بتركيز بدونه.'
  },
  {
    name: 'أحدث موديل هاتف ذكي بينما هاتفك القديم يعمل جيداً',
    icon: '📱',
    type: 'want',
    explanation: 'رغبة (Want): شيء جميل ولطيف، لكن يمكن الاستغناء عنه وتوفير أمواله.'
  },
  {
    name: 'كتب المدرسة والدروس والاشتراك التعليمي',
    icon: '📚',
    type: 'need',
    explanation: 'احتياج استثماري (Need): العلم هو أفضل استثمار في مستقبلك ومهاراتك.'
  },
  {
    name: 'لعبة فيديو إضافية غالية الثمن',
    icon: '🎮',
    type: 'want',
    explanation: 'رغبة (Want): يمكنك مكافأة نفسك بها بعد التوفير وتحقيق هدف ادخاري محدد.'
  },
  {
    name: 'ملابس الشتاء الدافئة للمدرسة',
    icon: '🧥',
    type: 'need',
    explanation: 'احتياج ضروري (Need): لحمايتك من البرد والمرض.'
  },
  {
    name: 'شراء حلوى وسكريات كل يوم من السوبرماركت',
    icon: '🍭',
    type: 'want',
    explanation: 'رغبة غير صحية (Want): توفير هذه المبالغ يجعلك تمتلك حصالة استثمارية ممتازة!'
  }
];

function initYoungInvestorGame() {
  let idx = 0;
  let score = 0;

  const itemIcon = document.getElementById('investor-item-icon');
  const itemName = document.getElementById('investor-item-name');
  const needBtn = document.getElementById('btn-choose-need');
  const wantBtn = document.getElementById('btn-choose-want');
  const feedback = document.getElementById('investor-feedback');
  const scoreBadge = document.getElementById('investor-score-badge');
  const nextBtn = document.getElementById('investor-next-btn');

  if (!itemIcon || !itemName) return;

  function loadItem() {
    const item = investorItems[idx];
    itemIcon.textContent = item.icon;
    itemName.textContent = item.name;
    feedback.classList.add('hidden');
    nextBtn.classList.add('hidden');
    needBtn.disabled = false;
    wantBtn.disabled = false;
  }

  function handleChoice(chosenType) {
    const item = investorItems[idx];
    needBtn.disabled = true;
    wantBtn.disabled = true;

    if (chosenType === item.type) {
      score += 20;
      if (scoreBadge) scoreBadge.textContent = `نقاطك: ${score} 💰`;
      feedback.className = 'p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-bold flex items-center gap-2';
      feedback.innerHTML = `
        <span class="text-xl">🌟</span>
        <div>
          <p class="font-black text-emerald-700">إجابة مستثمر عبقري! ${chosenType === 'need' ? 'احتياج (Need)' : 'رغبة (Want)'}</p>
          <p class="text-slate-600 font-medium text-xs mt-0.5">${item.explanation}</p>
        </div>
      `;
      if (typeof confetti === 'function') {
        confetti({ particleCount: 40, spread: 60, origin: { y: 0.7 } });
      }
    } else {
      feedback.className = 'p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm font-bold flex items-center gap-2';
      feedback.innerHTML = `
        <span class="text-xl">💡</span>
        <div>
          <p class="font-black text-amber-800">فكر معي مرة أخرى! هذا يصنف كـ (${item.type === 'need' ? 'احتياج ضروري Need' : 'رغبة وترفيه Want'})</p>
          <p class="text-slate-600 font-medium text-xs mt-0.5">${item.explanation}</p>
        </div>
      `;
    }

    feedback.classList.remove('hidden');
    nextBtn.classList.remove('hidden');
  }

  needBtn.addEventListener('click', () => handleChoice('need'));
  wantBtn.addEventListener('click', () => handleChoice('want'));

  nextBtn.addEventListener('click', () => {
    idx = (idx + 1) % investorItems.length;
    loadItem();
  });

  loadItem();
}

// 5. PACKAGES & PRICING
const packagesPricing = {
  monthly: {
    basic: '١٨٠',
    quran: '٢٤٠',
    vip: '٣٩٠',
    label: '/ شهرياً'
  },
  term: {
    basic: '٤٥٠',
    quran: '٥٩٠',
    vip: '٩٥٠',
    label: '/ للفصل الدراسي (وفر ١٥%)'
  },
  annual: {
    basic: '٧٩٠',
    quran: '٩٩٠',
    vip: '١٥٩٠',
    label: '/ للعام الدراسي كاملاً (وفر ٢٥%)'
  }
};

function initPackagesToggle() {
  const cycleBtns = document.querySelectorAll('.pricing-cycle-btn');
  const priceBasic = document.getElementById('price-basic');
  const priceQuran = document.getElementById('price-quran');
  const priceVip = document.getElementById('price-vip');
  const periodLabels = document.querySelectorAll('.price-period');

  if (!priceBasic || !priceQuran || !priceVip) return;

  cycleBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      cycleBtns.forEach(b => {
        b.classList.remove('bg-slate-900', 'text-white', 'shadow-md');
        b.classList.add('text-slate-600');
      });
      btn.classList.add('bg-slate-900', 'text-white', 'shadow-md');
      btn.classList.remove('text-slate-600');

      const cycle = btn.getAttribute('data-cycle');
      const data = packagesPricing[cycle];
      if (data) {
        priceBasic.textContent = data.basic;
        priceQuran.textContent = data.quran;
        priceVip.textContent = data.vip;
        periodLabels.forEach(p => p.textContent = data.label);
      }
    });
  });
}

// 6. FAQ
function initFAQ() {
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach(item => {
    const header = item.querySelector('.faq-header');
    header.addEventListener('click', () => {
      const isOpen = item.classList.contains('open');
      faqItems.forEach(i => i.classList.remove('open'));
      if (!isOpen) {
        item.classList.add('open');
      }
    });
  });
}

// 7. ENROLLMENT MODAL (Connected to Supabase + WhatsApp)
function initEnrollmentModal() {
  const modal = document.getElementById('enrollment-modal');
  const openBtns = document.querySelectorAll('.open-enroll-btn');
  const closeBtns = document.querySelectorAll('.close-modal-btn');
  const form = document.getElementById('enrollment-form');
  const successState = document.getElementById('modal-success');
  const submitBtn = document.getElementById('enroll-submit-btn');
  const dbStatusEl = document.getElementById('modal-db-status');

  if (!modal) return;

  const openModal = (pkg = '', track = '') => {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (pkg) {
      const pkgSelect = document.getElementById('student-package-select');
      if (pkgSelect) pkgSelect.value = pkg;
    }
    if (track) {
      const trackSelect = document.getElementById('student-track-select');
      if (trackSelect) trackSelect.value = track;
    }
  };

  const closeModal = () => {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    if (form) form.reset();
    if (successState) successState.classList.add('hidden');
    if (form) form.classList.remove('hidden');
  };

  openBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const pkg = btn.getAttribute('data-package') || '';
      const track = btn.getAttribute('data-track') || '';
      openModal(pkg, track);
    });
  });

  closeBtns.forEach(btn => btn.addEventListener('click', closeModal));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const parentName = document.getElementById('parent-name').value.trim();
      const studentName = document.getElementById('student-name').value.trim();
      const country = document.getElementById('student-country').value.trim();
      const track = document.getElementById('student-track-select').value;
      const stage = document.getElementById('student-stage-select').value;
      const pkg = document.getElementById('student-package-select').value;
      const phone = document.getElementById('parent-phone').value.trim();

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'جاري حفظ التسجيل... ⏳';
      }

      const savedToDb = await saveEnrollmentToSupabase({
        parent_name: parentName,
        student_name: studentName,
        country: country,
        track: track,
        grade_stage: stage,
        package_name: pkg,
        phone: phone
      });

      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'تأكيد طلب الحصة المجانية والتسجيل ←';
      }

      if (dbStatusEl) {
        if (savedToDb) {
          dbStatusEl.textContent = 'تم حفظ بياناتكم في قاعدة بيانات الأكاديمية ✅';
          dbStatusEl.className = 'text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl py-2 px-3 font-bold mb-3';
        } else {
          dbStatusEl.textContent = 'يمكنكم المتابعة مباشرة عبر الواتساب لإتمام الحجز 📱';
          dbStatusEl.className = 'text-xs text-teal-700 bg-teal-50 border border-teal-200 rounded-xl py-2 px-3 font-bold mb-3';
        }
      }

      const message = `مرحباً أكاديمية في المدرسة 🇪🇬\nأرغب في تسجيل ابني لطلاب أبناؤنا في الخارج:\n• اسم ولي الأمر: ${parentName}\n• اسم الطالب: ${studentName}\n• الدولة: ${country}\n• القسم: ${track}\n• الصف: ${stage}\n• الباقة المختارة: ${pkg}\n• رقم الواتساب: ${phone}`;
      const waUrl = `https://wa.me/201000000000?text=${encodeURIComponent(message)}`;

      form.classList.add('hidden');
      if (successState) {
        successState.classList.remove('hidden');
        const waLink = document.getElementById('modal-wa-link');
        if (waLink) waLink.href = waUrl;
      }

      if (typeof confetti === 'function') {
        confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
      }
    });
  }
}

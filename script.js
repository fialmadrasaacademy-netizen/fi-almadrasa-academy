/**
 * Fi Almadrasa Academy (أكاديمية في المدرسة - أبناؤنا في الخارج)
 * Educational Support & Tutoring Academy (عربي - لغات - إنترناشونال)
 * Connected to Supabase (enrollments + live_sessions)
 */

const SUPABASE_CONFIG = {
  url: 'https://xggolwfcgggopkrqzprr.supabase.co',
  publishableKey: 'sb_publishable_gP5k5XTvb5p_G4evxdlk7Q_fmkdsrsN'
};

/**
 * Query active live sessions for a given track from Supabase REST API.
 * Falls back gracefully to local defaults if the table isn't created yet.
 */
async function fetchSessionsFromSupabase(trackKey) {
  try {
    const endpoint = `${SUPABASE_CONFIG.url}/rest/v1/live_sessions?track_key=eq.${encodeURIComponent(trackKey)}&is_active=eq.true&order=sort_order.asc,id.asc`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: SUPABASE_CONFIG.publishableKey,
        Accept: 'application/json'
      }
    });

    if (!response.ok) return null;
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length === 0) return null;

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
    console.warn('Supabase live_sessions fallback active:', err);
    return null;
  }
}

/**
 * Save a parent/student trial enrollment record to Supabase REST API.
 */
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
  initMobileMenu();
  initSuccessLadder();
  initLiveSessionsPortal();
  initAcademicTracks();
  initYoungInvestorGame();
  initPackagesToggle();
  initFAQ();
  initEnrollmentModal();
  initCountdownTimer();
});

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

// 2. LIVE SESSIONS PORTAL (عربي - لغات - إنترناشونال - المستثمر الصغير)
const liveSessionsData = {
  arabic_track: [
    {
      subject: 'لغة عربية (قواعد نحو وتعبير) - قسم عربي',
      teacher: 'أ. أحمد الشافعي',
      time: '04:30 م (بتوقيت مكة / 03:30 م مصر)',
      status: 'live',
      room: 'قاعة الأمل - عربي',
      link: 'https://zoom.us/j/1234567890?pwd=demo',
      passcode: '2026'
    },
    {
      subject: 'رياضيات باللغة العربية (المنهج المصري)',
      teacher: 'أ. محمود صلاح',
      time: '05:45 م (بتوقيت مكة)',
      status: 'upcoming',
      room: 'قاعة الرياضيات 1',
      link: 'https://zoom.us/j/9876543210?pwd=demo',
      passcode: '2026'
    },
    {
      subject: 'دراسات اجتماعية (تاريخ وجغرافيا مصر)',
      teacher: 'أ. خالد جلال',
      time: '07:00 م (بتوقيت مكة)',
      status: 'upcoming',
      room: 'قاعة مصر الحضارة',
      link: 'https://teams.microsoft.com/l/meetup-join/demo',
      passcode: '2026'
    }
  ],
  languages_track: [
    {
      subject: 'Math (المنهج المصري لغات - Primary & Prep)',
      teacher: 'Mr. Mohamed Sherif',
      time: '04:30 م (بتوقيت مكة)',
      status: 'live',
      room: 'Math Lab Hall (Zoom)',
      link: 'https://zoom.us/j/333444555?pwd=demo',
      passcode: 'LANG2026'
    },
    {
      subject: 'Science (تجارب وشرح مصور لغات)',
      teacher: 'Dr. Marwa Hosny',
      time: '06:00 م (بتوقيت مكة)',
      status: 'upcoming',
      room: 'Science Lab (Zoom)',
      link: 'https://zoom.us/j/555666777?pwd=demo',
      passcode: 'LANG2026'
    },
    {
      subject: 'Connect Plus & Advanced English',
      teacher: 'Ms. Sarah Adel',
      time: '07:30 م (بتوقيت مكة)',
      status: 'upcoming',
      room: 'English Studio',
      link: 'https://meet.google.com/demo-eng',
      passcode: 'LANG2026'
    }
  ],
  international_track: [
    {
      subject: 'مواد الهوية لطلاب International (عربي + دراسات + دين)',
      teacher: 'أ. حسام الدين عبد الرحيم',
      time: '05:00 م (بتوقيت مكة / 02:00 ظهراً لندن)',
      status: 'live',
      room: 'قاعة الهوية الدولية (Zoom)',
      link: 'https://zoom.us/j/777000111?pwd=demo',
      passcode: 'INTL2026'
    },
    {
      subject: 'IGCSE / Cambridge Arabic & Support',
      teacher: 'Dr. Tarek Youssef',
      time: '06:30 م (بتوقيت مكة)',
      status: 'upcoming',
      room: 'IGCSE Center (Zoom)',
      link: 'https://zoom.us/j/888111222?pwd=demo',
      passcode: 'INTL2026'
    },
    {
      subject: 'American Diploma Arabic & Egyptian History Equivalency',
      teacher: 'أ. نادية سالم',
      time: '08:00 م (بتوقيت مكة / 12:00 ظهراً نيويورك)',
      status: 'upcoming',
      room: 'American Stream Room',
      link: 'https://meet.google.com/demo-intl',
      passcode: 'INTL2026'
    }
  ],
  quran_track: [
    {
      subject: 'حلقة تحفيظ وتجويد القرآن الكريم (المستوى الأول)',
      teacher: 'الشيخ إبراهيم عبد الله (معلم أزهري مجاز)',
      time: '04:00 م (بتوقيت مكة)',
      status: 'upcoming',
      room: 'قاعة الإيمان القرآنية',
      link: 'https://meet.google.com/demo-quran1',
      passcode: 'QURAN'
    },
    {
      subject: 'حلقة تصحيح التلاوة وأحكام التجويد (المستوى المتقدم)',
      teacher: 'الشيخة فاطمة الزهراء',
      time: '06:00 م (بتوقيت مكة)',
      status: 'upcoming',
      room: 'قاعة النور',
      link: 'https://meet.google.com/demo-quran2',
      passcode: 'QURAN'
    }
  ],
  vip_investor: [
    {
      subject: 'ورشة «المستثمر الصغير»: فن إدارة المصروف والفرق بين (Need & Want)',
      teacher: 'كوتش رامي سليم (خبير الثقافة المالية للأطفال)',
      time: 'السبت 05:00 م (توقيت مكة)',
      status: 'upcoming',
      room: 'قاعة رواد الأعمال الصغار VIP',
      link: 'https://zoom.us/j/999888777?pwd=vip',
      passcode: 'INVESTOR'
    },
    {
      subject: 'تحدي المشاريع الصغيرة المنزلية للأولاد والبنات',
      teacher: 'كوتش رامي سليم',
      time: 'الثلاثاء 06:30 م (توقيت مكة)',
      status: 'upcoming',
      room: 'قاعة الابتكار والريادة',
      link: 'https://zoom.us/j/999888777?pwd=vip',
      passcode: 'INVESTOR'
    }
  ]
};

function initLiveSessionsPortal() {
  const trackBtns = document.querySelectorAll('.session-track-btn');
  const sessionListContainer = document.getElementById('sessions-list-container');
  const sessionModal = document.getElementById('session-access-modal');
  const closeSessionModal = document.getElementById('close-session-modal');

  if (!sessionListContainer) return;

  function renderSessionRows(list) {
    sessionListContainer.innerHTML = list.map((item) => {
      const isLive = item.status === 'live';
      return `
        <div class="session-row p-4 sm:p-5 rounded-2xl bg-white border ${isLive ? 'border-orange-300 shadow-md ring-2 ring-orange-400/20' : 'border-orange-100'} flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="flex items-start sm:items-center gap-3.5">
            <div class="w-12 h-12 rounded-2xl flex-shrink-0 ${isLive ? 'bg-orange-500 text-white' : 'bg-sky-50 text-sky-600 border border-sky-100'} flex items-center justify-center font-black text-xl shadow-sm">
              ${isLive ? '🔴' : '⏳'}
            </div>
            <div>
              <div class="flex items-center gap-2 mb-1">
                <span class="font-black text-slate-900 text-base">${item.subject}</span>
                ${isLive ? `
                  <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-orange-100 text-orange-700 animate-pulse">
                    <span class="w-1.5 h-1.5 rounded-full bg-orange-600"></span> جارية الآن
                  </span>
                ` : `
                  <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-100">
                    مجدولة اليوم
                  </span>
                `}
              </div>
              <div class="flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-slate-500 font-semibold">
                <span>👨‍🏫 ${item.teacher}</span>
                <span>•</span>
                <span class="text-orange-600 font-bold">⏰ ${item.time}</span>
                <span>•</span>
                <span>📍 ${item.room}</span>
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2.5">
            <button class="join-session-btn w-full md:w-auto px-5 py-2.5 rounded-xl ${isLive ? 'bg-orange-500 hover:bg-orange-600 text-white font-black shadow-lg shadow-orange-500/25' : 'bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 font-bold'} text-xs sm:text-sm transition flex items-center justify-center gap-2"
              data-subject="${item.subject}"
              data-teacher="${item.teacher}"
              data-room="${item.room}"
              data-link="${item.link}"
              data-passcode="${item.passcode}"
              data-islive="${isLive}">
              <span>${isLive ? 'دخول الحصة المباشرة الآن' : 'رابط دخول الحصة'}</span>
              <svg class="w-4 h-4 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
            </button>
          </div>
        </div>
      `;
    }).join('');

    const joinBtns = sessionListContainer.querySelectorAll('.join-session-btn');
    joinBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const subject = btn.getAttribute('data-subject');
        const teacher = btn.getAttribute('data-teacher');
        const room = btn.getAttribute('data-room');
        const link = btn.getAttribute('data-link');
        const passcode = btn.getAttribute('data-passcode');
        const isLive = btn.getAttribute('data-islive') === 'true';

        openSessionModalWithData({ subject, teacher, room, link, passcode, isLive });
      });
    });
  }

  let activeTrackRequest = 0;

  async function renderSessions(trackKey) {
    const requestId = ++activeTrackRequest;
    const fallbackList = liveSessionsData[trackKey] || liveSessionsData['arabic_track'];
    renderSessionRows(fallbackList);

    const remoteList = await fetchSessionsFromSupabase(trackKey);
    if (requestId === activeTrackRequest && remoteList && remoteList.length > 0) {
      renderSessionRows(remoteList);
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
      trackBtns.forEach(b => {
        b.classList.remove('active');
      });
      btn.classList.add('active');
      const track = btn.getAttribute('data-track');
      renderSessions(track);
    });
  });

  renderSessions('arabic_track');
}

// 3. THE 3 ACADEMIC TRACKS (عربي - لغات - إنترناشونال)
const tracksData = {
  arabic: {
    title: 'قسم المنهج العربي (المدارس الحكومية والخاصة عربي)',
    desc: 'مخصص للطلاب الدارسين للمنهج المصري باللغة العربية كاملاً. نركز على شرح كل تفاصيل كتاب الوزارة والتدريب على نماذج أسئلة امتحانات السفارات المصرية.',
    features: [
      'شرح مبسط لمواد: اللغة العربية، الرياضيات، العلوم، الدراسات الاجتماعية، التربية الدينية، ICT',
      'تدريب مستمر على حل بنوك الأسئلة وامتحانات الأعوام السابقة',
      'تأسيس قوي في القواعد النحوية والإملاء والقراءة السريعة',
      'فصول حية تفاعلية مع تسجيل كامل لكل حصة'
    ],
    badge: 'منهج مصري عربي'
  },
  languages: {
    title: 'قسم اللغات والتجريبي (Math, Science & Languages Stream)',
    desc: 'مخصص لطلاب المدارس الرسمية للغات (تجريبي) والمدارس الخاصة لغات بالخارج. يتم تدريس مادتي Math و Science باللغة الإنجليزية وفق أحدث المناهج المصرية.',
    features: [
      'تدريس Math و Science باللغة الإنجليزية مع كبار معلمي اللغات في مصر',
      'تغطية مناهج Connect و Connect Plus واللغة الإنجليزية المتقدمة',
      'تدريس اللغة العربية والدراسات الاجتماعية باللغة العربية لامتحانات السفارة',
      'شرح المصطلحات العلمية والتجارب الافتراضية التفاعلية'
    ],
    badge: 'تجريبي ولغات'
  },
  international: {
    title: 'قسم الإنترناشونال والدولي (IGCSE & American Diploma & الهوية الوطنية)',
    desc: 'موجه لطلاب المدارس الدولية بالخارج، لدعم دراستهم لمواد الهوية المصرية (عربي - دراسات - دين) المقررة لمعادلة الثانوية وسفارات مصر، بالإضافة لدعم مواد الـ IG والأمريكان.',
    features: [
      'تدريس مواد الهوية الوطنية المصرية الثلاثة لطلاب الشهادات الأجنبية',
      'معادلة شهادات الثانوية الأجنبية والدخول في التنسيق المصري',
      'شرح مبسط ومحبب يناسب الطلاب الذين يواجهون صعوبة في التحدث بالفصحى',
      'حصص مرنة في عطلات نهاية الأسبوع تلائم جداول المدارس الدولية'
    ],
    badge: 'International / IG / SAT'
  }
};

function initAcademicTracks() {
  const trackButtons = document.querySelectorAll('.track-tab-btn');
  const titleEl = document.getElementById('track-title');
  const descEl = document.getElementById('track-desc');
  const badgeEl = document.getElementById('track-badge');
  const featuresEl = document.getElementById('track-features');

  if (!trackButtons.length || !titleEl) return;

  function render(key) {
    const data = tracksData[key];
    if (!data) return;
    titleEl.textContent = data.title;
    descEl.textContent = data.desc;
    badgeEl.textContent = data.badge;
    featuresEl.innerHTML = data.features.map(f => `
      <li class="flex items-start gap-3">
        <span class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-teal-100 text-teal-700 flex-shrink-0 mt-0.5">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path></svg>
        </span>
        <span class="text-slate-700 font-medium">${f}</span>
      </li>
    `).join('');
  }

  trackButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      trackButtons.forEach(b => b.classList.remove('active', 'bg-teal-600', 'text-white'));
      btn.classList.add('active', 'bg-teal-600', 'text-white');
      render(btn.getAttribute('data-track'));
    });
  });

  render('arabic');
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
      if (scoreBadge) scoreBadge.textContent = `نقاطك الاستثمارية: ${score} 💰`;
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
        b.classList.remove('bg-orange-500', 'text-white', 'shadow-md');
        b.classList.add('text-slate-600');
      });
      btn.classList.add('bg-orange-500', 'text-white', 'shadow-md');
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

// 8. Countdown Timer
function initCountdownTimer() {
  const hoursEl = document.getElementById('cd-hours');
  const minutesEl = document.getElementById('cd-minutes');
  const secondsEl = document.getElementById('cd-seconds');

  if (!hoursEl || !minutesEl || !secondsEl) return;

  let totalSeconds = 24 * 3600 + 45 * 60;
  setInterval(() => {
    if (totalSeconds <= 0) totalSeconds = 24 * 3600;
    totalSeconds--;
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    hoursEl.textContent = String(h).padStart(2, '0');
    minutesEl.textContent = String(m).padStart(2, '0');
    secondsEl.textContent = String(s).padStart(2, '0');
  }, 1000);
}

// 9. INTERACTIVE SUCCESS LADDER (سُلّم النجاح اليومي)
const ladderStepsInfo = {
  success: {
    badge: '🏆 القمة: النجاح والتفوق',
    title: 'أصبحتَ أفضل نسخة من نفسك!',
    desc: 'الوصول للقمة ليس مجرد درجات عالية في امتحانات أبناؤنا في الخارج، بل بناء طالب واثق، منضبط، ومستعد للمستقبل.'
  },
  growth: {
    badge: '🌱 النمو المستمر (Growth)',
    title: 'تقدُّم بسيط كل يوم يصنع نتائج عظيمة',
    desc: 'كل حصة مباشرة وكل مسألة تحلّها اليوم تضيف لبنة جديدة في مهاراتك العلمية واللغوية.'
  },
  focus: {
    badge: '🎯 التركيز والانضباط (Focus & Discipline)',
    title: 'التركيز في خطوات صغيرة متتالية',
    desc: 'فصولنا الصغيرة التفاعلية تضمن مشاركة كل طالب بتركيز بعيداً عن التشتت.'
  },
  patience: {
    badge: '💪 الصبر وبذل الجهد (Patience & Effort)',
    title: 'الأحلام الكبيرة تحتاج وقتاً لكنها تستحق',
    desc: 'نتدرّج مع الطالب خطوة بخطوة مع أوراق العمل والتسجيلات المتاحة ٢٤/٧ للمراجعة بدون ضغط.'
  },
  confidence: {
    badge: '✨ الثقة والاجتهاد (Confidence & Hard Work)',
    title: 'تشجيع مستمر وثقة في كل محاولة',
    desc: 'معلمونا يدعمون الطالب نفسياً وتربوياً ليكسر حاجز الخوف من الامتحانات ويشارك بشجاعة.'
  },
  dreams: {
    badge: '❤️ أحلام كبيرة ونسخة أفضل (Dreams & Better Me)',
    title: 'البداية من حلم جميل ونية صادقة',
    desc: 'نبدأ مع كل طالب من مستواه الحالي لنكتشف موهبته ونرسم معاً طريق تفوقه أينما كان حول العالم.'
  }
};

function initSuccessLadder() {
  const rungs = document.querySelectorAll('.ladder-rung');
  const badgeEl = document.getElementById('ladder-detail-badge');
  const titleEl = document.getElementById('ladder-detail-title');
  const descEl = document.getElementById('ladder-detail-desc');

  if (!rungs.length || !titleEl) return;

  rungs.forEach(rung => {
    rung.addEventListener('click', () => {
      rungs.forEach(r => r.classList.remove('active-rung'));
      rung.classList.add('active-rung');
      const key = rung.getAttribute('data-step');
      const info = ladderStepsInfo[key];
      if (info) {
        if (badgeEl) badgeEl.textContent = info.badge;
        titleEl.textContent = info.title;
        if (descEl) descEl.textContent = info.desc;
      }
      if (key === 'success' && typeof confetti === 'function') {
        confetti({ particleCount: 55, spread: 70, origin: { y: 0.65 } });
      }
    });
  });
}

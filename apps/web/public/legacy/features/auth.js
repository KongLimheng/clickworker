    // =====================================================================
    // AUTHENTICATION & ROLE UI FUNCTIONS
    // =====================================================================
    function getUserDisplayName(user) {
      if (!user) return '';
      if (user.role === 'employer') {
        return user.company || user.contactName || 'Employer HR';
      }
      return user.name || 'Job Seeker';
    }

    function getUserInitials(user) {
      if (!user) return 'CW';
      const source = user.role === 'employer' ? (user.contactName || user.company || 'EM') : (user.name || 'JS');
      const parts = source.trim().split(/\s+/);
      if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      }
      return source.slice(0, 2).toUpperCase();
    }

    function setWorkspaceButtonsVisible(show) {
      ['nav-workspace-btn', 'mobile-workspace-btn'].forEach(id => {
        const b = document.getElementById(id); if (b) b.classList.toggle('auth-only-hidden', !show);
      });
    }

    function renderEmployerBanner() {
      const b = document.getElementById('employer-top-banner'); if (!b) return;
      const emp = !!currentUser && currentUser.role === 'employer';
      b.classList.toggle('hidden', !emp);
      if (!emp) return;
      document.getElementById('employer-banner-name').textContent = `${currentUser.company || 'Employer HR'} • Employer HR`;
      document.getElementById('employer-banner-logo').innerHTML = currentUser.logo
        ? `<img src="${currentUser.logo}" alt="" class="w-full h-full object-contain bg-white p-0.5" />` : '<i class="fa-solid fa-building-shield"></i>';
      const key = b.querySelector('[data-i18n]');
      if (key && translations[currentLang] && translations[currentLang].emp_banner) key.textContent = translations[currentLang].emp_banner;
    }

    function renderAuthUI() {
      savedJobIds = currentUser ? loadFromStorage(`${STORAGE_KEYS.SAVED}_${currentUser.id}`, []) : [];
      if (!currentUser && showSavedOnly) {
        showSavedOnly = false;
        document.getElementById('saved-only-btn').className = 'px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-amber-50 text-xs sm:text-sm font-semibold text-slate-700 transition flex items-center gap-1.5';
      }
      updateSavedCountUI();
      filterJobs();
      renderEmployerBanner();
      renderTalentBoard();
      if (!currentUser) closeResumeDetails();
      renderChatBadge();
      const deskOut = document.getElementById('desktop-auth-logged-out');
      const deskIn = document.getElementById('desktop-auth-logged-in');
      const mobOut = document.getElementById('mobile-auth-logged-out');
      const mobIn = document.getElementById('mobile-auth-logged-in');

      const navWsText = document.getElementById('nav-workspace-text');
      const navWsIcon = document.getElementById('nav-workspace-icon');
      const mobWsLabel = document.getElementById('mobile-workspace-btn-label');

      if (!currentUser) {
        deskOut.classList.add('lg:flex');
        deskIn.classList.remove('lg:flex');

        mobOut.classList.remove('hidden');
        mobIn.classList.add('hidden');

        navWsIcon.className = 'fa-solid fa-briefcase';
        navWsText.textContent = currentLang === 'kh' ? 'ពាក្យស្នើសុំរបស់ខ្មុំ' : 'My Portal';
        mobWsLabel.textContent = 'Open My Portal';
        setWorkspaceButtonsVisible(false);   // My Portal needs a login
        return;
      }
      setWorkspaceButtonsVisible(true);

      const displayName = getUserDisplayName(currentUser);
      const initials = getUserInitials(currentUser);
      const isEmployer = currentUser.role === 'employer';
      const roleLabel = currentUser.role === 'admin' ? 'Admin' : isEmployer ? 'Employer HR' : 'Job Seeker';
      const badgeClasses = isEmployer
        ? 'inline-block text-[10px] font-bold px-1.5 py-0.2 rounded bg-cwRedLight text-cwRed '
        : 'inline-block text-[10px] font-bold px-1.5 py-0.2 rounded bg-cwBlueLight text-cwBlue ';

      deskOut.classList.remove('lg:flex');
      deskIn.classList.add('lg:flex');

      const navAv = isEmployer && currentUser.logo ? `<img src="${currentUser.logo}" alt="" class="w-full h-full object-contain bg-white" />`
        : (!isEmployer && currentUser.photo ? `<img src="${currentUser.photo}" alt="" class="w-full h-full object-cover" />` : '');
      document.getElementById('desktop-user-avatar').innerHTML = navAv || esc(initials);
      document.getElementById('desktop-user-avatar').className = isEmployer
        ? 'w-7 h-7 rounded-lg bg-cwRed text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0 overflow-hidden'
        : 'w-7 h-7 rounded-lg bg-cwBlue text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0 overflow-hidden';
      document.getElementById('desktop-user-name').textContent = displayName;
      const deskBadge = document.getElementById('desktop-user-role-badge');
      deskBadge.textContent = roleLabel;
      deskBadge.className = badgeClasses;

      mobOut.classList.add('hidden');
      mobIn.classList.remove('hidden');
      document.getElementById('mobile-user-avatar').innerHTML = navAv || esc(initials);
      document.getElementById('mobile-user-name').textContent = displayName;
      const mobBadge = document.getElementById('mobile-user-role-badge');
      mobBadge.textContent = roleLabel;
      mobBadge.className = badgeClasses;

      if (isEmployer) {
        navWsIcon.className = 'fa-solid fa-table-columns';
        navWsText.textContent = 'Employer ATS';
        mobWsLabel.textContent = 'Open Employer ATS';
      } else {
        navWsIcon.className = 'fa-solid fa-briefcase';
        navWsText.textContent = 'My Portal';
        mobWsLabel.textContent = 'Open My Portal';
      }
      if (document.getElementById('ats-pipeline-grid')) renderAtsPipeline();   // role may have changed: refresh pipeline permissions
      document.querySelectorAll('[data-post-job]').forEach(b => b.classList.toggle('post-job-hidden', !!currentUser && currentUser.role === 'seeker'));   // Job Seekers cannot post vacancies
      document.querySelectorAll('[data-new-resume]').forEach(b => b.classList.toggle('new-resume-hidden', !(currentUser && currentUser.role === 'seeker')));   // New Resume: Job Seekers only
    }

    // Role badge in the menu bar: Employer HR -> "Employer HR Portal & ATS Status", Job Seeker -> "My Portal & ATS Status"
    function openRolePortal() {
      if (!currentUser) { openAuthModal('login'); return; }
      if (currentUser.role === 'admin') { if (window.DASH) DASH.open(); return; }   // admins have no candidate/HR portal
      openApplicationsDrawer();
    }
    function handleWorkspaceShortcut() {
      if (!currentUser) { openAuthModal('login'); return; }
      // Every signed-in user (job seeker, employer HR, admin) goes to their own dashboard
      if (window.DASH && typeof DASH.open === 'function') { DASH.open(); return; }
      if (currentUser && currentUser.role === 'employer') {
        const atsSection = document.getElementById('talent');
        if (atsSection) {
          atsSection.scrollIntoView({ behavior: 'smooth' });
        }
        showToast(`Welcome ${getUserDisplayName(currentUser)} — Review published resumes and select candidates to hire`);
      } else {
        openApplicationsDrawer();
      }
    }

    // =====================================================================
    // LOGIN / CREATE ACCOUNT: phone or email, QR login, password reset
    // =====================================================================
    let authScreen = 'choose', loginTab = 'phone', forgotState = null, qrState = null, authSlideTimer = null, authSlideIdx = 0;

    // Compare Cambodian numbers however they are typed: +855 12 345 678, 012345678, 12345678
    function normPhone(p) {
      let d = String(p || '').replace(/\D/g, '');
      if (d.startsWith('855')) d = d.slice(3);
      if (d.startsWith('0')) d = d.slice(1);
      return d;
    }
    const isEmailStr = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
    function findUserByIdentifier(raw) {
      const id = String(raw || '').trim();
      if (!id) return null;
      if (isEmailStr(id)) return users.find(u => (u.email || '').toLowerCase() === id.toLowerCase()) || null;
      const n = normPhone(id);
      return n.length >= 7 ? (users.find(u => normPhone(u.phone) === n) || null) : null;
    }

    const AUTH_SLIDES = [
      { tab: 'JOBS', title: 'Find your next job', text: 'Browse openings from trusted employers across Cambodia and apply online in minutes.', icon: 'fa-briefcase', grad: 'linear-gradient(135deg,#0b1f3a,#0066cc)' },
      { tab: 'TALENT', title: 'Get discovered by employers', text: 'Publish your resume on the Talent Board and let HR teams come to you.', icon: 'fa-id-card', grad: 'linear-gradient(135deg,#1e1b4b,#7c3aed)' },
      { tab: 'REWARDS', title: 'Earn from your resume', text: 'Get $0.10 for every public resume and 70% of every resume sale, paid monthly.', icon: 'fa-wallet', grad: 'linear-gradient(135deg,#052e2b,#059669)' },
      { tab: 'HIRING', title: 'Hire with confidence', text: 'Unlock full resumes with KHQR and track every candidate in one pipeline.', icon: 'fa-user-check', grad: 'linear-gradient(135deg,#3b0a14,#e11d48)' }
    ];
    function renderAuthSlide() {
      const s = AUTH_SLIDES[authSlideIdx], hero = document.getElementById('auth-hero');
      if (!hero) return;
      hero.style.background = s.grad;
      document.getElementById('auth-hero-icon').className = `fa-solid ${s.icon} auth-hero-icon`;
      document.getElementById('auth-hero-title').textContent = s.title;
      document.getElementById('auth-hero-text').textContent = s.text;
      document.getElementById('auth-hero-tabs').innerHTML = AUTH_SLIDES.map((x, i) =>
        `<button type="button" onclick="gotoAuthSlide(${i})" class="auth-bar ${i < authSlideIdx ? 'done' : i === authSlideIdx ? 'cur' : ''}">${x.tab}<b><i></i></b></button>`).join('');
    }
    function gotoAuthSlide(i) { authSlideIdx = i; renderAuthSlide(); startAuthSlides(true); }
    function startAuthSlides(keepIndex) {
      stopAuthSlides();
      if (!keepIndex) authSlideIdx = 0;
      renderAuthSlide();
      authSlideTimer = setInterval(() => { authSlideIdx = (authSlideIdx + 1) % AUTH_SLIDES.length; renderAuthSlide(); }, 4500);
    }
    function stopAuthSlides() { if (authSlideTimer) { clearInterval(authSlideTimer); authSlideTimer = null; } }

    function openAuthModal(mode = 'login', defaultRole = 'seeker') {
      authMode = mode;
      authRole = defaultRole;
      document.getElementById('auth-error-msg').classList.add('hidden');
      showAuthScreen(mode === 'register' ? 'register' : 'choose');
      selectAuthRole(defaultRole);
      const modal = document.getElementById('auth-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      startAuthSlides();
    }

    function closeAuthModal() {
      stopQr(); stopAuthSlides(); forgotState = null;
      companyLogoDraft = ''; if (document.getElementById('reg-emp-logo-preview')) renderRegLogo();
      const modal = document.getElementById('auth-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function switchAuthMode(mode) {
      authMode = mode;
      showAuthScreen(mode === 'register' ? 'register' : 'choose');
    }

    function showAuthScreen(name) {
      if (authScreen === 'qr' && name !== 'qr') stopQr();
      authScreen = name;
      authMode = name === 'register' ? 'register' : 'login';
      document.getElementById('auth-error-msg').classList.add('hidden');
      document.querySelectorAll('#auth-modal .auth-screen').forEach(el => el.classList.toggle('hidden', el.dataset.screen !== name));
      const titles = {
        choose: ['Welcome to Clickworker', 'សូមស្វាគមន៍មកកាន់ Clickworker'],
        password: ['Log in', 'ចូលគណនី'],
        qr: ['Log in with QR code', 'ចូលគណនីដោយស្កេន QR'],
        forgot1: ['Forgot your password?', 'ភ្លេចពាក្យសម្ងាត់?'],
        forgot2: ['Reset your password', 'កំណត់ពាក្យសម្ងាត់ថ្មី'],
        register: ['Create your account', 'បង្កើតគណនី']
      }[name];
      document.getElementById('auth-title').textContent = titles[0];
      document.getElementById('auth-sub').textContent = titles[1];
      document.getElementById('auth-switch-line').innerHTML = name === 'register'
        ? 'Already have an account? <button type="button" onclick="showAuthScreen(\'choose\')" class="font-bold text-cwNavy hover:underline">Log in</button>'
        : 'Don\'t have an account? <button type="button" onclick="showAuthScreen(\'register\')" class="font-bold text-cwNavy hover:underline">Sign up</button>';
      if (name === 'password') setLoginTab(loginTab);
      if (name === 'qr') startQr();
      if (name === 'register') updateAuthFieldVisibility();
    }

    function openPasswordLogin(tab) { loginTab = tab; showAuthScreen('password'); setTimeout(() => { const el = document.getElementById('login-id'); if (el) el.focus(); }, 0); }
    function setLoginTab(tab) {
      loginTab = tab;
      const on = 'py-2 rounded-lg text-xs font-bold bg-white text-cwNavy shadow-2xs', off = 'py-2 rounded-lg text-xs font-bold text-slate-500 hover:text-cwNavy';
      document.getElementById('ltab-phone').className = tab === 'phone' ? on : off;
      document.getElementById('ltab-email').className = tab === 'email' ? on : off;
      document.getElementById('login-id-label').textContent = tab === 'phone' ? 'Phone number' : 'Email address';
      document.getElementById('login-id-prefix').classList.toggle('hidden', tab !== 'phone');
      const idEl = document.getElementById('login-id');
      idEl.type = tab === 'phone' ? 'tel' : 'email';
      idEl.placeholder = tab === 'phone' ? '12 345 678' : 'name@example.com';
      idEl.value = '';
      document.getElementById('auth-error-msg').classList.add('hidden');
    }
    function toggleLoginPw() {
      const el = document.getElementById('login-password'), show = el.type === 'password';
      el.type = show ? 'text' : 'password';
      document.getElementById('login-pw-eye').className = show ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye';
    }

    function selectAuthRole(role) {
      authRole = role;
      document.getElementById('auth-error-msg').classList.add('hidden');

      const seekerCard = document.getElementById('role-opt-seeker');
      const employerCard = document.getElementById('role-opt-employer');

      if (role === 'seeker') {
        seekerCard.className = 'p-3.5 rounded-2xl border-2 border-cwBlue bg-cwBlueLight/40 text-left transition';
        employerCard.className = 'p-3.5 rounded-2xl border-2 border-slate-200 bg-white hover:border-slate-300 text-left transition';
      } else {
        employerCard.className = 'p-3.5 rounded-2xl border-2 border-cwRed bg-cwRedLight/35 text-left transition';
        seekerCard.className = 'p-3.5 rounded-2xl border-2 border-slate-200 bg-white hover:border-slate-300 text-left transition';
      }

      updateAuthFieldVisibility();
    }

    function updateAuthFieldVisibility() {
      const seekerFields = document.getElementById('register-seeker-fields');
      const employerFields = document.getElementById('register-employer-fields');
      seekerFields.classList.toggle('hidden', authRole !== 'seeker');
      employerFields.classList.toggle('hidden', authRole === 'seeker');
    }

    function showAuthError(msg) {
      const errEl = document.getElementById('auth-error-msg');
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
    }

    function setActiveSession(user, isNew = false) {
      if (user.suspended) { showToast('This account is suspended. Please contact Admin.'); return; }
      currentUser = user;
      saveToStorage(STORAGE_KEYS.SESSION, currentUser);
      renderAuthUI();
      closeAuthModal();
      showToast(isNew && user.role === 'employer' && user.freeResumes ? `Welcome! You got ${user.freeResumes} free resume unlocks` : `Signed in as ${getUserDisplayName(user)} (${user.role === 'admin' ? 'Admin' : user.role === 'employer' ? 'Employer HR' : 'Job Seeker'})`);
      routeAfterAuth(user, isNew);
    }

    function demoLogin(role) {
      const demoAccount = users.find(u => u.role === role) || defaultUsers.find(u => u.role === role);
      if (demoAccount) {
        setActiveSession(demoAccount);
      }
    }

    function submitLogin(e) {
      e.preventDefault();
      const raw = document.getElementById('login-id').value.trim();
      const password = document.getElementById('login-password').value;
      if (!raw || !password) { showAuthError(`Please enter your ${loginTab === 'phone' ? 'phone number' : 'email'} and password.`); return; }
      if (loginTab === 'email' && !isEmailStr(raw)) { showAuthError('Enter a valid email address.'); return; }
      const user = findUserByIdentifier(loginTab === 'phone' ? raw : raw.toLowerCase());
      if (!user || user.password !== password) {
        showAuthError('Incorrect phone number, email or password. Use "Forgot password?" to reset it, or create a new account.');
        return;
      }
      document.getElementById('login-password').value = '';
      setActiveSession(user);
    }

    // ---- Forgot password: a 6-digit code, then a new password ----
    function startForgot() {
      showAuthScreen('forgot1');
      const typed = (document.getElementById('login-id') || {}).value || '';
      document.getElementById('forgot-id').value = typed ? (loginTab === 'phone' ? typed : typed) : '';
    }
    function sendResetCode(e) {
      e.preventDefault();
      const raw = document.getElementById('forgot-id').value.trim();
      if (!raw) { showAuthError('Enter your phone number or email.'); return; }
      const user = findUserByIdentifier(raw);
      if (!user) { showAuthError('No account found with that phone number or email.'); return; }
      if (user.role === 'admin') { showAuthError('Admin passwords cannot be reset here. Please contact the system owner.'); return; }
      const viaEmail = isEmailStr(raw);
      forgotState = { userId: user.id, code: String(Math.floor(100000 + Math.random() * 900000)), expires: Date.now() + 10 * 60 * 1000, tries: 0 };
      showAuthScreen('forgot2');
      document.getElementById('forgot-sent').textContent = `We sent a 6-digit code to your ${viaEmail ? 'email' : 'phone'} ${viaEmail ? raw : maskPhone(raw)}. It is valid for 10 minutes.`;
      document.getElementById('forgot-demo-code').textContent = forgotState.code;
      ['forgot-code', 'forgot-pw', 'forgot-pw2'].forEach(id => { document.getElementById(id).value = ''; });
    }
    function maskPhone(p) { const d = String(p).replace(/\s+/g, ''); return d.length > 4 ? d.slice(0, 3) + '••••' + d.slice(-3) : d; }
    function submitReset(e) {
      e.preventDefault();
      if (!forgotState) { showAuthScreen('forgot1'); return; }
      const code = document.getElementById('forgot-code').value.trim();
      const pw = document.getElementById('forgot-pw').value, pw2 = document.getElementById('forgot-pw2').value;
      if (Date.now() > forgotState.expires) { forgotState = null; showAuthScreen('forgot1'); showAuthError('That code has expired. Request a new one.'); return; }
      if (code !== forgotState.code) {
        forgotState.tries++;
        if (forgotState.tries >= 5) { forgotState = null; showAuthScreen('forgot1'); showAuthError('Too many wrong codes. Request a new one.'); return; }
        showAuthError('That code is not correct.'); return;
      }
      if (pw.length < 4) { showAuthError('Choose a password with at least 4 characters.'); return; }
      if (pw !== pw2) { showAuthError('The two passwords do not match.'); return; }
      const user = users.find(u => u.id === forgotState.userId);
      if (!user) { showAuthError('Account not found.'); return; }
      user.password = pw;
      if (currentUser && currentUser.id === user.id) currentUser.password = pw;
      saveToStorage(STORAGE_KEYS.USERS, users);
      forgotState = null;
      showAuthScreen('password');
      const idEl = document.getElementById('login-id');
      idEl.value = user.phone && loginTab === 'phone' ? user.phone : (user.email || '');
      if (!user.phone && loginTab === 'phone') setLoginTab('email'), idEl.value = user.email || '';
      showToast('Password updated. Log in with your new password.');
    }

    // ---- QR login: scan with a device that is already logged in ----
    function startQr() {
      stopQr();
      const token = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
      const url = `${location.href.split('#')[0]}#qr-${token}`;
      qrState = { token, url, expires: Date.now() + 120000, timer: null };
      try { localStorage.setItem(`cw_qr_${token}`, JSON.stringify({ t: Date.now() })); } catch (err) { /* private mode */ }
      const box = document.getElementById('qr-box');
      try {
        const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
        box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
      } catch (err) {
        box.innerHTML = `<div class="text-[10px] text-slate-500 break-all font-mono">${esc(url)}</div>`;
      }
      document.getElementById('qr-expired').classList.add('hidden');
      const tick = () => {
        const left = Math.max(0, Math.ceil((qrState.expires - Date.now()) / 1000));
        document.getElementById('qr-timer').textContent = left ? `Expires in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '';
        if (!left) { document.getElementById('qr-expired').classList.remove('hidden'); clearInterval(qrState.timer); try { localStorage.removeItem(`cw_qr_${qrState.token}`); } catch (e) {} }
      };
      tick(); qrState.timer = setInterval(tick, 1000);
    }
    function stopQr() {
      if (!qrState) return;
      clearInterval(qrState.timer);
      try { localStorage.removeItem(`cw_qr_${qrState.token}`); localStorage.removeItem(`cw_qr_ok_${qrState.token}`); } catch (e) {}
      qrState = null;
    }
    function finishQrLogin(userId) {
      const user = users.find(u => u.id === userId);
      if (!user || user.role === 'admin') { showAuthError('This account cannot log in with a QR code.'); return; }
      stopQr();
      setActiveSession(user);
    }
    // The device that already has a session approves the login on the page that shows the QR code.
    window.addEventListener('storage', e => {
      if (!qrState || e.key !== `cw_qr_ok_${qrState.token}` || !e.newValue) return;
      try { finishQrLogin(JSON.parse(e.newValue).userId); } catch (err) { /* ignore */ }
    });
    function simulateQrScan(role) {
      const u = users.find(x => x.role === role) || defaultUsers.find(x => x.role === role);
      if (u) finishQrLogin(u.id);
    }
    function handleQrScan() {
      const m = location.hash.match(/^#qr-([a-f0-9]{16,})$/);
      if (!m) return;
      const token = m[1];
      history.replaceState(null, '', location.pathname + location.search);
      let pending = null; try { pending = localStorage.getItem(`cw_qr_${token}`); } catch (e) {}
      if (!pending) { showToast('This QR code has expired. Refresh it and scan again.'); return; }
      if (!currentUser) { openAuthModal('login'); showToast('Log in on this device first, then scan the QR code again.'); return; }
      if (currentUser.role === 'admin') { showToast('Admin accounts cannot log in with a QR code.'); return; }
      const old = document.getElementById('qr-approve-box'); if (old) old.remove();
      const box = document.createElement('div');
      box.id = 'qr-approve-box';
      box.className = 'fixed inset-0 z-[96] bg-slate-900/60 flex items-center justify-center p-4';
      box.innerHTML = `<div role="dialog" aria-label="Approve login" class="bg-white rounded-2xl w-full max-w-sm p-6 text-center space-y-4">
        <div class="w-12 h-12 mx-auto rounded-2xl bg-cwBlueLight text-cwBlue flex items-center justify-center text-xl"><i class="fa-solid fa-qrcode"></i></div>
        <h3 class="font-display font-extrabold text-lg text-cwNavy">Log in on another device?</h3>
        <p class="text-sm text-slate-600">Someone scanned a login code for <b>${esc(getUserDisplayName(currentUser))}</b>. Only approve if it was you.</p>
        <div class="grid grid-cols-2 gap-2 text-sm font-bold">
          <button type="button" id="qr-deny" class="py-2.5 rounded-xl bg-slate-100 text-slate-700">Deny</button>
          <button type="button" id="qr-approve" class="py-2.5 rounded-xl bg-cwBlue text-white">Approve</button>
        </div></div>`;
      document.body.appendChild(box);
      box.querySelector('#qr-deny').onclick = () => box.remove();
      box.querySelector('#qr-approve').onclick = () => {
        try { localStorage.setItem(`cw_qr_ok_${token}`, JSON.stringify({ userId: currentUser.id, t: Date.now() })); showToast('Login approved on the other device'); }
        catch (e) { showToast('Could not approve the login in this browser'); }
        box.remove();
      };
    }
    window.addEventListener('load', () => setTimeout(handleQrScan, 400));
    window.addEventListener('hashchange', handleQrScan);

    // ---- Create account (phone, email or both) ----
    function handleAuthSubmit(e) {
      e.preventDefault();
      const v = id => document.getElementById(id).value.trim();
      const clash = (email, phone) => {
        if (email && users.some(u => (u.email || '').toLowerCase() === email.toLowerCase())) return 'An account with that email already exists. Please log in.';
        if (phone && users.some(u => u.phone && normPhone(u.phone) === normPhone(phone))) return 'An account with that phone number already exists. Please log in.';
        return '';
      };
      const checkContact = (email, phone) => {
        if (!email && !phone) return 'Enter a phone number or an email address.';
        if (email && !isEmailStr(email)) return 'Enter a valid email address.';
        if (phone && normPhone(phone).length < 7) return 'Enter a valid phone number.';
        return clash(email, phone);
      };

      if (authRole === 'seeker') {
        const name = v('reg-seeker-name'), phone = v('reg-seeker-phone'), skill = v('reg-seeker-skill');
        const preference = document.getElementById('reg-seeker-pref').value;
        const email = v('reg-seeker-email'), password = document.getElementById('reg-seeker-password').value;
        if (!name || !skill || password.length < 4) { showAuthError('Please enter your name, skills and a password of at least 4 characters.'); return; }
        const bad = checkContact(email, phone); if (bad) { showAuthError(bad); return; }
        const newSeeker = { id: `seeker-${Date.now()}`, role: 'seeker', name, phone, skill, preference, email, password };
        users.unshift(newSeeker);
        saveToStorage(STORAGE_KEYS.USERS, users);
        setActiveSession(newSeeker, true);
      } else {
        const company = v('reg-emp-company'), contactName = v('reg-emp-contact'), phone = v('reg-emp-phone'), sector = v('reg-emp-sector');
        const companySize = document.getElementById('reg-emp-size').value;
        const email = v('reg-emp-email'), password = document.getElementById('reg-emp-password').value;
        if (!company || !contactName || !sector || password.length < 4) { showAuthError('Please enter the company, contact person, sector and a password of at least 4 characters.'); return; }
        const bad = checkContact(email, phone); if (bad) { showAuthError(bad); return; }
        const newEmployer = {
          id: `employer-${Date.now()}`, role: 'employer', company, contactName, contactTitle: 'HR Team', phone, sector, companySize, email, password,
          logo: companyLogoDraft,
          freeResumes: FREE_EMPLOYER_RESUMES   // new Employer / HR accounts get free resume unlocks
        };
        users.unshift(newEmployer);
        saveToStorage(STORAGE_KEYS.USERS, users);
        setActiveSession(newEmployer, true);
      }
    }

    function logoutUser() {
      currentUser = null;
      saveToStorage(STORAGE_KEYS.SESSION, null);
      renderAuthUI();
      showToast('Logged out (ចាកចេញពីគណនីរួចរាល់)');
    }


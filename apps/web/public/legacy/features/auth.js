    // Auth Modal State (moved from removed legacy company-gallery.js)
    let authMode = 'login'; // 'login' | 'register'
    let authRole = 'seeker'; // 'seeker' | 'employer'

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
      renderEmployerBanner();
      renderTalentBoard();
      // Refresh the pipeline here so logout/session-clear also replaces cards before the guest early return.
      if (document.getElementById('ats-pipeline-grid')) renderAtsPipeline();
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
    let authScreen = 'choose', loginTab = 'phone', authSlideTimer = null, authSlideIdx = 0;

    // Compare Cambodian numbers however they are typed: +855 12 345 678, 012345678, 12345678
    function normPhone(p) {
      let d = String(p || '').replace(/\D/g, '');
      if (d.startsWith('855')) d = d.slice(3);
      if (d.startsWith('0')) d = d.slice(1);
      return d;
    }
    const isEmailStr = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

    // ---- Auth modal language tabs + registration password UX ----
    function authText(key, fallback) {
      const table = (typeof translations !== 'undefined' && translations[currentLang]) || null;
      return (table && table[key]) || fallback;
    }

    function authChooseCopy() {
      return [authText('auth_title_welcome', 'Welcome to Clickworker'), authText('auth_sub_welcome', 'Sign in or create an account to continue')];
    }

    function renderAuthScreenCopy() {
      const name = authScreen || 'choose';
      const copy = {
        choose: authChooseCopy(),
        password: [authText('auth_title_login', 'Log in'), authText('auth_sub_login', 'Welcome back to Clickworker')],
        qr: [authText('auth_title_qr', 'Log in with QR code'), authText('auth_sub_qr', 'QR login is coming soon')],
        forgot1: [authText('auth_title_forgot1', 'Forgot your password?'), authText('auth_sub_forgot1', 'Password reset is not available yet')],
        forgot2: [authText('auth_title_forgot2', 'Reset your password'), authText('auth_sub_forgot2', 'Password reset is not available yet')],
        register: [authText('auth_title_register', 'Create your account'), authText('auth_sub_register', 'Join as a Job Seeker or Employer')]
      }[name] || authChooseCopy();
      const titleEl = document.getElementById('auth-title');
      const subEl = document.getElementById('auth-sub');
      if (titleEl) titleEl.textContent = copy[0];
      if (subEl) subEl.textContent = copy[1];
      const switchEl = document.getElementById('auth-switch-line');
      if (!switchEl) return;
      if (name === 'register') {
        switchEl.innerHTML = `${authText('auth_switch_already', 'Already have an account?')} <button type="button" onclick="showAuthScreen('choose')" class="font-bold text-cwNavy hover:underline">${authText('auth_switch_login_btn', 'Log in')}</button>`;
      } else if (name === 'choose' || name === 'password') {
        switchEl.innerHTML = `${authText('auth_switch_new', "Don't have an account?")} <button type="button" onclick="showAuthScreen('register')" class="font-bold text-cwNavy hover:underline">${authText('auth_switch_signup_btn', 'Sign up')}</button>`;
      } else {
        switchEl.innerHTML = '';
      }
    }

    function syncAuthLanguage() {
      ['en', 'kh'].forEach(l => {
        const b = document.getElementById('auth-lang-' + l);
        if (!b) return;
        const on = currentLang === l;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      renderAuthScreenCopy();
      ['seeker', 'emp'].forEach(p => {
        const pw = document.getElementById('reg-' + p + '-password');
        const bar = document.getElementById('reg-' + p + '-pwbar');
        const txt = document.getElementById('reg-' + p + '-pwtxt');
        if (pw && bar && txt) regPwMeter(pw, 'reg-' + p + '-pwbar', 'reg-' + p + '-pwtxt');
        regPwMatch(p);
      });
      try {
        const freeEl = document.getElementById('reg-emp-free-n');
        if (freeEl && typeof FREE_EMPLOYER_RESUMES !== 'undefined' && Number.isFinite(+FREE_EMPLOYER_RESUMES)) {
          freeEl.textContent = String(+FREE_EMPLOYER_RESUMES);
        }
      } catch (err) { /* keep the rendered contract default */ }
      const loginLabel = document.getElementById('login-id-label');
      if (loginLabel) loginLabel.textContent = loginTab === 'phone' ? authText('auth_phone_number', 'Phone number') : authText('auth_email', 'Email address');
      document.querySelectorAll('#auth-modal .pw-eye').forEach(btn => btn.setAttribute('aria-label', authText('auth_show_hide_password', 'Show or hide password')));
    }

    function setAuthLang(lang) {
      if (lang !== 'en' && lang !== 'kh') return;
      if (currentLang !== lang) toggleLanguage();
      else syncAuthLanguage();
    }

    function toggleRegPw(id, btn) {
      const input = document.getElementById(id);
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      const icon = btn && btn.firstElementChild;
      if (icon) icon.className = show ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye';
      if (btn) btn.setAttribute('aria-label', authText('auth_show_hide_password', 'Show or hide password'));
    }

    function regPwMeter(inp, barId, txtId) {
      const v = inp.value;
      let sc = 0;
      if (v.length >= 4) sc++;
      if (v.length >= 8) sc++;
      if (/[A-Za-z]/.test(v) && /\d/.test(v)) sc++;
      if (/[^A-Za-z0-9]/.test(v) || v.length >= 12) sc++;
      const labels = [
        ['0%', '#e2e8f0', ''],
        ['25%', '#E60000', authText('auth_strength_weak', 'Weak')],
        ['50%', '#f59e0b', authText('auth_strength_fair', 'Fair')],
        ['75%', '#0066CC', authText('auth_strength_good', 'Good')],
        ['100%', '#059669', authText('auth_strength_strong', 'Strong')]
      ];
      const L = labels[v ? sc : 0];
      const bar = document.getElementById(barId), txt = document.getElementById(txtId);
      if (bar) { bar.style.width = L[0]; bar.style.background = L[1]; }
      if (txt) txt.textContent = L[2];
    }

    function regPwMatch(prefix) {
      const a = document.getElementById('reg-' + prefix + '-password');
      const b = document.getElementById('reg-' + prefix + '-password2');
      const m = document.getElementById('reg-' + prefix + '-pwmatch');
      if (!a || !b || !m) return;
      if (!b.value) { m.textContent = ''; m.style.color = ''; return; }
      const ok = a.value === b.value;
      m.textContent = ok ? authText('auth_password_match', 'Passwords match') : authText('auth_password_mismatch', 'Passwords do not match');
      m.style.color = ok ? '#059669' : '#E60000';
    }

    function openAuthLegal(event, key) {
      if (event) { event.preventDefault(); event.stopPropagation(); }
      const safe = ['privacy', 'conduct', 'service'].includes(key) ? key : 'service';
      if (typeof window.openLegal === 'function') { try { return window.openLegal(safe); } catch (err) { /* fall through */ } }
      try { window.dispatchEvent(new CustomEvent('cw:open-legal', { detail: safe })); } catch (err) { /* older browser */ }
      try { if (location.hash !== '#legal-' + safe) location.hash = '#legal-' + safe; } catch (err) { /* ignore */ }
      return false;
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
      syncAuthLanguage();
      const modal = document.getElementById('auth-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      startAuthSlides();
    }

    function closeAuthModal() {
      stopAuthSlides();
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
      if (name === 'qr') { showAuthError(authText('auth_qr_unavailable', 'QR login is not available yet. Log in with your email or phone and password.')); return; }
      authScreen = name;
      authMode = name === 'register' ? 'register' : 'login';
      document.getElementById('auth-error-msg').classList.add('hidden');
      document.querySelectorAll('#auth-modal .auth-screen').forEach(el => el.classList.toggle('hidden', el.dataset.screen !== name));
      renderAuthScreenCopy();
      if (name === 'password') setLoginTab(loginTab);
      if (name === 'register') updateAuthFieldVisibility();
    }

    function openPasswordLogin(tab) { loginTab = tab; showAuthScreen('password'); setTimeout(() => { const el = document.getElementById('login-id'); if (el) el.focus(); }, 0); }
    function setLoginTab(tab) {
      loginTab = tab;
      const on = 'py-2 rounded-lg text-xs font-bold bg-white text-cwNavy shadow-2xs', off = 'py-2 rounded-lg text-xs font-bold text-slate-500 hover:text-cwNavy';
      document.getElementById('ltab-phone').className = tab === 'phone' ? on : off;
      document.getElementById('ltab-email').className = tab === 'email' ? on : off;
      document.getElementById('login-id-label').textContent = tab === 'phone' ? authText('auth_phone_number', 'Phone number') : authText('auth_email', 'Email address');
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

      const dS = document.getElementById('role-desc-seeker'), dE = document.getElementById('role-desc-employer');
      if (dS) dS.classList.toggle('hidden', role !== 'seeker');
      if (dE) dE.classList.toggle('hidden', role === 'seeker');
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
      renderAuthUI();
      closeAuthModal();
      showToast(isNew && user.role === 'employer' && user.freeResumes ? `Welcome! You got ${user.freeResumes} free resume unlocks` : `Signed in as ${getUserDisplayName(user)} (${user.role === 'admin' ? 'Admin' : user.role === 'employer' ? 'Employer HR' : 'Job Seeker'})`);
      routeAfterAuth(user, isNew);
    }

    // Called by the React session bridge whenever /auth restores, refreshes or clears a session.
    function cwApplyAuthSession(user) {
      currentUser = user;
      if (document.getElementById('desktop-auth-logged-out')) renderAuthUI();
    }

    // Disables a submit button while the API request is in flight and restores its label after.
    function setAuthBusy(button, busy) {
      if (!button) return;
      if (busy) {
        button.dataset.idleHtml = button.innerHTML;
        button.disabled = true;
        button.classList.add('opacity-60');
        button.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Please wait…';
      } else {
        button.disabled = false;
        button.classList.remove('opacity-60');
        if (button.dataset.idleHtml) button.innerHTML = button.dataset.idleHtml;
      }
    }

    async function demoLogin(role) {
      try {
        const result = await window.cwAuthBridge.demoLogin(role);
        setActiveSession(result.legacyUser);
      } catch (err) {
        showAuthError(window.cwAuthBridge.errorMessage(err));
      }
    }

    async function submitLogin(e) {
      e.preventDefault();
      const raw = document.getElementById('login-id').value.trim();
      const password = document.getElementById('login-password').value;
      if (!raw || !password) { showAuthError(`Please enter your ${loginTab === 'phone' ? 'phone number' : 'email'} and password.`); return; }
      if (loginTab === 'email' && !isEmailStr(raw)) { showAuthError('Enter a valid email address.'); return; }
      const button = e.submitter;
      setAuthBusy(button, true);
      try {
        const result = await window.cwAuthBridge.login(raw, password);
        document.getElementById('login-password').value = '';
        setActiveSession(result.legacyUser);
      } catch (err) {
        showAuthError(window.cwAuthBridge.errorMessage(err));
      } finally {
        setAuthBusy(button, false);
      }
    }

    // Password reset and QR login have no API endpoints yet; keep the UI honest.
    function showPasswordResetUnavailable() {
      showAuthError(authText('auth_forgot_unavailable', 'Password reset is not available yet. Please contact an administrator for help.'));
    }
    function startForgot() { showPasswordResetUnavailable(); }
    function sendResetCode(e) { e.preventDefault(); showPasswordResetUnavailable(); }
    function submitReset(e) { e.preventDefault(); showPasswordResetUnavailable(); }

    function showQrUnavailable() {
      showAuthError(authText('auth_qr_unavailable', 'QR login is not available yet. Log in with your email or phone and password.'));
    }
    function startQr() { showQrUnavailable(); }
    function simulateQrScan() { showQrUnavailable(); }

    // ---- Create account (phone, email or both) ----
    // Maps the registration preference label to the API WorkType enum value.
    function preferenceToWorkType(preference) {
      if (preference === 'Full-time') return 'FULL_TIME';
      if (preference === 'Part-time') return 'PART_TIME';
      if (preference === 'Freelance / Remote') return 'REMOTE';
      return undefined;
    }

    async function handleAuthSubmit(e) {
      e.preventDefault();
      const v = id => document.getElementById(id).value.trim();
      const validPassword = pw => pw.length >= 8 && /[A-Za-z]/.test(pw) && /\d/.test(pw);
      const checkContact = (email, phone) => {
        if (!email && !phone) return 'Enter a phone number or an email address.';
        if (email && !isEmailStr(email)) return 'Enter a valid email address.';
        if (phone && normPhone(phone).length < 7) return 'Enter a valid phone number.';
        return '';
      };

      if (authRole === 'seeker') {
        const name = v('reg-seeker-name'), phone = v('reg-seeker-phone'), skill = v('reg-seeker-skill');
        const preference = document.getElementById('reg-seeker-pref').value;
        const email = v('reg-seeker-email'), password = document.getElementById('reg-seeker-password').value;
        const password2 = document.getElementById('reg-seeker-password2').value;
        if (!name || !skill || !validPassword(password)) { showAuthError('Enter your name, primary skill and a password of at least 8 characters with a letter and a number.'); return; }
        if (!password2 || password !== password2) { showAuthError('Passwords do not match. Please re-enter your password.'); document.getElementById('reg-seeker-password2').focus(); return; }
        const agree = document.getElementById('reg-agree');
        if (!agree || !agree.checked) { showAuthError('Please agree to the Service Agreement, Privacy Policy and Code of Conduct.'); if (agree) agree.focus(); return; }
        const bad = checkContact(email, phone); if (bad) { showAuthError(bad); return; }
        const button = e.submitter;
        setAuthBusy(button, true);
        try {
          const payload = { role: 'SEEKER', name, password };
          if (email) payload.email = email;
          if (phone) payload.phone = phone;
          const result = await window.cwAuthBridge.register(payload);
          let legacyUser = result.legacyUser;
          const skills = skill.split(',').map(s => s.trim()).filter(Boolean).slice(0, 60);
          const preferredWorkType = preferenceToWorkType(preference);
          try {
            const updated = await window.cwAuthBridge.completeProfile({ skills, preferredWorkType });
            legacyUser = updated.legacyUser;
          } catch (err) {
            showToast('Account created, but your skills could not be saved. Add them in My Portal.');
          }
          setActiveSession(legacyUser, true);
        } catch (err) {
          showAuthError(window.cwAuthBridge.errorMessage(err));
        } finally {
          setAuthBusy(button, false);
        }
      } else {
        const company = v('reg-emp-company'), contactName = v('reg-emp-contact'), phone = v('reg-emp-phone'), sector = v('reg-emp-sector');
        const companySize = document.getElementById('reg-emp-size').value;
        const email = v('reg-emp-email'), password = document.getElementById('reg-emp-password').value;
        const password2 = document.getElementById('reg-emp-password2').value;
        if (!company || !contactName || !sector || !validPassword(password)) { showAuthError('Enter the company, contact person, sector and a password of at least 8 characters with a letter and a number.'); return; }
        if (!password2 || password !== password2) { showAuthError('Passwords do not match. Please re-enter your password.'); document.getElementById('reg-emp-password2').focus(); return; }
        const agree = document.getElementById('reg-agree');
        if (!agree || !agree.checked) { showAuthError('Please agree to the Service Agreement, Privacy Policy and Code of Conduct.'); if (agree) agree.focus(); return; }
        const bad = checkContact(email, phone); if (bad) { showAuthError(bad); return; }
        const button = e.submitter;
        setAuthBusy(button, true);
        try {
          const payload = { role: 'EMPLOYER', companyName: company, contactName, contactTitle: 'HR Team', companySector: sector, companySize, password };
          if (email) payload.email = email;
          if (phone) payload.phone = phone;
          const result = await window.cwAuthBridge.register(payload);
          let legacyUser = result.legacyUser;
          if (companyLogoDraft) {
            try {
              const updated = await window.cwAuthBridge.uploadLogo(companyLogoDraft);
              legacyUser = updated.legacyUser;
            } catch (err) {
              showToast('Account created, but the logo could not be uploaded. Add it in My Portal.');
            }
          }
          setActiveSession(legacyUser, true);
        } catch (err) {
          showAuthError(window.cwAuthBridge.errorMessage(err));
        } finally {
          setAuthBusy(button, false);
        }
      }
    }

    async function logoutUser() {
      try { await window.cwAuthBridge.logout(); } catch (err) { /* local sign-out still wins */ }
      currentUser = null;
      renderAuthUI();
      showToast('Logged out (ចាកចេញពីគណនីរួចរាល់)');
    }


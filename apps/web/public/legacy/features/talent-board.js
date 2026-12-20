    // =====================================================================
    // TALENT BOARD: SEEKERS PUBLISH RESUMES, EMPLOYERS SELECT TO HIRE
    // =====================================================================
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const initialsOf = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
    const isEmployer = () => !!currentUser && currentUser.role === 'employer';
    const isSeeker = () => !!currentUser && currentUser.role === 'seeker';
    const mySelection = id => isEmployer() ? selections.find(s => s.resumeId === id && s.employerId === currentUser.id) : null;
    // Publishing flow: Job Seeker requests -> Admin approves (goes live) or rejects.
    // resume.published = live on the Talent Board. resume.approval = 'pending' | 'rejected' | 'approved' | 'none'.
    const resStatus = r => r.published ? 'Public' : r.approval === 'pending' ? 'Pending approval' : r.approval === 'rejected' ? 'Rejected' : 'Draft';
    // How much of the resume form is filled in. Job Seekers need at least RESUME_MIN_COMPLETE% to request publishing.
    const RESUME_MIN_COMPLETE = 30;
    function resumeCompleteness(r) {
      const has = v => Array.isArray(v) ? v.some(x => x && Object.values(x).some(y => String(y == null ? '' : y).trim())) : !!String(v == null ? '' : v).trim();
      const checks = [
        ['Photo', !!(r.photo && !r.gen_photo)], ['Name', has(r.applicantName || r.ownerName)], ['Headline', has(r.headline)], ['Sector', has(r.category)],
        ['Work type', has(r.workType)], ['Location', has(r.location)], ['Expected salary', has(r.salary)], ['Years of experience', has(r.years)],
        ['Skills', has(r.skills)], ['Languages', has(r.languages)], ['Summary', has(r.summary)], ['Career highlights', has(r.highlights)],
        ['Experience', has(r.experience)], ['Education', has(r.education)], ['Certifications', has(r.certs)], ['Systems & tools', has(r.tools)],
        ['Phone', has(r.phone)], ['Email', has(r.email)], ['Telegram', has(r.telegram)], ['LinkedIn', has(r.linkedin)], ['Availability', has(r.availability)],
        ['Provinces', Array.isArray(r.provinces) && r.provinces.length > 0], ['Cover image', !!r.coverUrl],
        ['References', Array.isArray(r.references) && r.references.some(ref => ref && String(ref.name || '').trim())],
        ['CV file', Array.isArray(r.attachments) && r.attachments.some(a => a && a.kind === 'CV')]
      ];
      const filled = checks.filter(c => c[1]).length;
      return { pct: Math.round(filled / checks.length * 100), filled, total: checks.length, missing: checks.filter(c => !c[1]).map(c => c[0]) };
    }
    const publishBtnLabel = r => r.published ? 'Unpublish' : r.approval === 'pending' ? 'Cancel request' : r.approval === 'rejected' ? 'Request again' : 'Request publishing';
    const pendingApprovals = () => resumes.filter(r => !r.published && r.approval === 'pending');
    function saveResumes() {
      saveToStorage(STORAGE_KEYS.RESUMES, resumes);
      saveToStorage(STORAGE_KEYS.SELECTIONS, selections);
    }
    function refreshTalentViews() {
      renderTalentBoard();
      updateApplicationsUI();
    }

    function routeAfterAuth(user, isNew) {
      if (user.role === 'employer') {
        setTimeout(() => document.getElementById('talent').scrollIntoView({ behavior: 'smooth' }), 150);
      } else if (isNew || !resumes.some(r => r.ownerId === user.id)) {
        setTimeout(() => openResumeModal(), 150);
      } else {
        setTimeout(openApplicationsDrawer, 150);
      }
    }


    // ---- Employer HR: recommended job seekers for each job opening ----
    let recoJobId = null;
    let recoScroll = 0, recoTimer = null, recoUserPaused = false, recoHover = false;   // slider state kept across re-renders
    const RECO_INTERVAL = 5000;   // auto-advance every 5 s: 3 applicants per view on desktop, 2 on tablet, 1 on phone
    const recoPerView = () => window.innerWidth >= 1024 ? 3 : window.innerWidth >= 640 ? 2 : 1;
    function recoStep(dir) {
      const t = document.getElementById('reco-track'); if (!t || !t.children.length) return;
      const w = t.children[0].getBoundingClientRect().width + 16, max = t.scrollWidth - t.clientWidth;
      let next = t.scrollLeft + dir * w * recoPerView();
      if (dir > 0 && t.scrollLeft >= max - 4) next = 0;          // loop back to the first applicants
      else if (dir < 0 && t.scrollLeft <= 4) next = max;
      t.scrollTo({ left: Math.max(0, Math.min(next, max)), behavior: 'smooth' });
    }
    function recoGoto(page) {
      const t = document.getElementById('reco-track'); if (!t || !t.children.length) return;
      const w = t.children[0].getBoundingClientRect().width + 16;
      t.scrollTo({ left: Math.min(page * w * recoPerView(), t.scrollWidth - t.clientWidth), behavior: 'smooth' });
    }
    function recoSync() {
      const t = document.getElementById('reco-track'); if (!t || !t.children.length) return;
      recoScroll = t.scrollLeft;
      const n = t.children.length, pv = recoPerView(), w = t.children[0].getBoundingClientRect().width + 16;
      const pages = Math.max(1, Math.ceil(n / pv)), max = t.scrollWidth - t.clientWidth;
      const cur = t.scrollLeft >= max - 4 ? pages - 1 : Math.min(pages - 1, Math.round(t.scrollLeft / (w * pv)));
      const dots = document.getElementById('reco-dots');
      if (dots) dots.innerHTML = pages > 1 ? Array.from({ length: pages }, (_, i) => `<button type="button" onclick="recoGoto(${i})" aria-label="Go to applicants page ${i + 1}" class="h-2 rounded-full transition-all ${i === cur ? 'w-6 bg-cwBlue' : 'w-2 bg-slate-300 hover:bg-slate-400'}"></button>`).join('') : '';
      const lbl = document.getElementById('reco-count');
      if (lbl) { const a = Math.min(n, cur * pv + 1), b = Math.min(n, a + pv - 1); lbl.textContent = `Showing ${a}${b > a ? '–' + b : ''} of ${n} recommended`; }
    }
    function recoToggleAuto() {
      recoUserPaused = !recoUserPaused;
      const b = document.getElementById('reco-play'); if (b) b.innerHTML = recoUserPaused ? '<i class="fa-solid fa-play"></i>' : '<i class="fa-solid fa-pause"></i>';
    }
    function recoInit() {
      clearInterval(recoTimer); recoTimer = null;
      const t = document.getElementById('reco-track'); if (!t) return;
      t.style.scrollBehavior = 'auto'; t.scrollLeft = recoScroll; t.style.scrollBehavior = '';   // keep position after re-render
      let raf = 0; t.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(recoSync); }, { passive: true });
      const box = document.getElementById('talent-reco');
      let resume = 0;
      const hold = () => { recoHover = true; clearTimeout(resume); };
      const release = (d = 0) => { clearTimeout(resume); resume = setTimeout(() => { recoHover = false; }, d); };
      box.onmouseenter = hold; box.onmouseleave = () => release(0);
      box.onfocusin = hold; box.onfocusout = () => release(0);
      box.ontouchstart = hold; box.ontouchend = () => release(8000);   // after a swipe, wait before auto-advancing again
      recoSync();
      const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduce && t.children.length > recoPerView()) {
        recoTimer = setInterval(() => {
          if (!document.getElementById('reco-track')) { clearInterval(recoTimer); return; }
          if (recoUserPaused || recoHover || document.hidden) return;
          const r = t.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;   // only while on screen
          recoStep(1);
        }, RECO_INTERVAL);
      }
    }
    window.addEventListener('resize', () => { if (document.getElementById('reco-track')) recoSync(); });
    let recoScores = {};   // resumeId -> score for the selected opening
    const RECO_STOP = new Set(['the','and','for','with','you','your','are','our','will','have','has','from','that','this','job','work','team','staff','officer','assistant','position','required','experience','skills','good','able']);
    const stem = w => w.slice(0, 5);
    const toks = s => String(s || '').toLowerCase().replace(/[^a-z0-9+#\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !RECO_STOP.has(w));
    function myOpenings() {
      if (!isEmployer()) return [];
      const co = String(currentUser.company || '').trim().toLowerCase();
      return jobsData.filter(j => jobIsLive(j) && (j.employerId === currentUser.id || (co && String(j.company || '').trim().toLowerCase() === co)));
    }
    // Score 0-100: category 35 + title fit 25 + skills fit 20 + work type 10 + location 10
    function matchResume(job, r) {
      let score = 0; const why = [];
      if (job.category && job.category === r.category) { score += 35; why.push('Same field'); }
      const jobAll = new Set(toks(`${job.title} ${job.description} ${job.category}`).map(stem));
      const titleT = toks(job.title);
      if (titleT.length) {
        const head = new Set(toks(`${r.headline} ${r.skills}`).map(stem));
        const frac = titleT.filter(w => head.has(stem(w))).length / titleT.length;
        if (frac > 0) { score += Math.round(25 * Math.min(1, frac * 1.2)); if (frac >= 0.34) why.push('Role fit'); }
      }
      const skillList = String(r.skills || '').split(',').map(s => s.trim()).filter(Boolean);
      const hits = skillList.filter(sk => toks(sk).some(w => jobAll.has(stem(w))));
      if (skillList.length && hits.length) { score += Math.round(20 * Math.min(1, hits.length / Math.min(3, skillList.length))); why.push('Skills: ' + hits.slice(0, 2).join(', ')); }
      if (job.type && job.type === r.workType) { score += 10; why.push(r.workType); }
      const jl = String(job.location || '').toLowerCase(), rl = String(r.location || '').toLowerCase();
      if (jl && rl && (jl.includes(rl) || rl.includes(jl))) { score += 10; why.push(r.location); }
      else if (rl === 'remote') { score += 5; why.push('Remote'); }
      return { score: Math.min(100, score), why };
    }
    const matchTone = s => s >= 75 ? ['bg-emerald-50 text-emerald-700 border-emerald-200', 'bg-emerald-500'] : s >= 55 ? ['bg-cwBlueLight text-cwBlue border-blue-200', 'bg-cwBlue'] : ['bg-amber-50 text-amber-700 border-amber-200', 'bg-amber-500'];
    const matchBadge = r => {
      const s = recoScores[r.id]; if (!isEmployer() || s == null || s < 35) return '';
      return `<span class="px-2 py-0.5 rounded-md border text-[11px] font-extrabold ${matchTone(s)[0]}"><i class="fa-solid fa-bullseye"></i> ${s}% match</span>`;
    };
    function setRecoJob(id) { recoJobId = id; recoScroll = 0; renderTalentBoard(); }
    function renderRecommendations() {
      const box = document.getElementById('talent-reco'); if (!box) return;
      recoScores = {};
      box.classList.toggle('hidden', !isEmployer());
      if (!isEmployer()) return;
      const jobs = myOpenings();
      if (!jobs.length) {
        box.innerHTML = `<div class="rounded-2xl border border-blue-200 bg-cwBlueLight/60 p-5 flex flex-wrap items-center gap-3"><i class="fa-solid fa-wand-magic-sparkles text-cwBlue text-xl"></i><div class="flex-1 min-w-[220px]"><div class="font-display font-extrabold text-sm text-cwNavy">Get recommended job seekers</div><p class="text-xs text-slate-600 mt-0.5">Post or renew a job opening and we will suggest the published profiles that fit it best.</p></div><button onclick="openPostJobModal()" class="px-4 py-2.5 rounded-xl text-xs font-bold bg-cwBlue hover:bg-cwBlueDark text-white"><i class="fa-solid fa-plus"></i> Post a job opening</button></div>`;
        return;
      }
      if (!jobs.some(j => String(j.id) === String(recoJobId))) recoJobId = jobs[0].id;
      const job = jobs.find(j => String(j.id) === String(recoJobId));
      const ranked = resumes.filter(r => r.published && r.status !== 'Hired').map(r => ({ r, ...matchResume(job, r) })).sort((a, b) => b.score - a.score);
      ranked.forEach(m => { recoScores[m.r.id] = m.score; });
      const top = ranked.filter(m => m.score >= 35).slice(0, 30);
      const opts = jobs.map(j => `<option value="${esc(j.id)}" ${String(j.id) === String(recoJobId) ? 'selected' : ''}>${esc(j.title)}</option>`).join('');
      const cards = top.map(({ r, score, why }) => `
        <article role="listitem" class="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 flex flex-col gap-3 shadow-2xs min-w-0">
          <div class="flex items-start gap-3">
            ${avatarHtml(r, 'w-11 h-11', 'text-sm', 'bg-cwBlue')}
            <div class="min-w-0 flex-1">
              <div class="font-display font-extrabold text-sm text-cwNavy truncate">${esc(applicantName(r))}</div>
              <div class="text-xs text-slate-500 truncate">${esc(r.headline)}</div>
              <div class="text-[11px] text-slate-400 truncate">${esc(r.location)} • ${esc(r.workType)}${r.years ? ' • ' + esc(r.years) + ' yr exp' : ''}</div>
            </div>
            <button type="button" onclick="toggleBookmarkResume('${r.id}')" title="${isBookmarked(r.id) ? 'Remove bookmark' : 'Bookmark this profile'}" aria-label="Bookmark profile" class="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition ${isBookmarked(r.id) ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-400 hover:text-amber-600 hover:bg-amber-50'}"><i class="${isBookmarked(r.id) ? 'fa-solid' : 'fa-regular'} fa-bookmark text-sm"></i></button>
          </div>
          <div>
            <div class="flex items-center justify-between text-[11px] font-extrabold mb-1"><span class="text-slate-500">Fit for this job</span><span class="${matchTone(score)[0].split(' ')[1]}">${score}%</span></div>
            <div class="h-1.5 rounded-full bg-slate-100 overflow-hidden"><div class="h-full rounded-full ${matchTone(score)[1]}" style="width:${score}%"></div></div>
          </div>
          <div class="flex flex-wrap gap-1.5">${why.slice(0, 4).map(w => `<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold">${esc(w)}</span>`).join('')}</div>
          <button onclick="viewResumeDetails('${r.id}')" class="mt-auto w-full px-3 py-2.5 rounded-xl text-xs font-bold bg-cwNavy hover:bg-slate-800 text-white"><i class="fa-solid fa-id-card"></i> View profile</button>
        </article>`).join('');
      box.innerHTML = `
        <div class="rounded-2xl border border-blue-200 bg-gradient-to-br from-cwBlueLight/70 to-white p-4 sm:p-5">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-10 h-10 rounded-xl bg-cwBlue text-white flex items-center justify-center"><i class="fa-solid fa-wand-magic-sparkles"></i></span>
              <div><h3 class="font-display font-extrabold text-base text-cwNavy">Recommended for your job openings</h3><p class="text-xs text-slate-500">Published job seekers ranked by field, role, skills, work type and location.</p></div>
            </div>
            <div class="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 min-w-0 md:max-w-[60%]">
              <label class="flex items-center gap-2 text-xs font-bold text-slate-600 min-w-0 flex-1">
                <span class="shrink-0">Job opening</span>
                <select onchange="setRecoJob(this.value)" class="px-3 py-2 rounded-xl border border-slate-300 text-base sm:text-xs bg-white font-semibold min-w-0 w-full sm:w-auto sm:max-w-[260px] flex-1 truncate">${opts}</select>
              </label>
            </div>
          </div>
          ${top.length ? `<div id="reco-track" class="reco-track" role="list" aria-label="Recommended applicants" aria-live="off">${cards}</div>
            <div class="flex flex-wrap items-center justify-between gap-3 mt-3">
              <span id="reco-count" class="text-xs text-slate-500 order-2 sm:order-1 w-full sm:w-auto text-center sm:text-left"></span>
              <div id="reco-dots" class="flex items-center gap-1.5 order-1 sm:order-2 mx-auto sm:mx-0"></div>
              <div class="flex items-center gap-2 order-3 mx-auto sm:mx-0">
                <button type="button" onclick="recoStep(-1)" aria-label="Previous applicants" class="w-9 h-9 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-cwNavy flex items-center justify-center"><i class="fa-solid fa-chevron-left"></i></button>
                <button type="button" id="reco-play" onclick="recoToggleAuto()" aria-label="Pause or play auto-scroll" class="w-9 h-9 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-cwNavy flex items-center justify-center">${recoUserPaused ? '<i class="fa-solid fa-play"></i>' : '<i class="fa-solid fa-pause"></i>'}</button>
                <button type="button" onclick="recoStep(1)" aria-label="Next applicants" class="w-9 h-9 rounded-xl bg-cwNavy hover:bg-slate-800 text-white flex items-center justify-center"><i class="fa-solid fa-chevron-right"></i></button>
              </div>
            </div>`
            : `<div class="p-6 text-center rounded-xl border border-dashed border-slate-300 bg-white text-sm text-slate-500">No published profiles fit "${esc(job.title)}" yet. New profiles are checked automatically as they go live.</div>`}
        </div>`;
      recoInit();
    }

    // ---- Employer HR: bookmark job seeker profiles ----
    const isBookmarked = id => isEmployer() && bookmarks.some(b => b.employerId === currentUser.id && b.resumeId === id);
    const myBookmarkCount = () => isEmployer() ? bookmarks.filter(b => b.employerId === currentUser.id && resumes.some(r => r.id === b.resumeId && r.published)).length : 0;
    function toggleBookmarkResume(id) {
      if (!isEmployer()) { openAuthModal('login', 'employer'); return; }
      const r = resumes.find(x => x.id === id); if (!r) return;
      if (isBookmarked(id)) {
        bookmarks = bookmarks.filter(b => !(b.employerId === currentUser.id && b.resumeId === id));
        showToast(`Removed ${applicantName(r)} from your bookmarks`);
      } else {
        bookmarks.push({ employerId: currentUser.id, resumeId: id });
        showToast(`Bookmarked ${applicantName(r)}`);
      }
      saveToStorage(STORAGE_KEYS.BOOKMARKS, bookmarks);
      renderTalentBoard();
    }
    function toggleBookmarkFilter() { bookmarkOnly = !bookmarkOnly; renderTalentBoard(); }

    // Resume heading = the applicant's name (falls back to the account name); the small row shows the account holder (user).
    const applicantName = r => (r && (r.applicantName || r.ownerName)) || '';
    function userNameOf(r) {
      const owner = users.find(u => u.id === r.ownerId);
      return (owner && owner.name) || r.ownerName || '';
    }

    // Big photo = the applicant's photo (the photo set on the resume); small photo = the job seeker (account profile photo).
    function applicantPhotoSrc(r) {
      const owner = users.find(u => u.id === r.ownerId);
      return [r.photo, owner && owner.photo].find(p => p && String(p).startsWith('data:image/')) || DEFAULT_AVATAR;
    }
    function jobSeekerPhotoSrc(r) {
      const owner = users.find(u => u.id === r.ownerId);
      return [owner && owner.photo, r.photo].find(p => p && String(p).startsWith('data:image/')) || DEFAULT_AVATAR;
    }

    function talentCard(r) {
      const sel = mySelection(r.id);
      const hired = r.status === 'Hired';
      const own = isSeeker() && r.ownerId === currentUser.id;
      const btn = 'px-3 py-2 rounded-xl text-xs font-bold transition ';
      let action;
      if (hired) action = `<span class="${btn}bg-emerald-50 text-emerald-700 border border-emerald-200"><i class="fa-solid fa-circle-check"></i> Hired${r.hiredBy ? ' by ' + esc(r.hiredBy) : ''}</span>`;
      else if (isEmployer() && !hasPurchased(r)) action = `<button onclick="openPayModal('${r.id}')" aria-label="Unlock full resume for ${esc(applicantName(r))}" class="${btn}bg-emerald-500 hover:bg-emerald-600 text-white"><i class="fa-solid fa-lock-open"></i> Unlock resume • ${freeUnlocksLeft() > 0 ? 'FREE' : '$' + resumePrice(r).toFixed(2)}</button>`;
      else if (isEmployer()) action = sel
        ? `<button onclick="toggleSelectResume('${r.id}')" aria-label="Remove ${esc(applicantName(r))} from your hiring list" aria-pressed="true" class="${btn}bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-white"><i class="fa-solid fa-check"></i> Selected, undo</button>`
        : `<button onclick="toggleSelectResume('${r.id}')" aria-label="Select ${esc(applicantName(r))} to hire" aria-pressed="false" class="${btn}bg-cwRed hover:bg-cwRedDark text-white">Select to hire</button>`;
      else if (own) action = `<button onclick="openResumeModal('${r.id}')" class="${btn}bg-cwBlueLight text-cwBlue">Edit your resume</button>`;
      else if (currentUser) action = `<span class="${btn}bg-slate-100 text-slate-500">Only employers can hire</span>`;
      else action = `<button onclick="openAuthModal('login','employer')" class="${btn}border border-slate-300 text-slate-700 hover:border-cwRed hover:text-cwRed">Log in as employer to hire</button>`;

      const contact = isEmployer() && !hasPurchased(r)
        ? lockedContactHtml(r)
        : isEmployer()
        ? `<div class="text-[11px] text-slate-600 space-y-0.5 pt-3 border-t border-slate-100"><div><i class="fa-solid fa-phone w-4 text-slate-400"></i> ${esc(r.phone)}</div><div><i class="fa-solid fa-envelope w-4 text-slate-400"></i> ${esc(r.email)}</div></div>`
        : `<div class="text-[11px] text-slate-400 pt-3 border-t border-slate-100"><i class="fa-solid fa-lock w-4"></i> Phone and email are visible to employers</div>`;
      const chips = String(r.skills).split(',').slice(0, 4).map(k => `<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold">${esc(k.trim())}</span>`).join('');

      const tones = [['#1d4ed8','#38bdf8'],['#be123c','#fb7185'],['#047857','#34d399'],['#6d28d9','#a78bfa'],['#b45309','#fbbf24'],['#0e7490','#22d3ee']];
      const [c1, c2] = tones[[...String(r.category)].reduce((n, ch) => n + ch.charCodeAt(0), 0) % tones.length];
      const cat = String(r.category).toLowerCase();
      const icon = ([['engineer','fa-compass-drafting'],['market','fa-bullhorn'],['admin','fa-concierge-bell'],['hospital','fa-concierge-bell'],['sport','fa-person-running'],['tech','fa-laptop-code'],['garment','fa-shirt'],['manufact','fa-industry'],['financ','fa-coins'],['educat','fa-graduation-cap'],['health','fa-heart-pulse'],['construct','fa-helmet-safety']].find(x => cat.includes(x[0])) || [0,'fa-briefcase'])[1];
      const facts = [['Experience', r.years ? r.years + ' yr' : ''], ['Work type', r.workType], ['Salary', r.salary]].filter(x => x[1])
        .map(x => `<div><small>${x[0]}</small><b>${esc(x[1])}</b></div>`).join('');
      const bm = isBookmarked(r.id);

      return `
        <article id="talent-${r.id}" class="tc ${sel ? 'tc-sel' : ''}" style="--c1:${c1};--c2:${c2}">
          <div class="tc-cover">
            <i class="fa-solid ${icon} tc-mark" aria-hidden="true"></i>
            <span class="tc-cat">${esc(r.category)}</span>
            <button type="button" onclick="openShare('talent', '${r.id}')" class="tc-bm" style="right:${isSeeker() ? 12 : 54}px" title="Share profile" aria-label="Share profile"><i class="fa-solid fa-share-nodes"></i></button>
            ${isSeeker() ? '' : `<button type="button" onclick="toggleBookmarkResume('${r.id}')" class="tc-bm ${bm ? 'on' : ''}" aria-label="Bookmark profile" aria-pressed="${bm}"><i class="${bm ? 'fa-solid' : 'fa-regular'} fa-bookmark"></i></button>`}
          </div>
          <div class="tc-body">
            <div class="tc-photo"><img src="${applicantPhotoSrc(r)}" alt="${esc(applicantName(r))}" class="tc-big" /></div>
            <div class="text-center">
              <h3 class="tc-name font-display">${esc(applicantName(r))}</h3>
              <div class="tc-head" title="${esc(r.headline)}">${esc(r.headline)}</div>
              <div class="tc-loc"><i class="fa-solid fa-location-dot"></i> ${esc(r.location)}</div>
            </div>
            <div class="tc-mutual"><img src="${jobSeekerPhotoSrc(r)}" alt="${esc(userNameOf(r))}" title="Job seeker account" class="tc-small" /><span><b class="text-slate-700">${esc(userNameOf(r))}</b> • ${r.years ? esc(r.years) + ' yr experience' : 'open to work'}${r.languages ? ' • ' + esc(r.languages) : ''}</span></div>
            <div class="flex flex-wrap justify-center gap-1.5 empty:hidden">${matchBadge(r)}</div>
            ${facts ? `<div class="tc-facts">${facts}</div>` : ''}
            <p class="tc-summary text-xs text-slate-600 leading-relaxed line-clamp-2">${esc(r.summary)}</p>
            <div class="flex flex-wrap justify-center gap-1.5 h-[22px] overflow-hidden" title="${esc(r.skills)}">${chips}</div>
            <div class="tc-meta text-[11px] text-slate-500 space-y-1">
              <div><i class="fa-solid fa-language w-4 text-slate-400"></i> ${esc(r.languages)}</div>
              ${r.updatedAt ? `<div><i class="fa-regular fa-clock w-4 text-slate-400"></i> ${updatedLabel(r)}</div>` : ''}
              ${(r.attachments || []).length ? `<div><i class="fa-solid fa-paperclip w-4 text-slate-400"></i> ${r.attachments.some(a => a.kind === 'CV') ? 'CV' : 'File'} attached${r.attachments.length > 1 ? ' +' + (r.attachments.length - 1) + ' more' : ''}</div>` : ''}
            </div>
            <div class="mt-auto space-y-3">
              ${contact}
              <div class="tc-actions">${isEmployer() ? `<button onclick="viewResumeDetails('${r.id}')" class="px-3 py-2 rounded-xl text-xs font-bold bg-cwNavy hover:bg-slate-800 text-white"><i class="fa-solid fa-id-card"></i> View details</button>` : ''}${action}${isEmployer() ? `<button onclick="startChatWithResume('${r.id}')" class="px-3 py-2 rounded-xl text-xs font-bold border border-cwBlue text-cwBlue hover:bg-cwBlueLight"><i class="fa-solid fa-comments"></i> Message</button>` : ''}</div>
            </div>
          </div>
        </article>`;
    }

    function renderEmpStrip() {
      const el = document.getElementById('emp-free-strip'); if (!el) return;
      const on = isEmployer();
      el.classList.toggle('hidden', !on); if (!on) return;
      const n = freeUnlocksLeft(), kh = currentLang === 'kh';
      el.innerHTML = n > 0
        ? `<div class="flex flex-wrap items-center gap-3 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3"><i class="fa-solid fa-gift text-emerald-600 text-lg"></i><div class="text-xs sm:text-sm text-slate-700 flex-1 min-w-[220px]">${kh ? `អ្នកមានប្រវត្តិរូបឥតគិតថ្លៃ <b class="text-emerald-700">${n}</b> ទៀត។ ចុច «ដោះសោប្រវត្តិរូប» លើបេក្ខជនដែលអ្នកចាប់អារម្មណ៍។` : `You have <b class="text-emerald-700">${n} free resume unlock${n === 1 ? '' : 's'}</b> left. Press <b>Unlock resume</b> on any candidate you are interested in.`}</div><span class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold">${n} / ${FREE_EMPLOYER_RESUMES} FREE</span></div>`
        : `<div class="flex items-center gap-3 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs sm:text-sm text-slate-700"><i class="fa-solid fa-qrcode text-amber-600 text-lg"></i><span>${kh ? 'ប្រវត្តិរូបឥតគិតថ្លៃរបស់អ្នកអស់ហើយ។ ដោះសោប្រវត្តិរូបបន្ទាប់ដោយបង់តាម KHQR។' : 'Your free unlocks are used up. Unlock more resumes by paying with KHQR.'}</span></div>`;
    }

    function renderTalentBoard() {
      const grid = document.getElementById('talent-grid');
      if (!grid) return;
      renderEmpStrip();
      renderRecommendations();
      updateSectorCounts();
      const q = (document.getElementById('talent-search').value || '').toLowerCase();
      const cat = document.getElementById('talent-cat').value;
      if (!isEmployer()) bookmarkOnly = false;
      const bmBox = document.getElementById('talent-bm-filter');
      if (bmBox) {
        bmBox.classList.toggle('hidden', !isEmployer());
        if (isEmployer()) bmBox.innerHTML = `<button type=\"button\" onclick=\"toggleBookmarkFilter()\" aria-pressed=\"${bookmarkOnly}\" class=\"inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition ${bookmarkOnly ? 'bg-amber-500 border-amber-500 text-white' : 'bg-white border-slate-300 text-slate-700 hover:border-amber-400 hover:text-amber-600'}\"><i class=\"${bookmarkOnly ? 'fa-solid' : 'fa-regular'} fa-bookmark\"></i> Bookmarked profiles <span class=\"px-1.5 py-0.5 rounded-md text-[11px] ${bookmarkOnly ? 'bg-white/25' : 'bg-slate-100 text-slate-600'}\">${myBookmarkCount()}</span></button>`;
      }
      const list = resumes.filter(r => r.published && (cat === 'ALL' || r.category === cat) && (!bookmarkOnly || isBookmarked(r.id)) &&
        `${applicantName(r)} ${r.ownerName} ${r.headline} ${r.skills} ${r.languages}`.toLowerCase().includes(q)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

      const b = 'px-4 py-2.5 rounded-xl text-xs font-bold transition ';
      document.getElementById('talent-cta').innerHTML = !currentUser
        ? `<button onclick="openAuthModal('register','seeker')" class="${b}bg-cwBlue hover:bg-cwBlueDark text-white">Create an account to publish your resume</button>
           <button onclick="openAuthModal('register','employer')" class="${b}bg-cwRed hover:bg-cwRedDark text-white">Create an employer account to hire</button>`
        : isSeeker()
          ? `<button onclick="openResumeModal()" class="${b}bg-cwBlue hover:bg-cwBlueDark text-white"><i class="fa-solid fa-plus"></i> New resume</button>
             <button onclick="triggerResumeImport()" class="${b}bg-cwNavy text-white"><i class="fa-solid fa-file-import"></i> Import resume files</button>
             <button onclick="openApplicationsDrawer()" class="${b}bg-cwBlueLight text-cwBlue">Manage my resumes</button>`
          : `<span class="${b}bg-emerald-50 text-emerald-700 border border-emerald-200">${selections.filter(s => s.employerId === currentUser.id).length} selected for hiring</span>
             <a href="#ats-employer" class="${b}bg-cwNavy text-white">Open hiring pipeline</a>`;

      const talentTotal = list.length, talentShown = limitItems('talent', list);
      syncLimitUI('talent', talentTotal, talentShown.length);
      grid.innerHTML = list.length ? talentShown.map(talentCard).join('')
        : `<div class="col-span-full p-10 text-center rounded-2xl border border-dashed border-slate-300 text-sm text-slate-500">${bookmarkOnly ? 'No bookmarked profiles match. Tap the bookmark icon on a profile to save it here.' : 'No published resumes match your search. Clear the filters or check back soon.'}</div>`;
    }

    const selectionBusy = new Set();
    function refreshOpenResumeDetail(id) {
      const m = document.getElementById('resume-detail-modal');
      if (m && !m.classList.contains('hidden') && typeof viewResumeDetails === 'function') viewResumeDetails(id);
    }

    async function toggleSelectResume(id) {
      if (!isEmployer()) { openAuthModal('login', 'employer'); return; }
      const r = resumes.find(x => x.id === id);
      if (!r || r.status === 'Hired') return;
      if (selectionBusy.has(id)) return;
      const existing = mySelection(id);
      if (!existing && !hasPurchased(r)) { openPayModal(id); return; }
      const bridge = window.cwErdBridge;
      if (bridge && bridge.isApiResumeId(id)) {
        selectionBusy.add(id);
        try {
          const result = await bridge.toggleSelection({
            resumeId: id,
            selectionId: existing ? existing.id : null,
            score: existing ? null : Math.floor(85 + Math.random() * 14),
          });
          if (result && result.outcome === 'needs-unlock') { openPayModal(id); return; }
          if (!result || result.outcome === 'error') {
            showToast((result && result.message) || 'Could not update your hiring list');
            return;
          }
          await bridge.syncSelections();
          showToast(result.outcome === 'selected'
            ? `${applicantName(r)} selected. Added to your hiring pipeline.`
            : `Removed ${applicantName(r)} from your hiring list`);
          refreshTalentViews();
          refreshOpenResumeDetail(id);
        } catch (err) {
          showToast(bridge.errorMessage ? bridge.errorMessage(err) : 'Could not update your hiring list');
        } finally {
          selectionBusy.delete(id);
        }
        return;
      }
      if (existing) {
        selections = selections.filter(s => s !== existing);
        atsCandidates = atsCandidates.filter(c => c.resumeId !== id || c.stage === 'Hired');
        showToast(`Removed ${applicantName(r)} from your hiring list`);
      } else {
        const score = Math.floor(85 + Math.random() * 14);
        selections.push({ id: `S-${Date.now()}`, resumeId: id, employerId: currentUser.id, company: currentUser.company, status: 'Selected', date: new Date().toISOString() });
        atsCandidates.unshift({ id: `C-${Date.now()}`, name: applicantName(r), role: r.headline, stage: 'Applied', score, tag: 'Talent Board', resumeId: id, company: currentUser.company, employerId: currentUser.id });
        showToast(`${applicantName(r)} selected. Added to your hiring pipeline.`);
      }
      saveResumes();
      saveToStorage(STORAGE_KEYS.ATS, atsCandidates);
      renderAtsPipeline();
      refreshTalentViews();
      refreshOpenResumeDetail(id);
    }

    function syncHireFromPipeline(c) {
      if (!c.resumeId || c.stage !== 'Hired') return;
      const r = resumes.find(x => x.id === c.resumeId);
      if (r) { r.status = 'Hired'; r.hiredBy = isEmployer() ? currentUser.company : 'Clickworker Co., Ltd.'; }
      const s = selections.find(x => x.resumeId === c.resumeId);
      if (s) {
        s.status = 'Hired';
        const bridge = window.cwErdBridge;
        if (bridge && bridge.isApiResumeId(c.resumeId) && s.id) {
          bridge.hireSelection(s.id).then(result => {
            if (result && result.outcome === 'needs-unlock') showToast(result.message || 'Unlock this resume before marking it hired.');
            else if (result && result.outcome === 'error') showToast(result.message || 'Could not mark this candidate as hired.');
            else if (bridge.syncSelections) bridge.syncSelections().catch(() => {});
          }).catch(() => showToast('Could not mark this candidate as hired.'));
        }
      }
      saveResumes();
      refreshTalentViews();
    }

    // ---- Job Seeker: multiple resumes ----
    function myResumesHtml() {
      if (!isSeeker()) return '';
      const mine = resumes.filter(r => r.ownerId === currentUser.id);
      const rows = mine.map(r => {
        const n = selections.filter(s => s.resumeId === r.id).length;
        const badge = r.status === 'Hired' ? ['bg-emerald-50 text-emerald-700', 'Hired'] : r.published ? ['bg-cwBlueLight text-cwBlue', 'Published'] : r.approval === 'pending' ? ['bg-amber-100 text-amber-800', 'Waiting for Admin'] : r.approval === 'rejected' ? ['bg-red-100 text-red-700', 'Rejected'] : ['bg-slate-100 text-slate-600', 'Private draft'];
        return `
          <div class="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
            <div class="flex items-start justify-between gap-2">
              ${avatarHtml(r, 'w-10 h-10', 'text-xs', 'bg-cwBlue')}
              <div class="min-w-0 flex-1">
                <h4 class="font-display font-bold text-sm text-cwNavy">${esc(r.headline)}</h4>
                <p class="text-xs text-slate-500">${esc(r.category)} • ${esc(r.workType)}</p>
                ${r.source ? `<p class="text-[11px] text-slate-400 mt-0.5"><i class="fa-solid fa-file-import"></i> Imported from ${esc(r.source)}. Review before publishing.</p>` : ''}
                ${r.updatedAt ? `<p class="text-[11px] text-slate-400 mt-0.5"><i class="fa-regular fa-clock"></i> ${updatedLabel(r)}</p>` : ''}
                ${!r.published && r.approval === 'pending' ? '<p class="text-[11px] text-amber-700 font-semibold mt-0.5"><i class="fa-solid fa-hourglass-half"></i> Publishing request sent. Admin will review it before it goes live.</p>' : ''}
                ${!r.published && r.approval === 'rejected' ? `<p class="text-[11px] text-red-600 font-semibold mt-0.5"><i class="fa-solid fa-circle-xmark"></i> Admin did not approve this resume${r.reviewNote ? ': ' + esc(r.reviewNote) : ''}. Edit it, then request publishing again.</p>` : ''}
              </div>
              <span class="px-2.5 py-1 rounded-lg text-[11px] font-extrabold shrink-0 ${badge[0]}">${badge[1]}</span>
            </div>
            ${n ? `<div class="text-xs font-semibold text-emerald-700"><i class="fa-solid fa-user-check"></i> Selected by ${n} employer${n > 1 ? 's' : ''}</div>` : ''}
            ${resumePipelineHtml(r)}
            <div class="flex flex-wrap gap-2 pt-2 border-t border-slate-100 text-[11px] font-bold">
              <button onclick="closeApplicationsDrawer(); openResumeModal('${r.id}')" class="px-2.5 py-1.5 rounded-lg bg-cwBlueLight text-cwBlue">Edit</button>
              ${r.status === 'Hired' ? '' : `<button onclick="toggleResumePublish('${r.id}')" class="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700">${publishBtnLabel(r)}</button>`}
              ${r.status === 'Hired' ? '' : `<button onclick="deleteResume('${r.id}')" class="px-2.5 py-1.5 rounded-lg text-cwRed hover:bg-cwRedLight">Delete</button>`}
            </div>
          </div>`;
      }).join('');
      return `
        <div class="space-y-2.5">
          <div class="flex items-center justify-between">
            <div class="text-xs font-extrabold uppercase tracking-wider text-slate-500">My resumes (${mine.length})</div>
            <div class="flex gap-1.5">
              <button onclick="triggerResumeImport()" class="px-3 py-1.5 rounded-lg bg-cwNavy text-white text-[11px] font-bold"><i class="fa-solid fa-file-import"></i> Import files</button>
              <button onclick="closeApplicationsDrawer(); openResumeModal()" class="px-3 py-1.5 rounded-lg bg-cwBlue text-white text-[11px] font-bold">+ New</button>
            </div>
          </div>
          ${rows || '<div class="p-4 rounded-2xl border border-dashed border-slate-300 text-xs text-slate-500">You have no resumes yet. Create one, or import PDF, DOCX or TXT files to fill the format automatically.</div>'}
        </div>`;
    }

    function openResumeModal(id = null) {
      if (!currentUser) { openAuthModal('register', 'seeker'); return; }
      if (!isSeeker() && !(currentUser.role === 'admin' && id)) { showToast('Resumes are created with a Job Seeker or Freelancer account'); return; }
      editingResumeId = id;
      const r = id ? resumes.find(x => x.id === id) : null;
      const set = (k, v) => { document.getElementById('rs-' + k).value = v ?? ''; };
      set('applicant', r ? (r.applicantName || r.ownerName) : '');
      set('headline', r ? r.headline : '');
      set('category', r ? r.category : '');
      set('type', r ? r.workType : '');
      set('salary', r ? r.salary : '');
      set('location', r ? r.location : '');
      set('years', r ? r.years : '');
      set('skills', r ? r.skills : '');
      set('langs', r ? r.languages : '');
      set('summary', r ? r.summary : '');
      set('background', r ? r.background : '');
      document.getElementById('rs-publish').checked = r ? (r.published || r.approval === 'pending') : true;
      resumePhotoDraft = r ? (r.photo || '') : '';
      renderPhotoPreview();
      resumeFilesDraft = r ? (r.attachments || []).map(a => ({ ...a })) : [];
      resumeFilesOriginal = resumeFilesDraft.map(a => a.id);
      pendingFiles.clear();
      renderResumeFiles();
      fillStructured(r);
      if (window.cwResumeForm && window.cwResumeForm.load) {
        window.cwResumeForm.load(r ? { ...r, provinces: r.provinces || [], coverUrl: r.coverUrl || null, references: r.references || [], cvTemplate: r.cvTemplate || 'slate' } : null);
      }
      const __cb = document.getElementById('rs-publish'); __cb.disabled = false; setTimeout(rsUpdateComplete, 0);
      document.getElementById('resume-modal-title').textContent = r ? 'Edit resume' : 'New resume';
      const m = document.getElementById('resume-modal');
      m.classList.remove('hidden');
      m.classList.add('flex');
    }

    function closeResumeModal() {
      const m = document.getElementById('resume-modal');
      m.classList.add('hidden');
      m.classList.remove('flex');
    }

    async function submitResume(e) {
      e.preventDefault();
      const formBridge = window.cwResumeForm;
      if (formBridge && formBridge.validate && !formBridge.validate()) return;
      const v = k => document.getElementById('rs-' + k).value.trim();
      const collected = formBridge && formBridge.collect ? formBridge.collect() : { provinces: [], coverUrl: null, references: [], cvTemplate: 'slate' };
      const data = {
        applicantName: v('applicant') || currentUser.name, headline: v('headline'), category: v('category'), workType: v('type'), salary: v('salary'),
        location: v('location'), years: v('years'), skills: v('skills'), languages: v('langs'),
        summary: v('summary'), background: v('background'), photo: resumePhotoDraft,
        ...structured(),
        provinces: collected.provinces || [],
        coverUrl: collected.coverUrl || null,
        references: collected.references || [],
        cvTemplate: collected.cvTemplate || 'slate',
        attachments: resumeFilesDraft.map(({ id, name, type, size, kind, generated, serverFile }) => ({
          id, name, type, size, kind,
          ...(generated ? { generated } : {}),
          ...(serverFile ? { serverFile: true } : {})
        }))
      };
      data.phone = data.phone || currentUser.phone || '';
      data.email = document.getElementById('rs-email').value.trim() || (editingResumeId && (resumes.find(x => x.id === editingResumeId) || {}).email) || currentUser.email || '';
      const wantPublish = document.getElementById('rs-publish').checked;

      const bridge = window.cwResumeBridge;
      if (bridge && bridge.saveResume) {
        const pending = [];
        const removed = [];
        const current = editingResumeId ? resumes.find(x => x.id === editingResumeId) : null;
        for (const f of resumeFilesDraft) {
          if (f.serverFile) continue;
          let blob = pendingFiles.get(f.id);
          if (!blob) { try { blob = await idbGet(f.id); } catch (err) { blob = null; } }
          if (!blob) continue;
          const type = f.type || blob.type || 'application/octet-stream';
          pending.push({ id: f.id, name: f.name, type, size: blob.size || f.size || 0, kind: f.kind || 'Other', file: new File([blob], f.name, { type }) });
        }
        if (current) {
          (resumeFilesOriginal || []).forEach(id => {
            if (!resumeFilesDraft.some(f => f.id === id) && (current.attachments || []).some(a => a.id === id && a.serverFile)) removed.push(id);
          });
        }
        let result;
        try {
          result = await bridge.saveResume({
            apiId: editingResumeId && bridge.isApiResumeId(editingResumeId) ? editingResumeId : null,
            legacy: data,
            submit: wantPublish,
            files: pending,
            removeFileIds: removed,
            role: currentUser.role
          });
        } catch (err) {
          showToast(bridge.errorMessage ? bridge.errorMessage(err) : ((err && err.message) || 'Could not save the resume'));
          return;
        }
        try { await persistResumeFiles(); } catch (err) { /* local cache is optional once files are uploaded */ }
        const mapped = result.legacy || {};
        const oldId = editingResumeId;
        let saved;
        if (editingResumeId) {
          const cur = resumes.find(x => x.id === editingResumeId);
          if (cur) {
            Object.assign(cur, data, mapped, { cvTemplate: data.cvTemplate });
            if (oldId && mapped.id && oldId !== mapped.id) {
              cur.id = mapped.id;
              selections.forEach(sel => { if (sel.resumeId === oldId) sel.resumeId = mapped.id; });
              atsCandidates.forEach(c => { if (c.resumeId === oldId) c.resumeId = mapped.id; });
              saveToStorage(STORAGE_KEYS.ATS, atsCandidates);
            }
            saved = cur;
          } else {
            saved = { id: mapped.id, ownerId: currentUser.id, ownerName: currentUser.name, status: 'Available', ...data, ...mapped, cvTemplate: data.cvTemplate };
            resumes.unshift(saved);
          }
        } else {
          saved = { id: mapped.id, ownerId: currentUser.id, ownerName: currentUser.name, status: 'Available', createdAt: mapped.createdAt || Date.now(), ...data, ...mapped, cvTemplate: data.cvTemplate };
          resumes.unshift(saved);
        }
        pendingFiles.clear();
        resumeFilesDraft = [];
        resumeFilesOriginal = [];
        editingResumeId = saved.id;
        saveResumes();
        closeResumeModal();
        refreshTalentViews();
        if (result.uploadErrors && result.uploadErrors.length) {
          showToast(`Saved "${data.headline}", but some files failed: ${result.uploadErrors.join('; ')}`);
        } else if (result.submitError) {
          showToast(`Saved "${data.headline}" as a private draft. ${result.submitError}`);
        } else if (saved.published) {
          showToast(`Saved "${data.headline}" (still live on the Talent Board)`);
        } else if (saved.approval === 'pending') {
          showToast(`Sent "${data.headline}" to Admin for approval. It goes live on the Talent Board once approved`);
        } else {
          showToast(`Saved "${data.headline}" as a private draft`);
        }
        return;
      }

      // Fallback local-only path if the API bridge is unavailable.
      try { await persistResumeFiles(); } catch (err) { showToast('Could not save the attached files in this browser'); return; }
      if (editingResumeId) {
        const cur = resumes.find(x => x.id === editingResumeId), prevPhoto = cur.photo;
        Object.assign(cur, data, { updatedAt: Date.now() });
        if (cur.gen_photo && cur.photo !== prevPhoto) delete cur.gen_photo;
      } else {
        resumes.unshift({ id: `R-${Date.now()}`, ownerId: currentUser.id, ownerName: currentUser.name, phone: currentUser.phone, email: currentUser.email, status: 'Available', createdAt: Date.now(), updatedAt: Date.now(), ...data });
      }
      const saved = editingResumeId ? resumes.find(x => x.id === editingResumeId) : resumes[0];
      let msg;
      if (!wantPublish) {
        saved.published = false; saved.approval = 'none';
        msg = `Saved "${data.headline}" as a private draft`;
      } else if (saved.published) {
        msg = `Saved "${data.headline}" (still live on the Talent Board)`;
      } else if (currentUser.role === 'admin') {
        saved.published = true; saved.approval = 'approved'; saved.reviewedAt = Date.now(); saved.reviewNote = ''; markRewarded(saved);
        msg = `Saved and published "${data.headline}"`;
      } else {
        const cp = resumeCompleteness(saved);
        if (cp.pct < RESUME_MIN_COMPLETE) {
          saved.published = false; saved.approval = 'none';
          msg = `Saved "${data.headline}" as a private draft. It is only ${cp.pct}% complete: fill in at least ${RESUME_MIN_COMPLETE}% to request publishing`;
        } else {
          if (saved.approval !== 'pending') { saved.approval = 'pending'; saved.requestedAt = Date.now(); saved.reviewNote = ''; }
          msg = `Sent "${data.headline}" to Admin for approval. It goes live on the Talent Board once approved`;
        }
      }
      saveResumes();
      closeResumeModal();
      refreshTalentViews();
      showToast(msg);
    }

    // A resume earns $0.10 the first time it is made public (never twice, never reversed).
    function markRewarded(r) {
      if (r && r.published && !r.rewarded) { r.rewarded = true; return true; }
      return false;
    }
    function rewardToastSuffix() {
      return currentUser && currentUser.bank ? ` • +$${RESUME_REWARD.toFixed(2)} earned` : ` • +$${RESUME_REWARD.toFixed(2)} earned — add a bank account in My Portal to get paid`;
    }

    function toggleResumePublish(id) {
      const r = resumes.find(x => x.id === id);
      if (!r) return;
      let msg;
      if (r.published) { r.published = false; r.approval = 'none'; msg = `Unpublished "${r.headline}"`; }
      else if (r.approval === 'pending') { delete r.scheduledAt; r.approval = 'none'; msg = `Publishing request cancelled for "${r.headline}"`; }
      else {
        const cp = resumeCompleteness(r);
        if (currentUser.role !== 'admin' && cp.pct < RESUME_MIN_COMPLETE) { showToast(`This resume is only ${cp.pct}% complete. Fill in at least ${RESUME_MIN_COMPLETE}% (missing: ${cp.missing.slice(0, 4).join(', ')}) to request publishing`); return; }
        r.approval = 'pending'; r.requestedAt = Date.now(); r.reviewNote = ''; msg = `Request sent to Admin. "${r.headline}" goes live once approved`;
      }
      r.updatedAt = Date.now();
      saveResumes();
      refreshTalentViews();
      showToast(msg);
      updateApplicationsUI();
    }

    function deleteResume(id) {
      const r = resumes.find(x => x.id === id);
      if (!r || !confirm(`Delete the resume "${r.headline}"?`)) return;
      (r.attachments || []).forEach(a => idbDel(a.id).catch(() => {}));
      resumes = resumes.filter(x => x.id !== id);
      selections = selections.filter(s => s.resumeId !== id);
      atsCandidates = atsCandidates.filter(c => c.resumeId !== id);
      saveResumes();
      saveToStorage(STORAGE_KEYS.ATS, atsCandidates);
      renderAtsPipeline();
      refreshTalentViews();
      showToast(`Deleted "${r.headline}"`);
    }


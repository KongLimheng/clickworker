    // ---- Profile modal: bookmark + previous/next similar applicant ----
    let rdNav = null;   // { ids: [current, ...most similar first], idx }
    function rdSimilarIds(id) {
      const base = resumes.find(x => x.id === id); if (!base) return [];
      const toks = r => new Set(String(r.skills || '').toLowerCase().split(/[,;\n]/).map(x => x.trim()).filter(Boolean));
      const bs = toks(base), by = parseFloat(base.years) || 0;
      return resumes.filter(x => x.published && x.id !== id).map(x => {
        let sc = 0;
        if (x.category && x.category === base.category) sc += 50;
        toks(x).forEach(t => { if (bs.has(t)) sc += 4; });
        if (x.workType && x.workType === base.workType) sc += 2;
        if (x.location && x.location === base.location) sc += 2;
        if (by && x.years) sc += Math.max(0, 3 - Math.abs((parseFloat(x.years) || 0) - by) / 3);
        return { id: x.id, sc };
      }).filter(o => o.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 12).map(o => o.id);
    }
    const rdIsAdmin = () => !!(currentUser && currentUser.role === 'admin');
    function rdActBtns(r, b, sz) {
      const edit = `<button onclick="rdEdit('${r.id}')" class="${b}bg-cwBlue hover:bg-cwBlueDark text-white ${sz}"><i class="fa-solid fa-pen"></i> Edit resume</button>`;
      if (!rdIsAdmin()) return edit;
      const pend = !r.published && r.approval === 'pending';
      return (pend ? `<button onclick="rdAdmin('reject','${r.id}')" class="${b}bg-red-50 hover:bg-red-100 text-red-700 ${sz}"><i class="fa-solid fa-xmark"></i> Reject</button><button onclick="rdAdmin('approve','${r.id}')" class="${b}bg-emerald-600 hover:bg-emerald-700 text-white ${sz}"><i class="fa-solid fa-check"></i> Approve</button>` : '') + edit;
    }
    // Admin: approve / reject from the profile, then move on to the next pending resume
    function rdAdmin(act, id) {
      const r = resumes.find(x => x.id === id); if (!r) return;
      const before = r.approval + '|' + r.published, t = rdStepTarget(1);
      DASH[act](id);
      const r2 = resumes.find(x => x.id === id);
      if (!r2 || r2.approval + '|' + r2.published === before) return;   // rejection was cancelled
      if (rdNav) rdNav.ids = rdNav.ids.filter(x => x !== id);
      if (t && t.id !== id) viewResumeDetails(t.id); else closeResumeDetails();
    }
    const rdIsOwner = r => !!(currentUser && r && r.ownerId === currentUser.id);
    const rdLabel = r => (rdNav && rdNav.own) ? (applicantName(r) + ' · ' + (r.headline || '')) : applicantName(r);
    function rdEnsureNav(id) {
      const base = resumes.find(x => x.id === id), own = rdIsOwner(base) || rdIsAdmin();
      if (rdNav && !!rdNav.own === own && rdNav.ids.includes(id)) rdNav.idx = rdNav.ids.indexOf(id);
      else if (own && rdIsAdmin()) { const pend = pendingApprovals().map(x => x.id), ids = pend.includes(id) ? pend : resumes.map(x => x.id); rdNav = { ids, idx: Math.max(0, ids.indexOf(id)), own: true }; }
      else if (own) { let ids = (window.__myResumeIds || []).filter(i => resumes.some(x => x.id === i && x.ownerId === currentUser.id)); if (!ids.includes(id)) ids = resumes.filter(x => x.ownerId === currentUser.id).map(x => x.id); rdNav = { ids, idx: Math.max(0, ids.indexOf(id)), own: true }; }
      else rdNav = { ids: [id, ...rdSimilarIds(id)], idx: 0 };
      rdUpdateSide();
    }
    function rdEdit(id) { closeResumeDetails(); try { DASH.close(); } catch (e) {} openResumeModal(id); }
    function rdStepTarget(step) {
      if (!rdNav || rdNav.ids.length < 2) return null;
      const n = rdNav.ids.length;
      for (let k = 1; k <= n; k++) {
        const id = rdNav.ids[((rdNav.idx + step * k) % n + n) % n];
        const r = resumes.find(x => x.id === id && (x.published || rdNav.own));
        if (r && id !== rdNav.ids[rdNav.idx]) return r;
      }
      return null;
    }
    function rdGo(step) { const t = rdStepTarget(step); if (t) viewResumeDetails(t.id); }
    function rdUpdateSide() {
      const pv = document.getElementById('rd-prev'), nx = document.getElementById('rd-next');
      if (!pv || !nx) return;
      const on = !!(rdNav && rdNav.ids.length > 1);
      pv.classList.toggle('on', on); nx.classList.toggle('on', on);
      if (on) {
        const a = rdStepTarget(-1), b = rdStepTarget(1);
        const w = rdNav.own ? 'resume' : 'similar applicant';
        pv.title = pv.ariaLabel = a ? 'Previous: ' + rdLabel(a) : 'Previous ' + w;
        nx.title = nx.ariaLabel = b ? 'Next: ' + rdLabel(b) : 'Next ' + w;
      }
    }
    function rdNavBar() {
      if (!rdNav || rdNav.ids.length < 2) return '';
      const b = 'flex-1 sm:flex-none px-3.5 py-2.5 rounded-xl text-sm font-bold border border-slate-300 text-slate-700 hover:bg-slate-50 transition whitespace-nowrap';
      return `<div class="col-span-2 sm:col-span-1 sm:mr-auto flex items-center gap-2 xl:hidden">
          <button type="button" onclick="rdGo(-1)" class="${b}" aria-label="Previous similar applicant"><i class="fa-solid fa-chevron-left mr-1"></i> Prev</button>
          <span class="text-xs font-bold text-slate-500 px-1 whitespace-nowrap">${rdNav.idx + 1} / ${rdNav.ids.length}</span>
          <button type="button" onclick="rdGo(1)" class="${b}" aria-label="Next similar applicant">Next <i class="fa-solid fa-chevron-right ml-1"></i></button>
        </div>`;
    }
    function rdBmBtn(id) {
      if (!isEmployer()) return '';
      const on = isBookmarked(id);
      return `<button type="button" data-rd-bm="${id}" onclick="rdToggleBookmark('${id}')" aria-pressed="${on}" title="${on ? 'Remove bookmark' : 'Bookmark this profile'}" aria-label="Bookmark profile" class="w-10 h-10 rounded-xl flex items-center justify-center transition ${on ? 'bg-amber-400 hover:bg-amber-500 text-white' : 'bg-white/15 hover:bg-white/30 text-white'}"><i class="${on ? 'fa-solid' : 'fa-regular'} fa-bookmark"></i></button>`;
    }
    function rdToggleBookmark(id) {
      toggleBookmarkResume(id);
      document.querySelectorAll('[data-rd-bm]').forEach(b => {
        const t = document.createElement('div'); t.innerHTML = rdBmBtn(b.dataset.rdBm); b.replaceWith(t.firstElementChild);
      });
    }
    document.addEventListener('keydown', e => {
      const m = document.getElementById('resume-detail-modal'), pay = document.getElementById('pay-modal');
      if (!m || m.classList.contains('hidden') || (pay && !pay.classList.contains('hidden'))) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || '')) || e.target.isContentEditable) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); rdGo(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); rdGo(1); }
    });

    function pfGo(k) {
      const el = document.getElementById('pf-' + k), box = document.getElementById('pf-scroll');
      if (el && box) box.scrollTo({ top: Math.max(0, box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top - 56), behavior: 'smooth' });
    }

    function closeResumeDetails() {
      rdNav = null; rdUpdateSide();
      const m = document.getElementById('resume-detail-modal');
      m.classList.add('hidden');
      m.classList.remove('flex');
    }


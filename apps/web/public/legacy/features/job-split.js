(function () {
  const $ = id => document.getElementById(id);
  let sel = null, detail = false;
  const logoOf = j => { const own = String(j.company).trim().toLowerCase().startsWith('clickworker'); return employerLogoFor(j) || (own ? ($('nav-logo') || {}).src || '' : ''); };
  const tile = (j, cls) => { const l = logoOf(j), ini = String(j.company).replace(/\(.*?\)|Co\.,?|Ltd\.?|&/gi, ' ').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    return l ? `<img src="${l}" alt="" class="${cls} object-contain bg-white rounded-lg border border-slate-200 p-1">` : `<span class="${cls} rounded-lg bg-cwNavy text-white font-extrabold flex items-center justify-center text-sm">${esc(ini)}</span>`; };
  const posted = j => { const t = jobPostedAt(j); if (!t) return ''; const d = Math.floor((Date.now() - t) / DAY_MS); return d <= 0 ? 'Today' : d === 1 ? '1 day ago' : d < 30 ? d + ' days ago' : '1 month ago'; };
  let base = null;   // job whose "See more" opened the panel
  const STOP = new Set(['khmer','english','chinese','and','the','with','for','senior','junior','assistant']);
  const words = t => String(t).toLowerCase().replace(/\(.*?\)/g, ' ').split(/[^a-z]+/).filter(w => w.length > 2 && !STOP.has(w));
  const similarity = (a, b) => {
    let sc = 0;
    if (a.category === b.category) sc += 5;
    const wa = new Set(words(a.title)); words(b.title).forEach(w => { if (wa.has(w)) sc += 3; });
    if (a.type === b.type) sc += 1;
    if (a.location === b.location) sc += 1;
    if (a.company === b.company) sc += 1;
    return sc;
  };
  // the opened job first, then the live jobs most like it
  const list = () => {
    const all = jobsData.filter(jobIsLive), b = all.find(x => x.id === base) || all[0];
    if (!b) return [];
    const sim = all.filter(x => x.id !== b.id).map(x => ({ x, sc: similarity(b, x) })).filter(o => o.sc >= 3).sort((m, n) => n.sc - m.sc).map(o => o.x);
    return [b, ...sim];
  };
  const chip = t => `<span class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-slate-400 text-sm font-semibold text-slate-700"><i class="fa-solid fa-check text-xs"></i>${esc(t)}</span>`;

  function render() {
    const L = list(), j = L.find(x => x.id === sel) || L[0]; if (!j) return; sel = j.id;
    const isSaved = savedJobIds.includes(j.id), p = posted(j);
    const mine = currentUser && currentUser.role === 'seeker' ? resumes.filter(r => r.ownerId === currentUser.id) : null;
    const match = !currentUser || currentUser.role !== 'seeker'
      ? `<div class="text-sm text-slate-600">Log in as a Job Seeker and publish a resume to see how well your profile matches this job.</div>`
      : mine.some(r => r.category === j.category)
        ? `<div class="font-display font-extrabold text-xl text-cwNavy">Your profile and resume <span class="text-emerald-600">match</span> the required qualifications well</div>`
        : `<div class="font-display font-bold text-lg text-cwNavy">Create a <span class="text-cwBlue">${esc(j.category)}</span> resume to see your match</div>`;
    const rows = L.map(x => `<div onclick="selectJobSplit(${x.id})" class="flex gap-3 p-4 cursor-pointer border-b border-slate-200 ${x.id === sel ? 'bg-slate-100 border-l-4 border-l-cwBlue' : 'bg-white hover:bg-slate-50'}">
        ${tile(x, 'w-12 h-12 shrink-0')}
        <div class="min-w-0"><div class="font-bold text-cwBlue leading-snug">${esc(x.title)}</div><div class="text-sm text-slate-800">${esc(x.company)}</div><div class="text-sm text-slate-500">${esc(x.location)} (${esc(x.type)})</div>
          <div class="flex items-center gap-1.5 text-xs text-slate-500 mt-1"><i class="fa-solid fa-circle-check text-emerald-600"></i>Actively reviewing applicants</div>
          <div class="text-xs text-slate-500 mt-0.5">${p ? esc(p) + ' · ' : ''}<span class="text-cwBlue font-bold"><i class="fa-solid fa-bolt"></i> Easy Apply</span></div></div></div>`).join('');
    $('job-split').innerHTML = `
      <div class="bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-3 shrink-0">
        <div class="font-display font-extrabold text-cwNavy"><i class="fa-solid fa-briefcase text-cwBlue mr-2"></i>Similar Jobs</div>
        <button onclick="closeJobSplit()" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"><i class="fa-solid fa-xmark mr-1"></i>Close</button></div>
      <div class="flex-1 min-h-0 grid md:grid-cols-[400px_1fr]">
        <div class="${detail ? 'hidden md:block' : ''} overflow-y-auto bg-white border-r border-slate-200">
          <div class="p-4 border-b border-slate-200"><div class="font-display font-extrabold text-xl text-cwNavy">Jobs similar to ${esc(L[0].title)}</div><div class="text-sm text-slate-500 mt-1">${L.length - 1} similar job${L.length === 2 ? '' : 's'} found</div></div>${rows}${L.length === 1 ? '<div class="p-6 text-sm text-slate-500">No similar jobs right now. Check back soon or browse all jobs.</div>' : ''}</div>
        <div class="${detail ? '' : 'hidden md:block'} overflow-y-auto bg-white"><div class="max-w-3xl p-5 sm:p-8">
          <button onclick="jobSplitBack()" class="md:hidden mb-4 text-sm font-bold text-cwBlue"><i class="fa-solid fa-arrow-left mr-1"></i>All jobs</button>
          <div class="flex items-center justify-between gap-3"><button type="button" onclick="openCompany(${j.id})" class="flex items-center gap-3 text-left group" title="View company profile">${tile(j, 'w-12 h-12 shrink-0')}<div class="font-semibold text-slate-800 group-hover:text-cwBlue group-hover:underline">${esc(j.company)}</div></button>
            <button onclick="openShare('job','${j.id}')" class="w-10 h-10 rounded-full hover:bg-slate-100 text-slate-500" aria-label="Share"><i class="fa-solid fa-share-nodes"></i></button></div>
          <h2 class="font-display font-extrabold text-2xl sm:text-4xl text-cwNavy mt-5 leading-tight">${esc(j.title)}</h2>
          <div class="text-slate-500 mt-3">${esc(j.location)}${p ? ' · ' + esc(p) : ''} · ${esc(j.posts)}</div>
          <div class="text-slate-700 mt-1">Actively reviewing applicants</div>
          <div class="flex flex-wrap gap-2 mt-5">${chip(j.type)}${chip(j.category)}${j.salary ? chip(j.salary) : ''}</div>
          <div class="flex flex-wrap gap-3 mt-5"><button onclick="openJobModal(${j.id})" class="px-6 py-3 rounded-full bg-cwBlue hover:bg-cwBlueDark text-white font-bold"><i class="fa-solid fa-bolt mr-1.5"></i>Easy Apply</button>
            <button onclick="toggleSaveJob(event, ${j.id}); jobSplitRefresh()" class="px-6 py-3 rounded-full border-2 border-cwBlue text-cwBlue hover:bg-cwBlueLight font-bold">${isSaved ? '<i class="fa-solid fa-bookmark mr-1.5"></i>Saved' : 'Save'}</button></div>
          <div class="mt-6 rounded-2xl border border-slate-200 p-5">${match}</div>
          <div class="mt-6"><h3 class="font-display font-extrabold text-xl text-cwNavy mb-3">About the job</h3>
            <div class="grid sm:grid-cols-2 gap-3 text-sm mb-4"><div class="rounded-xl bg-slate-50 p-3"><div class="text-xs font-bold text-slate-500 uppercase">Salary</div><div class="font-bold text-cwNavy">${esc(j.salary)}</div></div><div class="rounded-xl bg-slate-50 p-3"><div class="text-xs font-bold text-slate-500 uppercase">Schedule</div><div class="font-bold text-cwNavy">${esc(j.schedule || '—')}</div></div></div>
            <div class="text-slate-700 leading-relaxed text-[15px]">${formatJobText(j.description)}</div>
            <div class="flex flex-wrap gap-2 mt-4">${(j.benefits || []).map(b => `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold"><i class="fa-solid fa-circle-check text-emerald-500"></i>${esc(b)}</span>`).join('')}</div></div>
        </div></div></div>`;
  }
  window.jobNavFor = id => {
    const open = !$('job-split').classList.contains('hidden');
    let L = open ? list() : [];
    if (!L.some(x => x.id === id)) { const old = base; base = id; L = list(); base = old; }
    return { list: L, idx: Math.max(0, L.findIndex(x => x.id === id)) };
  };
  window.openJobSplit = id => { base = id; sel = id; detail = true; render(); const el = $('job-split'); el.classList.remove('hidden'); el.classList.add('flex'); document.body.style.overflow = 'hidden'; };
  window.selectJobSplit = id => { sel = id; detail = true; render(); };
  window.closeJobSplit = () => { const el = $('job-split'); el.classList.add('hidden'); el.classList.remove('flex'); document.body.style.overflow = ''; };
  window.jobSplitBack = () => { detail = false; render(); };
  window.jobSplitRefresh = () => setTimeout(render, 0);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('job-split').classList.contains('hidden') && $('job-modal').classList.contains('hidden')) closeJobSplit(); });
})();

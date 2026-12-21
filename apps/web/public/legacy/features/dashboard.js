(function(){
  if (!users.some(u => u.role === 'admin')) { users.unshift({ id:'demo-admin', role:'admin', name:'Clickworker Admin', email:'admin@clickworker.com.kh', password:'admin123' }); saveToStorage(STORAGE_KEYS.USERS, users); }
  const $ = id => document.getElementById(id);
  const D = { rq:'', rcat:'ALL', rMore:false, aq:'', acat:'ALL', aMore:false, sched:'', xq:'', xcat:'ALL', xMore:false, jq:'', jcat:'ALL', jMore:false, aseeker:'', aname:'', asort:'old', tab:'', from:'', to:'', arm:'', prev:'', q:'', role:'', uView:'', uEdit:'', jEdit:'', jReco:'' };
  // Header-row filter state (same style as Publish approvals) for Review history (h), Payout requests (p) and Resume sales (s)
  const FDEF = {
    h: { hq:'', hsort:'new', hseeker:'', hname:'', hdec:'' },
    p: { pq:'', psort:'new', pseeker:'', pbank:'', pkhqr:'', pstatus:'' },
    s: { sq:'', ssort:'new', semp:'', sres:'', sowner:'', stxn:'', sstatus:'' }
  };
  Object.assign(D, FDEF.h, FDEF.p, FDEF.s);
  const money = n => '$' + (+n || 0).toFixed(2);
  // Shared Talent Board style filter: search + category + sector counts. ns 'r' = my resumes, 'a' = publish approvals
  const rMatch = (ns, r, hay) => {
    const q = D[ns + 'q'].trim().toLowerCase(), cat = D[ns + 'cat'];
    if (hay) return (cat === 'ALL' || r.category === cat) && (!q || hay(r).toLowerCase().includes(q));
    return (cat === 'ALL' || r.category === cat) && (!q || [applicantName(r), r.ownerName, r.headline, r.category, r.skills, Array.isArray(r.languages) ? r.languages.join(' ') : r.languages, r.location, r.workType, r.phone, r.email, (r.attachments || []).map(a => a.name).join(' ')].join(' ').toLowerCase().includes(q));
  };
  const rFilterUI = (ns, all, shown, noun, ph) => {
    const cat = D[ns + 'cat'], more = D[ns + 'More'], q = D[ns + 'q'];
    const cnt = {}; all.forEach(r => { cnt[r.category] = (cnt[r.category] || 0) + 1; });
    const secs = [...SECTORS, ...Object.keys(cnt).filter(c => c && !SECTORS.includes(c))].map((c, i) => ({ c, i, n: cnt[c] || 0 })).sort((a, b) => (b.n > 0) - (a.n > 0) || a.i - b.i);
    const chip = (v, label, n, hide) => { const on = cat === v; return `<button type="button" onclick="DASH.fcat('${ns}', this.dataset.cat)" data-cat="${esc(v)}" aria-pressed="${on}" class="sc-btn ${hide ? 'hidden ' : ''}px-3 py-1.5 rounded-xl text-[11px] sm:text-xs transition ${on ? 'bg-cwBlue text-white font-bold' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold'}">${esc(label)}<span class="cnt">${n}</span></button>`; };
    const filtered = q.trim() || cat !== 'ALL' || (ns === 'a' && (D.aseeker || D.aname)), id = `dash-${ns}q`;
    return `<div class="space-y-3 mb-4 no-print">
      <div class="flex flex-wrap items-center justify-between gap-2"><div class="font-display font-extrabold text-sm text-cwNavy"><i class="fa-solid fa-filter text-cwBlue mr-1.5"></i>Filter ${noun}</div>
        <div class="text-[11px] text-slate-500">Showing <b>${shown}</b> of ${all.length} ${noun}${filtered ? ` · <button type="button" onclick="DASH.fclear('${ns}')" class="font-bold text-cwBlue hover:underline">Clear filters</button>` : ''}</div></div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div class="sm:col-span-2 flex gap-2"><input id="${id}" value="${esc(q)}" oninput="DASH.fqLive('${ns}', this.value, event)" oncompositionend="DASH.fq('${ns}', this.value)" onkeydown="if(event.key==='Enter'){DASH.fq('${ns}', this.value)}" placeholder="${esc(ph || 'Search name, role, skill, phone or language...')}" class="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue" />
          <button type="button" onclick="DASH.fq('${ns}', document.getElementById('${id}').value)" class="px-4 py-2.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold shrink-0"><i class="fa-solid fa-magnifying-glass mr-1.5"></i>Search</button></div>
        <select onchange="DASH.fcat('${ns}', this.value)" aria-label="Category" class="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue"><option value="ALL"${cat === 'ALL' ? ' selected' : ''}>All categories (${all.length})</option>${secs.map(o => `<option value="${esc(o.c)}"${cat === o.c ? ' selected' : ''}>${esc(o.c)} (${o.n})</option>`).join('')}</select>
      </div>
      <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs"><div class="flex flex-wrap items-center gap-2">${chip('ALL', 'All Sectors', all.length, false)}${secs.map((o, i) => chip(o.c, o.c, o.n, i >= SHORT_SECTOR && !more)).join('')}<button type="button" onclick="DASH.fmore('${ns}')" class="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border border-dashed border-cwBlue text-cwBlue hover:bg-cwBlueLight transition">${more ? '<i class="fa-solid fa-chevron-up"></i> Show fewer' : `<i class="fa-solid fa-chevron-down"></i> More sectors (+${Math.max(0, secs.length - SHORT_SECTOR)})`}</button></div></div></div>`;
  };
  const tsOf = x => { if (!x) return null; const t = x.createdAt || x.updatedAt; if (t) return +t; const m = String(x.id || '').match(/(\d{13})/); return m ? +m[1] : null; };
  const inR = x => { if (!D.from && !D.to) return true; const t = tsOf(x); if (!t) return false;
    if (D.from && t < new Date(D.from + 'T00:00:00').getTime()) return false;
    if (D.to && t > new Date(D.to + 'T23:59:59').getTime()) return false; return true; };
  const dstr = x => { const t = tsOf(x); return t ? new Date(t).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }) : '—'; };
  const nameOf = u => !u ? '—' : u.role === 'employer' ? (u.company || u.contactName) : u.name;
  const uById = id => users.find(u => u.id === id);
  const paidP = p => p.status !== 'Refunded' && p.status !== 'Pending' && !p.free && p.amount > 0;
  const rById = id => resumes.find(r => r.id === id);
  const btn = (label, js, cls) => `<button onclick="${js}" class="px-2.5 py-1 rounded-lg text-[11px] font-bold ${cls || 'bg-slate-100 hover:bg-slate-200 text-slate-700'}">${label}</button>`;
  const arm = (key, label, js) => D.arm === key ? btn('Confirm?', js, 'bg-red-600 text-white') : btn(label, `DASH.arm('${key}')`, 'bg-red-50 hover:bg-red-100 text-red-700');
  const badge = s => { const c = { Pending:'bg-amber-100 text-amber-800', Approved:'bg-blue-100 text-blue-800', Paid:'bg-emerald-100 text-emerald-800', Free:'bg-emerald-100 text-emerald-800', Rejected:'bg-red-100 text-red-800', Refunded:'bg-red-100 text-red-800', Suspended:'bg-red-100 text-red-800', Active:'bg-emerald-100 text-emerald-800', Public:'bg-emerald-100 text-emerald-800', Draft:'bg-slate-200 text-slate-700', 'Pending approval':'bg-amber-100 text-amber-800' }[s] || 'bg-slate-100 text-slate-700'; return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold ${c}">${esc(s)}</span>`; };
  const kpi = (l, v, sub, ic) => `<div class="bg-white rounded-2xl border border-slate-200 p-4"><div class="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-slate-500"><span>${l}</span><i class="fa-solid ${ic || 'fa-chart-simple'} text-cwBlue"></i></div><div class="font-display font-extrabold text-2xl text-cwNavy mt-1">${v}</div><div class="text-[11px] text-slate-400 mt-0.5">${sub || ''}</div></div>`;
  const fdate = ts => new Date(ts).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' });
  const jobBadge = j => { const s = jobStatus(j), c = { Live:'bg-emerald-100 text-emerald-800', Unpublished:'bg-slate-200 text-slate-700', Expired:'bg-red-100 text-red-800' }[s]; const d = jobDaysLeft(j);
    return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold ${c}">${s}</span>` + (s === 'Live' && d != null && d <= 5 ? ` <span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800">Expires in ${d}d</span>` : ''); };
  const jobMatches = j => resumes.filter(r => r.published && r.status !== 'Hired').map(r => ({ r, ...matchResume(j, r) })).filter(m => m.score >= 35).sort((a, b) => b.score - a.score);
  let TABLE = { name:'report', cols:[], rows:[] };
  const table = (name, cols, rows, opts) => { TABLE = { name, cols, rows };
    const f = opts && opts.filters, none = `No records${(D.from || D.to) ? ' in this date range (undated sample items only appear in "All time")' : ''}.`;
    if (!rows.length && !f) return `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-400">${none}</div>`;
    const body = rows.length ? rows.map(r => `<tr class="border-t border-slate-100">${r.map(c => `<td class="px-3 py-2.5 align-middle">${c}</td>`).join('')}</tr>`).join('') : `<tr class="border-t border-slate-100"><td colspan="${cols.length}" class="px-3 py-8 text-center text-sm text-slate-400">${none}</td></tr>`;
    return `<div class="bg-white rounded-2xl border border-slate-200 overflow-x-auto"><table class="w-full text-xs"><thead><tr class="bg-slate-50 text-left text-slate-500">${cols.map((c, i) => f && f[i] ? `<th class="px-3 py-2 font-normal normal-case tracking-normal align-middle">${f[i]}</th>` : `<th class="px-3 py-2.5 font-extrabold uppercase tracking-wider text-[10px] whitespace-nowrap">${c}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`; };
  // ---- Shared search + header-row filter style (Publish approvals look) ----
  const HC = 'w-full min-w-[8rem] px-2 py-1.5 rounded-lg border border-slate-300 text-[11px] font-semibold normal-case text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue';
  const HC_TOP = 'px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue';
  const hSort = (key, label, a, b) => `<select onchange="DASH.hf('${key}', this.value)" aria-label="Sort ${label}" class="${HC}"><option value="old"${D[key] === 'old' ? ' selected' : ''}>${label}: ${a || 'Oldest first'}</option><option value="new"${D[key] === 'new' ? ' selected' : ''}>${label}: ${b || 'Newest first'}</option></select>`;
  const hSel = (key, label, opts, allLabel, cls) => `<select onchange="DASH.hf('${key}', this.value)" aria-label="Filter ${label}" class="${cls || HC}"><option value="">${allLabel}</option>${opts.map(([v, t]) => `<option value="${esc(v)}"${D[key] === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const hTxt = (key, ph) => `<input id="dash-hf-${key}" value="${esc(D[key])}" oninput="DASH.hfLive('${key}', this.value, event)" oncompositionend="DASH.hf('${key}', this.value)" placeholder="${ph}" aria-label="${esc(ph)}" class="${HC}" />`;
  const cntOpts = (list, fn) => { const m = {}; list.forEach(x => { const k = fn(x); if (k) m[k] = (m[k] || 0) + 1; }); return Object.entries(m).map(([n, c]) => [n, `${n} (${c})`]); };
  const fBar = (ns, noun, shown, total, ph, selHtml) => {
    const q = D[ns + 'q'], id = `dash-${ns}q`, on = Object.keys(FDEF[ns]).some(k => D[k] !== FDEF[ns][k]);
    return `<div class="space-y-3 mb-4 no-print">
      <div class="flex flex-wrap items-center justify-between gap-2"><div class="font-display font-extrabold text-sm text-cwNavy"><i class="fa-solid fa-filter text-cwBlue mr-1.5"></i>Filter ${noun}</div>
        <div class="text-[11px] text-slate-500">Showing <b>${shown}</b> of ${total} ${noun}${on ? ` · <button type="button" onclick="DASH.fclear('${ns}')" class="font-bold text-cwBlue hover:underline">Clear filters</button>` : ''}</div></div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div class="sm:col-span-2 flex gap-2"><input id="${id}" value="${esc(q)}" oninput="DASH.fqLive('${ns}', this.value, event)" oncompositionend="DASH.fq('${ns}', this.value)" onkeydown="if(event.key==='Enter'){DASH.fq('${ns}', this.value)}" placeholder="${esc(ph)}" class="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue" />
          <button type="button" onclick="DASH.fq('${ns}', document.getElementById('${id}').value)" class="px-4 py-2.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold shrink-0"><i class="fa-solid fa-magnifying-glass mr-1.5"></i>Search</button></div>
        ${selHtml}
      </div></div>`;
  };
  const hasQ = (arr, q) => !q.trim() || arr.join(' ').toLowerCase().includes(q.trim().toLowerCase());
  const bars = (items, title) => { const max = Math.max(1, ...items.map(i => i[1]));
    return `<div class="bg-white rounded-2xl border border-slate-200 p-4"><div class="text-xs font-extrabold text-cwNavy mb-3">${title}</div>${items.length ? `<div class="flex items-end gap-1.5 h-28">${items.map(i => `<div class="flex-1 flex flex-col items-center justify-end h-full min-w-[18px]" title="${i[0]}: ${money(i[1])}"><div class="w-full bg-cwBlue rounded-t" style="height:${Math.max(4, i[1] / max * 100)}%"></div><div class="text-[9px] text-slate-400 mt-1 truncate w-full text-center">${i[0].slice(0, 6)}</div></div>`).join('')}</div>` : '<div class="text-xs text-slate-400">No sales in this period.</div>'}</div>`; };
  const byDay = list => { const m = {}; list.forEach(p => { const k = new Date(tsOf(p) || 0).toLocaleDateString('en-GB', { day:'numeric', month:'short' }); m[k] = (m[k] || 0) + p.amount; }); return Object.entries(m).slice(-14); };

  const TABS = {
    admin: [['overview','Overview','fa-chart-pie'],['approvals','Publish approvals','fa-circle-check'],['requests','Payout requests','fa-inbox'],['sales','Resume sales','fa-receipt'],['users','Users','fa-users'],['resumes','Resumes','fa-id-card'],['jobs','Jobs','fa-briefcase']],
    seeker: [['overview','Overview','fa-chart-pie'],['resumes','My resumes','fa-id-card'],['earnings','Earnings & payouts','fa-wallet'],['apps','Applications','fa-paper-plane']],
    employer: [['overview','Overview','fa-chart-pie'],['applicants','Applicants & CVs','fa-file-arrow-down'],['profile','Company profile','fa-building-user'],['unlocked','Unlocked resumes','fa-lock-open'],['jobs','My jobs','fa-briefcase'],['spend','Payments','fa-receipt']]
  };

  const VIEWS = {
    admin: {
      overview() {
        const P = purchases.filter(inR), paid = P.filter(paidP), gross = paid.reduce((s, p) => s + p.amount, 0), owner = paid.reduce((s, p) => s + (p.ownerShare || 0), 0);
        const pend = payoutRequests.filter(p => p.status === 'Pending'), R = resumes.filter(inR), U = users.filter(inR);
        return `<div class="grid grid-cols-2 lg:grid-cols-5 gap-3">
          ${kpi('Gross sales', money(gross), paid.length + ' paid unlocks', 'fa-dollar-sign')}${kpi('Owner share (70%)', money(owner), 'owed to job seekers', 'fa-hand-holding-dollar')}
          ${kpi('Platform net', money(gross - owner), '30% of sales', 'fa-building-columns')}${kpi('Free unlocks used', P.filter(p => p.free).length, 'employer welcome offer', 'fa-gift')}
          ${kpi('New job seekers', U.filter(u => u.role === 'seeker').length, users.filter(u => u.role === 'seeker').length + ' total', 'fa-user')}${kpi('New employers', U.filter(u => u.role === 'employer').length, users.filter(u => u.role === 'employer').length + ' total', 'fa-building')}
          ${kpi('Resumes created', R.length, resumes.filter(r => r.published).length + ' public in total', 'fa-id-card')}${kpi('Awaiting approval', pendingApprovals().length, 'publish requests', 'fa-circle-check')}${kpi('Rejected requests', resumes.filter(r => r.approval === 'rejected').length, 'sent back to seekers', 'fa-circle-xmark')}${kpi('Pending payouts', pend.length, money(pend.reduce((s, p) => s + p.amount, 0)) + ' waiting', 'fa-inbox')}
        </div><div class="mt-4">${bars(byDay(paid), 'Sales per day (last 14 days in range)')}</div>`;
      },
      approvals() {
        const pendAll = pendingApprovals().sort((a, b) => (D.asort === 'new' ? -1 : 1) * ((a.requestedAt || 0) - (b.requestedAt || 0)));
        const aPass = r => rMatch('a', r) && (!D.aseeker || r.ownerName === D.aseeker) && (!D.aname || [applicantName(r), r.headline].join(' ').toLowerCase().includes(D.aname.trim().toLowerCase()));
        const pend = pendAll.filter(aPass);
        const seekerCnt = {}, catCnt = {}; pendAll.forEach(r => { seekerCnt[r.ownerName] = (seekerCnt[r.ownerName] || 0) + 1; catCnt[r.category] = (catCnt[r.category] || 0) + 1; });
        const hc = 'w-full min-w-[8rem] px-2 py-1.5 rounded-lg border border-slate-300 text-[11px] font-semibold normal-case text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue';
        const headFilters = [
          `<select onchange="DASH.hf('asort', this.value)" aria-label="Sort requested" class="${hc}"><option value="old"${D.asort === 'old' ? ' selected' : ''}>Requested: Oldest first</option><option value="new"${D.asort === 'new' ? ' selected' : ''}>Requested: Newest first</option></select>`,
          `<select onchange="DASH.hf('aseeker', this.value)" aria-label="Filter job seeker" class="${hc}"><option value="">Job seeker: All (${pendAll.length})</option>${Object.entries(seekerCnt).map(([n, c]) => `<option value="${esc(n)}"${D.aseeker === n ? ' selected' : ''}>${esc(n)} (${c})</option>`).join('')}</select>`,
          `<input id="dash-hf-aname" value="${esc(D.aname)}" oninput="DASH.hfLive('aname', this.value, event)" oncompositionend="DASH.hf('aname', this.value)" placeholder="Applicant: type to filter..." aria-label="Filter applicant" class="${hc}" />`,
          `<select onchange="DASH.fcat('a', this.value)" aria-label="Filter category" class="${hc}"><option value="ALL">Category: All (${pendAll.length})</option>${Object.entries(catCnt).map(([n, c]) => `<option value="${esc(n)}"${D.acat === n ? ' selected' : ''}>${esc(n)} (${c})</option>`).join('')}</select>`,
          null, null, null];
        const rd = r => r.requestedAt ? new Date(r.requestedAt).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }) : dstr(r);
        const av = (src, nm) => src ? `<img src="${esc(src)}" alt="" class="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0">` : `<span class="w-9 h-9 rounded-full bg-cwBlueLight text-cwBlue font-extrabold text-xs flex items-center justify-center shrink-0">${esc(String(nm || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase())}</span>`;
        const seekerCell = r => { const o = users.find(u => u.id === r.ownerId); const ph = o && o.photo && String(o.photo).startsWith('data:image/') ? o.photo : ''; return `<span class="flex items-center gap-2.5">${av(ph, r.ownerName)}<span class="font-bold text-cwNavy">${esc(r.ownerName)}</span></span>`; };
        const applCell = r => `<button type="button" onclick="DASH.preview('${r.id}')" title="Preview resume" class="flex items-center gap-2.5 text-left group">${av(r.photo, applicantName(r))}<span class="min-w-0"><span class="block font-bold text-cwNavy group-hover:text-cwBlue">${esc(applicantName(r))}</span> <span class="block text-slate-500">${esc(r.headline)}</span></span></button>`;
        const pctCell = r => { const c = resumeCompleteness(r), col = c.pct < RESUME_MIN_COMPLETE ? 'bg-red-500' : c.pct < 60 ? 'bg-amber-500' : 'bg-emerald-500'; return `<span class="flex items-center gap-2" title="${c.missing.length ? 'Still empty: ' + esc(c.missing.join(', ')) : 'All fields filled in'}"><span class="w-16 h-1.5 rounded-full bg-slate-200 overflow-hidden"><span class="block h-full ${col}" style="width:${c.pct}%"></span></span><b class="${c.pct < RESUME_MIN_COMPLETE ? 'text-red-600' : 'text-slate-700'}">${c.pct}%</b></span>`; };
        const hAll = resumes.filter(r => r.reviewedAt && (r.approval === 'approved' || r.approval === 'rejected') && inR({ createdAt: r.reviewedAt }) && rMatch('a', r));
        const hList = hAll.filter(r => (!D.hseeker || r.ownerName === D.hseeker) && (!D.hdec || (r.published ? 'Public' : 'Rejected') === D.hdec)
            && hasQ([applicantName(r), r.headline], D.hname) && hasQ([applicantName(r), r.ownerName, r.headline, r.category, r.reviewNote || ''], D.hq))
          .sort((a, b) => (D.hsort === 'old' ? 1 : -1) * ((a.reviewedAt || 0) - (b.reviewedAt || 0)));
        const hist = hList.map(r => [new Date(r.reviewedAt).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }), applCell(r), seekerCell(r), badge(r.published ? 'Public' : 'Rejected'), esc(r.reviewNote || '—'),
            r.published ? btn('Unpublish', `DASH.pub('${r.id}')`) : btn('Approve', `DASH.approve('${r.id}')`, 'bg-blue-600 text-white')]);
        const decOpts = [['Public', 'Public'], ['Rejected', 'Rejected']];
        const histHtml = fBar('h', 'review history', hist.length, hAll.length, 'Search applicant, job seeker, role or note...', hSel('hdec', 'decision', decOpts, `Decision: All (${hAll.length})`, HC_TOP))
          + table('approval-history', ['Reviewed','Applicant','Job seeker','Decision','Note','Actions'], hist, { filters: [
            hSort('hsort', 'Reviewed'),
            hTxt('hname', 'Applicant: type to filter...'),
            hSel('hseeker', 'job seeker', cntOpts(hAll, r => r.ownerName), `Job seeker: All (${hAll.length})`),
            hSel('hdec', 'decision', decOpts, `Decision: All (${hAll.length})`),
            null, null] });
        const contactCell = r => { const tel = String(r.phone || '').replace(/[^+\d]/g, ''); return `<span class="block leading-snug">${r.phone ? `<a href="tel:${tel}" class="block font-bold text-cwNavy hover:text-cwBlue whitespace-nowrap"><i class="fa-solid fa-phone text-slate-400 mr-1.5"></i>${esc(r.phone)}</a>` : '<span class="block text-slate-400">No phone</span>'} ${r.email ? `<a href="mailto:${esc(r.email)}" class="block text-slate-500 hover:text-cwBlue break-all">${esc(r.email)}</a>` : ''} ${r.telegram ? `<span class="block text-slate-500">${esc(r.telegram)}</span>` : ''}</span>`; };
        const filesCell = r => { const f = r.attachments || []; if (!f.length) return '<span class="text-slate-400">No file</span>'; return `<span class="block space-y-1">${f.map(a => `<button type="button" onclick="downloadResumeFile('${r.id}', '${a.id}')" title="Download ${esc(a.name)}" class="flex items-center gap-1.5 max-w-[11rem] text-left hover:text-cwBlue"><span class="px-1.5 py-0.5 rounded-md ${a.kind === 'CV' ? 'bg-cwRedLight text-cwRed' : 'bg-cwBlueLight text-cwBlue'} font-extrabold text-[10px] shrink-0">${esc(a.kind)}</span><span class="truncate font-semibold text-slate-700">${esc(a.name)}</span></button>`).join(' ')}</span>`; };
        const fmtDT = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        const minDT = () => { const d = new Date(Date.now() + 60000); d.setSeconds(0, 0); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
        const defDT = () => { const d = new Date(Date.now() + 3600000); d.setMinutes(0, 0, 0); return ymd(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':00'; };
        const schedBox = r => D.sched === r.id ? `<span class="block mt-1.5 p-2 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5"><span class="block text-[10px] font-extrabold uppercase tracking-wider text-amber-700">Approve and publish on</span><input type="datetime-local" id="dash-sched" value="${r.scheduledAt ? '' : defDT()}" min="${minDT()}" class="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-[11px] bg-white" /><span class="flex gap-1">${btn('Confirm schedule', `DASH.schedOk('${r.id}')`, 'bg-amber-500 text-white')}${btn('Cancel', `DASH.sched('${r.id}')`)}</span></span>` : '';
        const schedInfo = r => r.scheduledAt ? `<span class="block mt-1.5 text-[10px] font-bold text-amber-700"><i class="fa-regular fa-clock mr-1"></i>Goes live ${fmtDT(r.scheduledAt)} <button type="button" onclick="DASH.schedCancel('${r.id}')" class="underline text-slate-500 hover:text-cwRed">cancel</button></span>` : '';
        const noteInfo = r => (r.notes || []).length ? `<span class="block mt-1 text-[10px] text-slate-400"><i class="fa-regular fa-comment-dots mr-1"></i>${r.notes.length} note${r.notes.length > 1 ? 's' : ''} sent</span>` : '';
        const rows = pend.map(r => [rd(r), seekerCell(r), applCell(r), esc(r.category),
          `<span class="block">${contactCell(r)}<span class="block mt-2 pt-2 border-t border-slate-100">${filesCell(r)}</span></span>`,
          `<span class="block">${pctCell(r)}<span class="block mt-1.5 text-[11px] text-slate-500">Unlock price <b class="text-cwNavy text-xs">${money(resumePriceInfo(r).total)}</b></span></span>`,
          `<span class="flex flex-wrap gap-1 max-w-[13rem]">` + btn('Preview', `DASH.preview('${r.id}')`) + btn('Approve', `DASH.approve('${r.id}')`, 'bg-emerald-600 text-white') + btn('<i class="fa-regular fa-calendar-check mr-1"></i>Schedule', `DASH.sched('${r.id}')`, 'bg-amber-50 hover:bg-amber-100 text-amber-700') + btn('<i class="fa-regular fa-comment-dots mr-1"></i>Note', `DASH.note('${r.id}')`, 'bg-blue-50 hover:bg-blue-100 text-blue-700') + btn('Reject', `DASH.reject('${r.id}')`, 'bg-red-50 text-red-700') + `</span>` + schedBox(r) + schedInfo(r) + noteInfo(r)]);
        const pendHtml = table('publish-approvals', ['Requested','Job seeker','Applicant','Category','Contact & CV files','Completed & price','Actions'], rows, { filters: headFilters });
        const L = x => String(x || '').split('\n').map(t => t.trim()).filter(Boolean);
        const pr = D.prev && rById(D.prev);
        const detail = pr ? `<div class="bg-white rounded-2xl border-2 border-cwBlue/40 p-4 mb-4 text-xs text-slate-700 space-y-2">
            <div class="flex items-start justify-between gap-2"><div><div class="font-display font-extrabold text-base text-cwNavy">${esc(pr.headline)}</div><div class="text-slate-500">${esc(pr.ownerName)} · ${esc(pr.category)} · ${esc(pr.workType || '')} · ${esc(pr.location || '')}</div></div>${btn('Close', "DASH.preview('" + pr.id + "')")}</div>
            <div><b>Contact:</b> ${esc(pr.phone || '—')} · ${esc(pr.email || '—')}</div>
            <div><b>Salary expectation:</b> ${esc(pr.salary || '—')} · <b>Experience:</b> ${esc(pr.years || 0)} yrs</div>
            <div><b>Skills:</b> ${esc(pr.skills || '—')}</div><div><b>Languages:</b> ${esc(pr.languages || '—')}</div>
            ${pr.summary ? `<div><b>Summary:</b> ${esc(pr.summary)}</div>` : ''}${pr.background ? `<div class="whitespace-pre-wrap"><b>Background:</b> ${esc(pr.background)}</div>` : ''}
            ${(pr.experience || []).length ? `<div><b>Experience:</b><ul class="list-disc ml-5">${pr.experience.map(e => `<li>${esc([e.title, e.company, e.period].filter(Boolean).join(' · '))}</li>`).join('')}</ul></div>` : ''}
            ${(pr.education || []).length ? `<div><b>Education:</b><ul class="list-disc ml-5">${pr.education.map(e => `<li>${esc(Object.values(e).filter(v => typeof v === 'string' && v).join(' · '))}</li>`).join('')}</ul></div>` : ''}
            ${(pr.attachments || []).length ? `<div><b>Attachments:</b> ${pr.attachments.map(a => esc(a.name)).join(', ')}</div>` : ''}
          </div>` : '';
        return `<p class="text-xs text-slate-500 mb-3">Job Seekers send a request to publish a resume. Review it, then Approve to put it live on the Talent Board (the $0.10 reward is credited on approval) or Reject with a reason so the seeker can fix it.</p>` + rFilterUI('a', pendAll, pend.length, 'requests') + detail + pendHtml +
          `<div class="text-sm font-bold text-cwNavy mt-5 mb-2">Review history</div>` + histHtml;
      },
      requests() {
        const all = payoutRequests.filter(inR), pn = p => p.userName || nameOf(uById(p.userId)), bankStr = p => [p.bankName, p.accountName, p.accountNumber].filter(Boolean).join(' · ');
        const list = all.filter(p => (!D.pseeker || pn(p) === D.pseeker) && (!D.pstatus || p.status === D.pstatus) && (!D.pkhqr || (p.hasKhqr ? 'Yes' : 'No') === D.pkhqr)
            && hasQ([bankStr(p)], D.pbank) && hasQ([pn(p), bankStr(p), p.status, money(p.amount), p.receipt ? p.receipt.name : ''], D.pq))
          .sort((a, b) => (D.psort === 'old' ? 1 : -1) * ((tsOf(a) || 0) - (tsOf(b) || 0)));
        const stOpts = ['Pending', 'Approved', 'Paid', 'Rejected'].map(x => [x, `${x} (${all.filter(p => p.status === x).length})`]);
        const rows = list.map(p => { const u = uById(p.userId);
          const act = p.status === 'Pending' ? btn('Approve', `DASH.pr('${p.id}','Approved')`, 'bg-blue-600 text-white') + ' ' + btn('Reject', `DASH.pr('${p.id}','Rejected')`, 'bg-red-50 text-red-700')
            : p.status === 'Approved' ? btn('Mark paid', `DASH.pr('${p.id}','Paid')`, 'bg-emerald-600 text-white') + ' ' + btn('Reject', `DASH.pr('${p.id}','Rejected')`, 'bg-red-50 text-red-700') : '';
          const docs = (p.status === 'Approved' || p.status === 'Paid')
            ? btn(`<i class="fa-solid fa-upload mr-1"></i>${p.receipt ? 'Replace record' : 'Upload record'}`, `DASH.rcpt('${p.id}')`, 'bg-slate-100 hover:bg-slate-200 text-slate-700')
              + (p.receipt ? ' ' + btn('<i class="fa-solid fa-xmark"></i>', `DASH.rcptDel('${p.id}')`, 'bg-red-50 text-red-700') : '')
              + (p.status === 'Paid' ? ' ' + btn('<i class="fa-solid fa-file-pdf mr-1"></i>Invoice', `downloadPayoutInvoice('${p.id}')`, 'bg-cwRed text-white') : '') : '';
          const rec = p.receipt ? `<button type="button" onclick="downloadPayoutReceipt('${p.id}')" class="text-left text-cwBlue font-semibold hover:underline" title="Download transaction record"><i class="fa-solid ${/pdf/i.test(p.receipt.type) ? 'fa-file-pdf' : 'fa-image'} mr-1"></i>${esc(p.receipt.name)}</button>` : '—';
          return [dstr(p), esc(p.userName || nameOf(u)), money(p.amount), esc((p.bankName || '') + ' · ' + (p.accountName || '') + ' · ' + (p.accountNumber || '')), p.hasKhqr ? 'Yes' : 'No', badge(p.status), rec, `<div class="flex flex-wrap gap-1">${act}${act && docs ? ' ' : ''}${docs}</div>`]; });
        return `<p class="text-xs text-slate-500 mb-3">Process payout requests from Job Seekers: Pending → Approved → Paid. Rejecting returns the amount to the seeker's balance. Upload the bank transaction record (image or PDF) once the money is sent; it appears in this report and the Job Seeker can download it with the payment invoice.</p>` + fBar('p', 'payout requests', list.length, all.length, 'Search job seeker, bank, account or status...', hSel('pstatus', 'status', stOpts, `Status: All (${all.length})`, HC_TOP))
          + table('payout-requests', ['Date','Job seeker','Amount','Bank account','KHQR','Status','Transaction record','Actions'], rows, { filters: [
            hSort('psort', 'Date'),
            hSel('pseeker', 'job seeker', cntOpts(all, pn), `Job seeker: All (${all.length})`),
            null,
            hTxt('pbank', 'Bank account: type to filter...'),
            hSel('pkhqr', 'KHQR', [['Yes', 'Yes'], ['No', 'No']], 'KHQR: All'),
            hSel('pstatus', 'status', stOpts, `Status: All (${all.length})`),
            null, null] });
      },
      sales() {
        const all = purchases.filter(inR), sE = p => p.company || nameOf(uById(p.employerId)), sR = p => { const r = rById(p.resumeId); return r ? r.headline : p.resumeId; }, sO = p => { const r = rById(p.resumeId); return r ? r.ownerName : nameOf(uById(p.ownerId)); }, sS = p => p.status || 'Paid', sT = p => p.txnId || (p.free ? 'Free unlock' : '');
        const list = all.filter(p => (!D.semp || sE(p) === D.semp) && (!D.sowner || sO(p) === D.sowner) && (!D.sstatus || sS(p) === D.sstatus)
            && hasQ([sR(p)], D.sres) && hasQ([sT(p)], D.stxn) && hasQ([sE(p), sR(p), sO(p), sT(p), sS(p), money(p.amount)], D.sq))
          .sort((a, b) => (D.ssort === 'old' ? 1 : -1) * ((tsOf(a) || 0) - (tsOf(b) || 0)));
        const stOpts = ['Paid', 'Free', 'Refunded'].map(x => [x, `${x} (${all.filter(p => sS(p) === x).length})`]);
        const rows = list.map(p => { const r = rById(p.resumeId);
          return [dstr(p), esc(p.company || nameOf(uById(p.employerId))), esc(r ? r.headline : p.resumeId), esc(r ? r.ownerName : nameOf(uById(p.ownerId))), money(p.amount), money(p.ownerShare || 0), esc(p.txnId || (p.free ? 'Free unlock' : '—')), badge(p.status || 'Paid'),
            p.status === 'Refunded' ? btn('Restore', `DASH.pu('${p.id}','')`) : btn('Revoke', `DASH.pu('${p.id}','Refunded')`, 'bg-red-50 text-red-700')]; });
        return `<p class="text-xs text-slate-500 mb-3">Check every KHQR transaction ID against the bank statement. Revoke locks the resume again, removes the owner's 70% and returns a free unlock.</p>` + fBar('s', 'resume sales', list.length, all.length, 'Search employer, resume, owner or transaction ID...', hSel('sstatus', 'status', stOpts, `Status: All (${all.length})`, HC_TOP))
          + table('resume-sales', ['Date','Employer','Resume','Owner','Paid','Owner 70%','Transaction ID','Status','Actions'], rows, { filters: [
            hSort('ssort', 'Date'),
            hSel('semp', 'employer', cntOpts(all, sE), `Employer: All (${all.length})`),
            hTxt('sres', 'Resume: type to filter...'),
            hSel('sowner', 'owner', cntOpts(all, sO), `Owner: All (${all.length})`),
            null, null,
            hTxt('stxn', 'Transaction ID...'),
            hSel('sstatus', 'status', stOpts, `Status: All (${all.length})`),
            null] });
      },
      users() {
        const q = D.q.trim().toLowerCase();
        const match = u => (!D.role || u.role === D.role) && (!q || [u.name, u.company, u.contactName, u.email, u.phone, u.sector].join(' ').toLowerCase().includes(q));
        const roleName = u => u.role === 'admin' ? 'Admin' : u.role === 'employer' ? 'Employer HR' : 'Job Seeker';
        const rows = users.filter(u => match(u) && (inR(u) || (!tsOf(u) && !D.from && !D.to))).map(u => [dstr(u), esc(nameOf(u)), roleName(u), esc(u.email), esc(u.phone || u.contactPhone || '—'), badge(u.suspended ? 'Suspended' : 'Active'),
          btn('Check', `DASH.uCheck('${u.id}')`) + ' ' + btn('Edit', `DASH.uOpen('${u.id}')`, 'bg-blue-50 text-blue-700') + (u.role === 'admin' ? '' : ' ' + btn(u.suspended ? 'Activate' : 'Suspend', `DASH.sus('${u.id}')`) + ' ' + arm('u' + u.id, 'Delete', `DASH.delU('${u.id}')`))]);
        const fb = (v, l) => `<button onclick="DASH.uRole('${v}')" class="px-3 py-1.5 rounded-lg text-[11px] font-bold ${D.role === v ? 'bg-cwNavy text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'}">${l}</button>`;
        const bar = `<div class="flex flex-wrap items-center gap-2 mb-3 no-print"><input value="${esc(D.q)}" onchange="DASH.uSearch(this.value)" placeholder="Search name, company, email, phone... (press Enter)" class="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white">${fb('', 'All')}${fb('seeker', 'Job Seekers')}${fb('employer', 'Employer HR')}${fb('admin', 'Admins')}</div>`;
        const f = (id, label, val, type) => `<div><label class="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">${label}</label><input id="${id}" type="${type || 'text'}" value="${esc(val == null ? '' : val)}" class="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"></div>`;
        const eu = D.uEdit && uById(D.uEdit), vu = D.uView && uById(D.uView);
        let panel = '';
        if (eu) {
          const fields = eu.role === 'employer'
            ? f('ue-company', 'Company', eu.company) + f('ue-contactName', 'Contact name', eu.contactName) + f('ue-contactTitle', 'Contact title', eu.contactTitle) + f('ue-phone', 'Phone', eu.phone) + f('ue-sector', 'Sector', eu.sector) + f('ue-companySize', 'Company size', eu.companySize) + f('ue-freeResumes', 'Free resume unlocks (total)', eu.freeResumes || 0, 'number')
            : eu.role === 'seeker' ? f('ue-name', 'Full name', eu.name) + f('ue-phone', 'Phone', eu.phone) + f('ue-skill', 'Skills', eu.skill) + f('ue-preference', 'Work preference', eu.preference)
            : f('ue-name', 'Name', eu.name);
          panel = `<div class="bg-white rounded-2xl border-2 border-cwBlue/40 p-4 mb-4 no-print"><div class="flex items-center justify-between mb-3"><div class="font-display font-extrabold text-sm text-cwNavy">Edit ${roleName(eu)}: ${esc(nameOf(eu))}</div>${btn('Cancel', 'DASH.uOpen(\'\')')}</div>
            <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">${f('ue-email', 'Email', eu.email, 'email')}${fields}${f('ue-password', 'New password (leave empty to keep)', '', 'text')}</div>
            <div class="flex gap-2 mt-3">${btn('Save changes', `DASH.uSave('${eu.id}')`, 'bg-cwBlue text-white')}${btn('Cancel', "DASH.uOpen('')")}</div></div>`;
        } else if (vu) {
          const mine = resumes.filter(r => r.ownerId === vu.id), P = purchases.filter(p => p.employerId === vu.id), jobs = jobsData.filter(j => j.employerId === vu.id || (vu.company && j.company === vu.company));
          const sold = purchases.filter(p => paidP(p) && (p.ownerId === vu.id || (rById(p.resumeId) || {}).ownerId === vu.id)), th = (chat.threads || []).filter(t => t.seekerId === vu.id || t.employerId === vu.id);
          const line = (k, v) => `<div class="flex gap-2"><span class="w-40 shrink-0 font-bold text-slate-500">${k}</span><span class="min-w-0 break-words">${v || '—'}</span></div>`;
          const stats = vu.role === 'seeker' ? line('Resumes', `${mine.length} (${mine.filter(r => r.published).length} public, ${mine.filter(r => !r.published && r.approval === 'pending').length} waiting approval, ${mine.filter(r => r.approval === 'rejected').length} rejected)`) + line('Resume sales', `${sold.length} · owner share ${money(sold.reduce((x, p) => x + (p.ownerShare || 0), 0))}`) + line('Payout requests', payoutRequests.filter(p => p.userId === vu.id).length + '') + line('Bank account', vu.bank ? esc([vu.bank.bankName, vu.bank.accountName, vu.bank.accountNumber].filter(Boolean).join(' · ')) : 'Not added')
            : vu.role === 'employer' ? line('Resumes unlocked', `${P.filter(p => p.status !== 'Refunded').length} (${P.filter(p => p.free && p.status !== 'Refunded').length} free)`) + line('Total spent', money(P.filter(p => p.status !== 'Refunded').reduce((x, p) => x + (p.amount || 0), 0))) + line('Free unlocks granted', String(vu.freeResumes || 0)) + line('Jobs posted', String(jobs.length)) : '';
          panel = `<div class="bg-white rounded-2xl border-2 border-cwBlue/40 p-4 mb-4 text-xs text-slate-700 space-y-1.5"><div class="flex items-center justify-between mb-1"><div class="font-display font-extrabold text-sm text-cwNavy">${esc(nameOf(vu))} · ${roleName(vu)} ${badge(vu.suspended ? 'Suspended' : 'Active')}</div>${btn('Close', "DASH.uCheck('')")}</div>
            ${line('Email', esc(vu.email))}${line('Phone', esc(vu.phone))}${line('Joined', dstr(vu))}${vu.role === 'employer' ? line('Contact', esc([vu.contactName, vu.contactTitle].filter(Boolean).join(' · '))) + line('Sector / size', esc([vu.sector, vu.companySize].filter(Boolean).join(' · '))) : vu.role === 'seeker' ? line('Skills', esc(vu.skill)) + line('Preference', esc(vu.preference)) : ''}
            ${stats}${line('Conversations', String(th.length))}
            <div class="pt-2 flex gap-2 no-print">${btn('Edit', `DASH.uOpen('${vu.id}')`, 'bg-blue-50 text-blue-700')}${vu.role === 'admin' ? '' : btn(vu.suspended ? 'Activate' : 'Suspend', `DASH.sus('${vu.id}')`)}</div></div>`;
        }
        return `<p class="text-xs text-slate-500 mb-3">Admin controls every account: check details, edit the profile, reset the password, suspend (blocks login) or delete. Deleting also removes the user's resumes, jobs, selections and conversations; payment records are kept for the books.</p>` + bar + panel + table('users', ['Joined','Name','Role','Email','Phone','Status','Actions'], rows);
      },
      resumes() {
        const allR = resumes.filter(inR), listR = allR.filter(r => rMatch('x', r, r2 => [applicantName(r2), r2.ownerName, r2.headline, r2.category, r2.skills, r2.location, r2.phone, r2.email, resStatus(r2)].join(' ')));
        const rows = listR.map(r => [dstr(r), esc(r.headline), esc(r.ownerName), esc(r.category), money(resumePriceInfo(r).total), badge(resStatus(r)),
          btn('Edit', `DASH.close();openResumeModal('${r.id}')`, 'bg-blue-50 text-blue-700') + ' ' + (!r.published && r.approval === 'pending' ? btn('Approve', `DASH.approve('${r.id}')`, 'bg-emerald-600 text-white') + ' ' + btn('Reject', `DASH.reject('${r.id}')`, 'bg-red-50 text-red-700') : btn(r.published ? 'Unpublish' : 'Publish', `DASH.pub('${r.id}')`)) + ' ' + arm('r' + r.id, 'Delete', `DASH.delR('${r.id}')`)]);
        return rFilterUI('x', allR, listR.length, 'resumes', 'Search headline, owner, skill, phone or status...') + table('resumes', ['Created','Headline','Owner','Category','Unlock price','Status','Actions'], rows);
      },
      jobs() {
        const allJ = jobsData.filter(inR), listJ = allJ.filter(j => rMatch('j', j, j2 => [j2.title, j2.company, j2.category, j2.type, j2.salary, j2.location].join(' ')));
        const rows = listJ.map(j => [dstr(j), esc(j.title) + ' ' + jobBadge(j), esc(j.company), esc(j.category || ''), esc(j.type || ''), esc(j.salary || ''), btn('Edit', `DASH.jOpen('${j.id}')`, 'bg-blue-50 text-blue-700') + ' ' + arm('j' + j.id, 'Delete', `DASH.delJ('${j.id}')`)]);
        const ej = D.jEdit && jobsData.find(j => String(j.id) === String(D.jEdit));
        const f = (id, label, val) => `<div><label class="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">${label}</label><input id="${id}" value="${esc(val == null ? '' : val)}" class="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"></div>`;
        const panel = ej ? `<div class="bg-white rounded-2xl border-2 border-cwBlue/40 p-4 mb-4 no-print"><div class="font-display font-extrabold text-sm text-cwNavy mb-3">Edit job: ${esc(ej.title)}</div>
          <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">${f('je-title', 'Title', ej.title)}${f('je-company', 'Company', ej.company)}${f('je-category', 'Category', ej.category)}${f('je-type', 'Type', ej.type)}${f('je-salary', 'Salary', ej.salary)}${f('je-location', 'Location', ej.location)}</div>
          <div class="mt-3"><label class="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">Description</label><textarea id="je-description" rows="3" class="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white">${esc(ej.description || '')}</textarea></div>
          <div class="flex gap-2 mt-3">${btn('Save changes', `DASH.jSave('${ej.id}')`, 'bg-cwBlue text-white')}${btn('Cancel', "DASH.jOpen('')")}</div></div>` : '';
        return panel + rFilterUI('j', allJ, listJ.length, 'jobs', 'Search title, company, location or salary...') + table('jobs', ['Posted','Title','Company','Category','Type','Salary','Actions'], rows);
      }
    },
    seeker: {
      overview() { const st = seekerRewardStats();
        return `<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">${kpi('Resumes', st.mine.length, st.published + ' public · ' + st.mine.filter(r => !r.published && r.approval === 'pending').length + ' awaiting Admin', 'fa-id-card')}${kpi('Total earned', money(st.earned), 'rewards + 70% of sales', 'fa-wallet')}
          ${kpi('Available balance', money(st.available), 'min. payout ' + money(PAYOUT_MIN), 'fa-money-bill-wave')}${kpi('Resume sales', st.salesCount, money(st.salesEarned) + ' earned (70%)', 'fa-receipt')}
          ${kpi('Applications', myApplications.length, 'jobs applied', 'fa-paper-plane')}${kpi('Payout requests', st.reqs.length, money(st.committed) + ' requested', 'fa-inbox')}</div>
          <div class="mt-4">${btn('<i class="fa-solid fa-plus mr-1"></i>Create a resume', 'DASH.close();openResumeModal()', 'bg-cwBlue text-white')}</div>`; },
      resumes() {
        // Same filter interface as the Talent Board: search, category, sector counts
        const mineAll = resumes.filter(r => r.ownerId === currentUser.id && inR(r));
        const mine = mineAll.filter(r => rMatch('r', r));
        window.__myResumeIds = mine.map(r => r.id);
        const filterUI = rFilterUI('r', mineAll, mine.length, 'resumes');
        const rows = mine.map(r => { const n = purchases.filter(p => p.resumeId === r.id && paidP(p)).length;
          return [dstr(r), `<button type="button" onclick="viewResumeDetails('${r.id}')" title="View resume" class="flex items-center gap-3 text-left group">${r.photo ? `<img src="${esc(r.photo)}" alt="" class="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0">` : `<span class="w-10 h-10 rounded-full bg-cwBlueLight text-cwBlue flex items-center justify-center shrink-0"><i class="fa-solid fa-user"></i></span>`}<span class="min-w-0"><span class="block font-extrabold text-sm text-cwNavy group-hover:text-cwBlue">${esc(applicantName(r))}</span> <span class="block text-slate-500">${esc(r.headline)}</span></span></button>` + (!r.published && r.approval === 'rejected' ? `<div class="text-[11px] text-red-600">Not approved${r.reviewNote ? ': ' + esc(r.reviewNote) : ''}</div>` : '') + (!r.published && r.scheduledAt ? `<div class="text-[11px] text-amber-700"><i class="fa-regular fa-clock mr-1"></i>Scheduled to go live ${new Date(r.scheduledAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>` : '') + (r.notes || []).slice(-2).map(n => `<div class="text-[11px] text-blue-700 mt-0.5"><i class="fa-regular fa-comment-dots mr-1"></i>Admin note: ${esc(n.text)}</div>`).join(''), esc(r.category), badge(resStatus(r)), money(resumePriceInfo(r).total), n + ' · ' + money(purchases.filter(p => p.resumeId === r.id && paidP(p)).reduce((s, p) => s + (p.ownerShare || 0), 0)),
            btn('View', `viewResumeDetails('${r.id}')`, 'bg-blue-50 hover:bg-blue-100 text-blue-700') + ' ' + btn('Edit', `DASH.close();openResumeModal('${r.id}')`) + ' ' + btn(publishBtnLabel(r), `DASH.seekerPub('${r.id}')`)]; });
        return filterUI + table('my-resumes', ['Created','Resume','Category','Status','Unlock price','Sales · my 70%','Actions'], rows);
      },
      earnings() { const st = seekerRewardStats();
        const sales = purchases.filter(p => paidP(p) && inR(p) && ((rById(p.resumeId) || {}).ownerId === currentUser.id || p.ownerId === currentUser.id));
        const rows = sales.map(p => [dstr(p), esc((rById(p.resumeId) || {}).headline || p.resumeId), esc(p.company || '—'), money(p.amount), money(typeof p.ownerShare === 'number' ? p.ownerShare : p.amount * OWNER_SHARE)]);
        const reqs = st.reqs.filter(inR).map(p => [dstr(p), money(p.amount), esc(p.bankName || ''), badge(p.status),
          p.status === 'Paid' ? `<div class="flex flex-wrap gap-1">${btn('<i class="fa-solid fa-file-pdf mr-1"></i>Invoice', `downloadPayoutInvoice('${p.id}')`, 'bg-cwRed text-white')}${p.receipt ? ' ' + btn('<i class="fa-solid fa-receipt mr-1"></i>Transaction record', `downloadPayoutReceipt('${p.id}')`, 'bg-slate-100 hover:bg-slate-200 text-slate-700') : ''}</div>` : '']);
        return `<div class="flex items-center justify-between mb-3"><div class="text-sm font-bold text-cwNavy">Available ${money(st.available)}</div>${btn('Request payment release', 'DASH.req()', 'bg-emerald-600 text-white')}</div>` + table('earnings-from-sales', ['Date','Resume','Employer','Employer paid','You earn (70%)'], rows) +
          `<div class="text-sm font-bold text-cwNavy mt-5 mb-2">Payout requests</div>` + table('payout-requests', ['Date','Amount','Bank','Status','Documents'], reqs);
      },
      apps() { return table('applications', ['Job','Company','Applied','Stage','Match'], myApplications.map(a => [esc(a.jobTitle), esc(a.company), esc(a.appliedDate || ''), badge(a.stage || ''), (a.matchScore || '') + (a.matchScore ? '%' : '')])); }
    },
    employer: {
      overview() { const mine = purchases.filter(p => p.employerId === currentUser.id && p.status !== 'Refunded' && inR(p)), spent = mine.reduce((s, p) => s + (p.amount || 0), 0);
        const jobs = jobsData.filter(j => j.employerId === currentUser.id || (currentUser.company && j.company === currentUser.company));
        return `<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">${kpi('Resumes unlocked', mine.length, mine.filter(p => p.free).length + ' free', 'fa-lock-open')}${kpi('Total spent', money(spent), 'via KHQR', 'fa-dollar-sign')}
          ${kpi('Free unlocks left', freeUnlocksLeft(), 'new-employer offer', 'fa-gift')}${kpi('Live jobs', jobs.filter(jobIsLive).length, jobs.length + ' posted in total', 'fa-briefcase')}</div>
          <div class="mt-4">${bars(byDay(mine.filter(p => p.amount > 0)), 'My spending per day')}</div>
          <div class="mt-4">${btn('<i class="fa-solid fa-magnifying-glass mr-1"></i>Browse Talent Board', "DASH.close();document.getElementById('talent').scrollIntoView({behavior:'smooth'})", 'bg-cwRed text-white')} ${btn('<i class="fa-solid fa-plus mr-1"></i>Post a job', 'DASH.close();openPostJobModal()', 'bg-cwBlue text-white')}</div>`; },
      profile() { const u = currentUser, logo = u.logo ? `<img src="${u.logo}" alt="Company logo" class="h-16 max-w-[180px] object-contain">` : 'Not added';
        const rows = [['Company logo', logo], ...[['Company name', u.company], ['Contact name', u.contactName], ['Job title', u.contactTitle], ['Phone / Telegram', u.phone], ['Email', u.email], ['Industry / sector', u.sector], ['Company size', u.companySize], ['Website', u.website], ['Office address', u.address], ['About', u.about]].map(x => [x[0], esc(x[1] || 'Not added')])];
        return `<div class="mb-3 no-print">${btn('<i class="fa-solid fa-pen mr-1"></i>Edit company profile', 'DASH.close();openEmployerProfile()', 'bg-cwRed text-white')}</div>` + table('company-profile', ['Field','Details'], rows); },
      applicants() { const rows = receivedApplications().filter(inR).map(c => [dstr(c), esc(c.name), esc(c.jobTitle), `${esc(c.phone)}<br>${esc(c.email || '—')}`, esc(c.skills || '—'), badge(c.stage),
          c.cv ? btn('<i class="fa-solid fa-download mr-1"></i>Download CV', `downloadApplicantCv('${c.id}')`, 'bg-cwBlue text-white') : 'No CV attached']);
        return table('applicants', ['Applied','Applicant','Job','Contact','Skills','Stage','CV'], rows); },
      unlocked() { const rows = purchases.filter(p => p.employerId === currentUser.id && p.status !== 'Refunded' && inR(p)).map(p => { const r = rById(p.resumeId) || {};
          return [dstr(p), esc(r.headline || p.resumeId), esc(r.ownerName || ''), esc(r.category || ''), p.free ? badge('Free') : money(p.amount), btn('View resume', `DASH.view('${p.resumeId}')`, 'bg-cwBlue text-white') + ' ' + btn('<i class="fa-solid fa-file-pdf mr-1"></i>Invoice', `downloadInvoice('${p.id}')`, 'bg-red-50 text-red-700')]; });
        return table('unlocked-resumes', ['Date','Resume','Candidate','Category','Paid','Actions'], rows); },
      jobs() {
        const mineAll = jobsData.filter(j => j.employerId === currentUser.id || (currentUser.company && j.company === currentUser.company));
        const list = mineAll.filter(inR);
        const live = mineAll.filter(jobIsLive).length, soon = mineAll.filter(j => jobIsLive(j) && jobDaysLeft(j) != null && jobDaysLeft(j) <= 5).length, exp = mineAll.filter(jobIsExpired).length;
        const notice = `<div class="flex flex-wrap items-center gap-2 mb-3 no-print">
          <span class="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold">${live} live</span>
          ${soon ? `<span class="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 text-[11px] font-bold">${soon} expiring within 5 days</span>` : ''}
          ${exp ? `<span class="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-[11px] font-bold">${exp} expired (auto-disabled)</span>` : ''}
          <span class="text-[11px] text-slate-500 flex-1 min-w-[200px]">Each vacancy stays live for ${JOB_LIFE_DAYS} days, then switches off automatically. Renew to extend it by ${JOB_LIFE_DAYS} days; Refresh moves it back to the top of the job board (once every 24 hours).</span>
          ${soon + exp ? btn('<i class="fa-solid fa-rotate mr-1"></i>Renew all expired / expiring', 'DASH.jRenewAll()', 'bg-cwBlue text-white') : ''}
          ${btn('<i class="fa-solid fa-plus mr-1"></i>Post a job', 'DASH.close();openPostJobModal()', 'bg-cwNavy text-white')}</div>`;
        const rows = list.map(j => {
          const left = jobDaysLeft(j), e = jobExpiresAt(j), expd = jobIsExpired(j), n = jobMatches(j).length;
          const acts = [
            btn('<i class="fa-solid fa-up-right-from-square mr-1"></i>Open', `DASH.jView('${j.id}')`, 'bg-cwBlueLight text-cwBlue'),
            btn('<i class="fa-solid fa-pen mr-1"></i>Edit', `DASH.jOpen('${j.id}')`, 'bg-blue-50 text-blue-700'),
            expd ? '' : btn(j.published === false ? '<i class="fa-solid fa-eye mr-1"></i>Publish' : '<i class="fa-solid fa-eye-slash mr-1"></i>Unpublish', `DASH.jPub('${j.id}')`, j.published === false ? 'bg-emerald-600 text-white' : ''),
            jobIsLive(j) ? btn('<i class="fa-solid fa-arrows-rotate mr-1"></i>Refresh', `DASH.jRefresh('${j.id}')`, 'bg-violet-50 text-violet-700') : '',
            btn('<i class="fa-solid fa-rotate mr-1"></i>Renew', `DASH.jRenew('${j.id}')`, expd || (left != null && left <= 5) ? 'bg-amber-500 text-white' : 'bg-amber-50 text-amber-700'),
            arm('j' + j.id, 'Delete', `DASH.delJ('${j.id}')`)
          ].filter(Boolean).join(' ');
          return [j.id ? (jobPostedAt(j) ? fdate(jobPostedAt(j)) : '—') : '—',
            `<div class="flex items-center gap-2.5 min-w-[180px]">${j.coverUrl ? `<img src="${esc(j.coverUrl)}" alt="" class="w-14 h-10 rounded-lg object-cover border border-slate-200 shrink-0" />` : ''}<div class="min-w-0"><div class="font-bold text-cwNavy">${esc(j.title)}</div><div class="text-[11px] text-slate-500">${esc(j.category || '')} · ${esc(j.type || '')}${j.salary ? ' · ' + esc(j.salary) : ''}${j.location ? ' · ' + esc(j.location) : ''}</div></div></div>`,
            jobBadge(j) + (j.refreshedAt ? `<div class="text-[10px] text-slate-400 mt-1">Refreshed ${fdate(j.refreshedAt)}</div>` : ''),
            e ? `${fdate(e)}<div class="text-[11px] font-bold ${expd ? 'text-red-600' : left <= 5 ? 'text-amber-600' : 'text-slate-400'}">${expd ? 'Expired' : left + (left === 1 ? ' day left' : ' days left')}</div>` : '<span class="text-slate-400">No expiry</span>',
            btn(`<i class="fa-solid fa-user-check mr-1"></i>Matches (${n})`, `DASH.jReco('${j.id}')`, D.jReco === String(j.id) ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-700'),
            `<div class="flex flex-wrap gap-1 min-w-[280px]">${acts}</div>`];
        });
        // edit panel
        const ej = D.jEdit && jobsData.find(j => String(j.id) === String(D.jEdit));
        const f = (id, label, val, readOnly = false) => `<div><label class="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">${label}</label><input id="${id}" value="${esc(val == null ? '' : val)}"${readOnly ? ' readonly title="Managed from your company profile"' : ''} class="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs ${readOnly ? 'bg-slate-100 text-slate-500' : 'bg-white'}"></div>`;
        const sel = (id, label, opts, val) => `<div><label class="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">${label}</label><select id="${id}" class="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white">${(opts.includes(val) || !val ? opts : [val].concat(opts)).map(o => `<option value="${esc(o)}"${o === val ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`;
        const newJobTypeSelect = document.getElementById('new-job-type');
        const types = newJobTypeSelect
          ? [...newJobTypeSelect.options].map(o => o.value)
          : ['Full-time', 'Part-time', 'Freelance', 'Contract', 'Internship'];
        const panel = ej ? `<div class="bg-white rounded-2xl border-2 border-cwBlue/40 p-4 mb-4 no-print"><div class="font-display font-extrabold text-sm text-cwNavy mb-3">Edit job: ${esc(ej.title)}</div>
          <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">${f('je-title', 'Title', ej.title)}${f('je-company', 'Company', ej.company, true)}${sel('je-category', 'Sector / Category', SECTORS, ej.category)}${sel('je-type', 'Type', types, ej.type)}${f('je-salary', 'Salary', ej.salary)}${f('je-location', 'Location', ej.location)}</div>
          <div class="mt-3"><label class="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">Description</label><textarea id="je-description" rows="3" class="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white">${esc(ej.description || '')}</textarea></div>
          <div class="flex gap-2 mt-3">${btn('Save changes', `DASH.jSave('${ej.id}')`, 'bg-cwBlue text-white')}${btn('Cancel', "DASH.jOpen('')")}</div></div>` : '';
        // recommended job seekers for the selected vacancy
        const rj = D.jReco && mineAll.find(j => String(j.id) === String(D.jReco));
        let reco = '';
        if (rj) {
          const ms = jobMatches(rj).slice(0, 6);
          reco = `<div class="bg-gradient-to-br from-cwBlueLight/70 to-white rounded-2xl border-2 border-emerald-300 p-4 mb-4 no-print">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3"><div><div class="font-display font-extrabold text-sm text-cwNavy"><i class="fa-solid fa-wand-magic-sparkles text-cwBlue mr-1"></i>Recommended job seekers for “${esc(rj.title)}”</div><div class="text-[11px] text-slate-500">Published profiles ranked by field, role, skills, work type and location.</div></div>
              <div class="flex gap-2">${btn('See all on Talent Board', `DASH.jTalent('${rj.id}')`, 'bg-cwNavy text-white')}${btn('Close', `DASH.jReco('${rj.id}')`)}</div></div>
            ${ms.length ? `<div class="grid md:grid-cols-2 lg:grid-cols-3 gap-3">${ms.map(({ r, score, why }) => `<div class="bg-white rounded-xl border border-slate-200 p-3 space-y-2">
              <div class="flex items-start gap-2.5">${avatarHtml(r, 'w-10 h-10', 'text-xs', 'bg-cwBlue')}<div class="min-w-0 flex-1"><div class="font-bold text-cwNavy text-xs truncate">${esc(r.ownerName)}</div><div class="text-[11px] text-slate-500 truncate">${esc(r.headline)}</div><div class="text-[10px] text-slate-400 truncate">${esc(r.location)} · ${esc(r.workType)}${r.years ? ' · ' + esc(r.years) + ' yr' : ''}</div></div>
                <button type="button" onclick="DASH.bm('${r.id}')" title="Bookmark" class="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center ${isBookmarked(r.id) ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-400 hover:text-amber-600'}"><i class="${isBookmarked(r.id) ? 'fa-solid' : 'fa-regular'} fa-bookmark text-xs"></i></button></div>
              <div><div class="flex justify-between text-[10px] font-extrabold mb-1"><span class="text-slate-500">Fit for this job</span><span>${score}%</span></div><div class="h-1.5 rounded-full bg-slate-100 overflow-hidden"><div class="h-full rounded-full ${matchTone(score)[1]}" style="width:${score}%"></div></div></div>
              <div class="flex flex-wrap gap-1">${why.slice(0, 3).map(w => `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">${esc(w)}</span>`).join('')}</div>
              ${btn('<i class="fa-solid fa-id-card mr-1"></i>View profile', `DASH.view('${r.id}')`, 'bg-cwNavy text-white')}</div>`).join('')}</div>`
              : '<div class="p-5 text-center text-xs text-slate-500 bg-white rounded-xl border border-dashed border-slate-300">No published profiles fit this vacancy yet. New profiles are checked automatically as they go live.</div>'}</div>`;
        }
        return notice + panel + reco + table('my-jobs', ['Posted','Title','Status','Expires','Recommended','Actions'], rows); },
      spend() { const rows = purchases.filter(p => p.employerId === currentUser.id && inR(p)).map(p => [dstr(p), esc((rById(p.resumeId) || {}).headline || p.resumeId), money(p.amount), esc(p.ref || '—'), esc(p.txnId || (p.free ? 'Free unlock' : '—')), badge(p.status || 'Paid'), btn('<i class="fa-solid fa-file-pdf mr-1"></i>Invoice PDF', `downloadInvoice('${p.id}')`, 'bg-cwRed text-white')]);
        return table('payments', ['Date','Resume','Amount','Reference','Transaction ID','Status','Actions'], rows); }
    }
  };

  function render() {
    const role = currentUser && currentUser.role, tabs = TABS[role]; if (!tabs) return;
    if (!tabs.some(t => t[0] === D.tab)) D.tab = tabs[0][0];
    const title = { admin:'Admin Dashboard', seeker:'Job Seeker Dashboard', employer:'#ClickWorker Employer HR Portal · Dashboard' }[role];
    const pre = (l, a, b) => `<button onclick="DASH.preset(${a},${b})" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-600">${l}</button>`;
    $('dash-root').innerHTML = `<div class="bg-cwNavy text-white sticky top-0 z-10"><div class="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
        <div><div class="font-display font-extrabold text-lg">${title}</div><div class="text-[11px] text-slate-300">${esc(nameOf(currentUser))}</div></div>
        <div class="flex gap-2 no-print">${btn('<i class="fa-solid fa-file-csv mr-1"></i>Export CSV', 'DASH.csv()', 'bg-emerald-500 text-white')}${btn('<i class="fa-solid fa-print mr-1"></i>Print report', 'window.print()', 'bg-white/10 text-white')}${btn('<i class="fa-solid fa-xmark mr-1"></i>Close', 'DASH.close()', 'bg-white/10 text-white')}</div></div></div>
      <div class="max-w-7xl mx-auto px-4 py-5 space-y-4">
        <div class="flex flex-wrap items-end gap-2 no-print">
          <div><label class="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">From</label><input type="date" value="${D.from}" onchange="DASH.range(this.value,null)" class="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"></div>
          <div><label class="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">To</label><input type="date" value="${D.to}" onchange="DASH.range(null,this.value)" class="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"></div>
          ${pre('All time', "''", "''")}${pre('Today', 0, 0)}${pre('Last 7 days', 7, 0)}${pre('Last 30 days', 30, 0)}${pre('This month', -1, 0)}
        </div>
        <div class="text-[11px] text-slate-500">Report period: <b>${D.from || D.to ? (D.from || 'start') + ' → ' + (D.to || 'today') : 'All time'}</b> · generated ${new Date().toLocaleString('en-GB')}</div>
        <div class="flex gap-1.5 overflow-x-auto no-print">${tabs.map(t => `<button onclick="DASH.tab('${t[0]}')" class="px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${D.tab === t[0] ? 'bg-cwBlue text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'}"><i class="fa-solid ${t[2]} mr-1.5"></i>${t[1]}${t[0] === 'approvals' && pendingApprovals().length ? ` <span class="ml-1 px-1.5 py-0.5 rounded-full text-[10px] bg-cwRed text-white">${pendingApprovals().length}</span>` : ''}</button>`).join('')}</div>
        <div>${VIEWS[role][D.tab]()}</div></div>`;
  }
  const save = () => { saveToStorage(STORAGE_KEYS.SELECTIONS, selections); saveToStorage(STORAGE_KEYS.ATS, atsCandidates); saveToStorage(STORAGE_KEYS.PURCHASES, purchases); saveToStorage(STORAGE_KEYS.PAYOUTS, payoutRequests); saveToStorage(STORAGE_KEYS.USERS, users); saveToStorage(STORAGE_KEYS.RESUMES, resumes); };
  const after = msg => { D.arm = ''; save(); fab(); try { refreshTalentViews(); } catch (e) {} try { filterJobs(); } catch (e) {} render(); if (msg) showToast(msg); };
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  // The dashboard is a page under the site menu bar: the header stays visible and usable
  function placeDash() {
    const h = document.querySelector('header'), root = $('dash-root'); if (!h || !root) return;
    root.style.top = Math.max(0, Math.round(h.getBoundingClientRect().bottom)) + 'px';
  }
  window.addEventListener('resize', () => { if (!$('dash-root').classList.contains('hidden')) placeDash(); });
  // Using any menu-bar link (Find Jobs, Job Seeker, Pricing...) leaves the dashboard and goes there
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('header a[href^="#"], #mobile-menu a[href^="#"]');
    if (a && !$('dash-root').classList.contains('hidden')) DASH.close();
  });

  // Resumes the admin scheduled for approval go live automatically once their time arrives
  function runScheduled() {
    const due = resumes.filter(r => !r.published && r.approval === 'pending' && r.scheduledAt && r.scheduledAt <= Date.now());
    if (!due.length) return;
    due.forEach(r => { delete r.scheduledAt; r.published = true; r.approval = 'approved'; r.reviewedAt = Date.now(); r.reviewNote = ''; markRewarded(r); });
    after(`${due.length} scheduled resume${due.length > 1 ? 's' : ''} approved and published`);
  }
  setInterval(runScheduled, 30000); setTimeout(runScheduled, 1500);

  window.DASH = {
    open() { if (!currentUser || !TABS[currentUser.role]) { showToast('Log in to open your dashboard'); return; } D.tab = (currentUser.role === 'admin' && pendingApprovals().length) ? 'approvals' : ''; D.arm = ''; D.prev = ''; render(); placeDash(); $('dash-root').classList.remove('hidden'); document.body.style.overflow = 'hidden'; try { const m = document.getElementById('mobile-menu'); if (m && !m.classList.contains('hidden')) toggleMobileMenu(); } catch (e) {} },
    close() { $('dash-root').classList.add('hidden'); document.body.style.overflow = ''; },
    fq(ns, v) { clearTimeout(window.__rqT); D[ns + 'q'] = v; render(); const i = $(`dash-${ns}q`); if (i) { i.focus(); try { i.setSelectionRange(v.length, v.length); } catch (e) {} } },
    fqLive(ns, v, e) { if (e && e.isComposing) return; clearTimeout(window.__rqT); window.__rqT = setTimeout(() => DASH.fq(ns, v), 300); },
    fcat(ns, v) { D[ns + 'cat'] = v || 'ALL'; render(); },
    fmore(ns) { D[ns + 'More'] = !D[ns + 'More']; render(); },
    fclear(ns) { if (FDEF[ns]) { Object.assign(D, FDEF[ns]); render(); return; } D[ns + 'q'] = ''; D[ns + 'cat'] = 'ALL'; if (ns === 'a') { D.aseeker = ''; D.aname = ''; } render(); },
    note(id) { const r = rById(id); if (!r) return; const t = prompt(`Note to ${applicantName(r) || 'the applicant'} (the Job Seeker sees it on their resume):`, ''); if (t === null || !t.trim()) return;
      (r.notes = r.notes || []).push({ text: t.trim(), at: Date.now(), by: (currentUser && currentUser.name) || 'Admin' }); after(`Note sent to ${r.ownerName || 'the applicant'}`); },
    sched(id) { D.sched = D.sched === id ? '' : id; render(); },
    schedOk(id) { const el = $('dash-sched'), r = rById(id); if (!r || !el || !el.value) { showToast('Pick a date and time first'); return; }
      const t = new Date(el.value).getTime(); if (!(t > Date.now())) { showToast('Choose a time in the future'); return; }
      r.scheduledAt = t; D.sched = ''; after(`Scheduled: "${r.headline}" will be approved and published on ${new Date(t).toLocaleString('en-GB')}`); },
    schedCancel(id) { const r = rById(id); if (r) { delete r.scheduledAt; after('Schedule cancelled'); } },
    hf(key, v) { clearTimeout(window.__hfT); D[key] = v; render(); const i = $('dash-hf-' + key); if (i && i.tagName === 'INPUT') { i.focus(); try { i.setSelectionRange(v.length, v.length); } catch (e) {} } },
    hfLive(key, v, e) { if (e && e.isComposing) return; clearTimeout(window.__hfT); window.__hfT = setTimeout(() => DASH.hf(key, v), 300); },
    tab(t) { D.tab = t; D.arm = ''; D.prev = ''; D.uView = ''; D.uEdit = ''; D.jEdit = ''; D.jReco = ''; render(); },
    preview(id) { viewResumeDetails(id); },
    arm(k) { D.arm = k; render(); },
    range(f, t) { if (f !== null) D.from = f; if (t !== null) D.to = t; render(); },
    preset(a, b) { const n = new Date(); if (a === '') { D.from = ''; D.to = ''; } else if (a === -1) { D.from = ymd(new Date(n.getFullYear(), n.getMonth(), 1)); D.to = ymd(n); } else { D.from = ymd(new Date(n.getTime() - a * 864e5)); D.to = ymd(n); } render(); },
    pr(id, status) { const p = payoutRequests.find(x => x.id === id); if (!p) return; p.status = status; p.processedAt = Date.now(); after(`Payout ${money(p.amount)} → ${status}`); },
    rcpt(id) { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*,.pdf,application/pdf';
      inp.onchange = async () => { const f = inp.files && inp.files[0]; if (!f) return; if (await savePayoutReceipt(id, f)) after('Transaction record uploaded'); };
      inp.click(); },
    async rcptDel(id) { await removePayoutReceipt(id); after('Transaction record removed'); },
    pu(id, status) { const p = purchases.find(x => x.id === id); if (!p) return; if (status) p.status = status; else p.status = p.free ? 'Free' : 'Paid'; after(status ? 'Unlock revoked' : 'Unlock restored'); },
    uCheck(id) { D.uView = id; D.uEdit = ''; render(); },
    uOpen(id) { D.uEdit = id; D.uView = ''; render(); },
    uSearch(v) { D.q = v; render(); },
    uRole(v) { D.role = v; render(); },
    uSave(id) { const u = uById(id); if (!u) return; const g = k => { const el = $('ue-' + k); return el ? el.value.trim() : null; };
      const email = (g('email') || '').toLowerCase();
      if (!email || !/^\S+@\S+\.\S+$/.test(email)) { showToast('Enter a valid email address'); return; }
      if (users.some(x => x.id !== u.id && (x.email || '').toLowerCase() === email)) { showToast('That email is already used by another account'); return; }
      if (u.role === 'employer') { if (!g('company') || !g('contactName')) { showToast('Company and contact name are required'); return; } } else if (!g('name')) { showToast('Name is required'); return; }
      const pw = g('password'); if (pw && pw.length < 4) { showToast('New password must be at least 4 characters'); return; }
      const oldCompany = u.company, oldName = u.name; u.email = email;
      ['name', 'phone', 'skill', 'preference', 'company', 'contactName', 'contactTitle', 'sector', 'companySize'].forEach(k => { const v = g(k); if (v !== null) u[k] = v; });
      if (u.role === 'employer') { const fr = g('freeResumes'); if (fr !== null) u.freeResumes = Math.max(0, parseInt(fr, 10) || 0);
        if (oldCompany && u.company !== oldCompany) jobsData.forEach(j => { if (j.company === oldCompany) j.company = u.company; }); }
      if (u.role === 'seeker') resumes.forEach(r => { if (r.ownerId === u.id) { r.ownerName = u.name; if (u.phone) r.phone = u.phone; r.email = u.email; } });
      if (pw) u.password = pw;
      if (currentUser && currentUser.id === u.id) { currentUser = u; try { renderAuthUI(); } catch (e) {} }
      D.uEdit = ''; after(pw ? 'User updated and password reset' : 'User updated'); },
    jOpen(id) { D.jEdit = id; if (id) D.jReco = ''; render(); },
    async jSave(id) { const j = jobsData.find(x => String(x.id) === String(id)); if (!j) return; const g = k => { const el = $('je-' + k); return el ? el.value.trim() : ''; };
      const fields = { title: g('title'), company: g('company'), category: g('category'), type: g('type'), salary: g('salary'), location: g('location'), description: g('description') };
      if (!fields.title || !fields.company) { showToast('Title and company are required'); return; }
      const bridge = window.cwJobsBridge;
      if (bridge && typeof bridge.updateJob === 'function' && bridge.isApiJobId && bridge.isApiJobId(id)) {
        try {
          await bridge.updateJob(String(id), fields);
          D.jEdit = ''; after('Job updated');
        } catch (err) {
          showToast(bridge.errorMessage ? bridge.errorMessage(err) : ((err && err.message) || 'Could not update this job'));
        }
        return;
      }
      ['title', 'company', 'category', 'type', 'salary', 'location', 'description'].forEach(k => { j[k] = fields[k]; }); D.jEdit = ''; after('Job updated'); },
    sus(id) { const u = uById(id); if (!u || u.role === 'admin') return; u.suspended = !u.suspended; after(u.suspended ? 'Account suspended' : 'Account activated'); },
    delU(id) { const u = uById(id); if (!u || u.role === 'admin') return;
      const gone = resumes.filter(r => r.ownerId === id).map(r => r.id);
      resumes.filter(r => r.ownerId === id).forEach(r => (r.attachments || []).forEach(a => { try { idbDel(a.id).catch(() => {}); } catch (e) {} }));
      resumes = resumes.filter(r => r.ownerId !== id);
      if (u.role === 'employer') jobsData = jobsData.filter(j => j.employerId !== id && !(u.company && j.company === u.company));
      selections = selections.filter(x => x.employerId !== id && !gone.includes(x.resumeId));
      atsCandidates = atsCandidates.filter(c => !gone.includes(c.resumeId) && c.employerId !== id);
      const dead = (chat.threads || []).filter(t => t.seekerId === id || t.employerId === id || gone.includes(t.resumeId)).map(t => t.id);
      chat.threads = (chat.threads || []).filter(t => !dead.includes(t.id)); chat.messages = (chat.messages || []).filter(m => !dead.includes(m.threadId));
      users = users.filter(x => x.id !== id); if (D.uView === id || D.uEdit === id) { D.uView = ''; D.uEdit = ''; }
      try { renderChatBadge(); } catch (e) {} after('User and related data deleted'); },
    pub(id) { const r = rById(id); if (!r) return; r.published = !r.published; r.approval = r.published ? 'approved' : 'none'; if (r.published) { r.reviewedAt = Date.now(); r.reviewNote = ''; markRewarded(r); } after(r.published ? 'Resume published' : 'Resume unpublished'); },
    approve(id) { const r = rById(id); if (!r) return; delete r.scheduledAt; r.published = true; r.approval = 'approved'; r.reviewedAt = Date.now(); r.reviewNote = ''; markRewarded(r); if (D.prev === id) D.prev = ''; after(`Approved. "${r.headline}" is now live on the Talent Board`); },
    reject(id) { const r = rById(id); if (!r) return; /* schedule is cleared only if rejected */ const note = prompt('Reason for rejecting this resume (the Job Seeker will see it):', ''); if (note === null) return;
      delete r.scheduledAt; r.published = false; r.approval = 'rejected'; r.reviewedAt = Date.now(); r.reviewNote = note.trim(); if (D.prev === id) D.prev = ''; after('Publish request rejected'); },
    seekerPub(id) { toggleResumePublish(id); render(); },
    delR(id) { resumes = resumes.filter(r => r.id !== id); after('Resume deleted'); },
    delJ(id) { jobsData = jobsData.filter(j => String(j.id) !== String(id)); if (D.jReco === String(id)) D.jReco = ''; if (D.jEdit === String(id)) D.jEdit = ''; after('Job deleted'); },
    jView(id) { const j = jobsData.find(x => String(x.id) === String(id)); if (!j) return; DASH.close(); openJobModal(j.id); },
    jPub(id) { const j = jobsData.find(x => String(x.id) === String(id)); if (!j) return;
      if (jobIsExpired(j)) { showToast('This job expired. Renew it to publish again.'); return; }
      j.published = j.published === false; after(j.published ? 'Job published on the job board' : 'Job unpublished. Job seekers no longer see it'); },
    jRenew(id) { const j = jobsData.find(x => String(x.id) === String(id)); if (!j) return;
      j.postedAt = jobPostedAt(j) || Date.now(); j.expiresAt = Math.max(Date.now(), jobExpiresAt(j) || 0) + JOB_LIFE_DAYS * DAY_MS; j.published = true;
      after(`Renewed. Live until ${fdate(j.expiresAt)}`); },
    jRenewAll() { let n = 0; jobsData.forEach(j => { if ((j.employerId === currentUser.id || (currentUser.company && j.company === currentUser.company)) && (jobIsExpired(j) || (jobDaysLeft(j) != null && jobDaysLeft(j) <= 5))) {
        j.postedAt = jobPostedAt(j) || Date.now(); j.expiresAt = Math.max(Date.now(), jobExpiresAt(j) || 0) + JOB_LIFE_DAYS * DAY_MS; j.published = true; n++; } });
      after(n ? `Renewed ${n} job${n > 1 ? 's' : ''} for ${JOB_LIFE_DAYS} days` : 'No jobs need renewal'); },
    jRefresh(id) { const j = jobsData.find(x => String(x.id) === String(id)); if (!j) return;
      if (!jobIsLive(j)) { showToast('Only live jobs can be refreshed. Renew or publish it first.'); return; }
      const wait = j.refreshedAt ? DAY_MS - (Date.now() - j.refreshedAt) : 0;
      if (wait > 0) { showToast(`Already refreshed today. Try again in ${Math.ceil(wait / 36e5)} hour(s).`); return; }
      j.refreshedAt = Date.now(); jobsData = [j].concat(jobsData.filter(x => x !== j)); after('Refreshed. Your job is back at the top of the job board'); },
    jReco(id) { D.jReco = D.jReco === String(id) ? '' : String(id); D.jEdit = ''; render(); },
    jTalent(id) { recoJobId = isNaN(+id) ? id : +id; DASH.close(); renderTalentBoard(); const t = $('talent'); if (t) t.scrollIntoView({ behavior: 'smooth' }); },
    bm(id) { toggleBookmarkResume(id); render(); },
    req() { requestPayout(); render(); },
    promoGo() { const t = $('talent'); if (t) t.scrollIntoView({ behavior: 'smooth' }); },
    promoClose() { promoClosed = true; try { sessionStorage.setItem('cw_promo_closed', '1'); } catch (e) {} renderPromo(); },
    view(id) { DASH.close(); viewResumeDetails(id); },
    csv() { const cols = TABLE.cols.map((c, i) => [c, i]).filter(c => c[0] !== 'Actions'); if (!TABLE.rows.length) { showToast('Nothing to export in this tab'); return; }
      const clean = h => String(h).replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
      const q = v => '"' + clean(v).replace(/"/g, '""') + '"';
      const text = [cols.map(c => q(c[0])).join(',')].concat(TABLE.rows.map(r => cols.map(c => q(r[c[1]])).join(','))).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type:'text/csv;charset=utf-8' }));
      a.download = `clickworker-${TABLE.name}-${ymd(new Date())}.csv`; document.body.appendChild(a); a.click(); a.remove(); showToast('Report downloaded'); }
  };


  function showEmployerWelcome(u) {
    const kh = currentLang === 'kh', n = u.freeResumes || 0;
    const T = kh
      ? { h: 'សូមស្វាគមន៍', sub: `ក្រុមហ៊ុន ${u.company || ''}`, free: `អ្នកទទួលបានប្រវត្តិរូបឥតគិតថ្លៃ ${n}`, steps: ['រកមើលបេក្ខជនលើ Talent Board', 'ចុច «ដោះសោប្រវត្តិរូប» លើអ្នកដែលអ្នកចាប់អារម្មណ៍', 'មើលទំនាក់ទំនង ផ្ញើសារ ហើយជ្រើសរើសជួល'], go: 'ចាប់ផ្តើមរកបេក្ខជន' }
      : { h: 'Welcome', sub: u.company || 'Employer HR', free: `You have ${n} free resume unlocks`, steps: ['Browse candidates on the Talent Board', 'Press “Unlock resume” on the ones you are interested in', 'See contact details, message them and select to hire'], go: 'Browse candidates' };
    let m = $('emp-welcome'); if (m) m.remove();
    m = document.createElement('div'); m.id = 'emp-welcome'; m.className = 'fixed inset-0 z-[95] bg-black/50 flex items-center justify-center p-4';
    m.innerHTML = `<div class="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl">
      <div class="bg-cwNavy text-white p-6 text-center"><div class="w-14 h-14 mx-auto rounded-2xl bg-emerald-500 flex items-center justify-center text-2xl mb-3"><i class="fa-solid fa-gift"></i></div>
        <div class="font-display font-extrabold text-xl">${T.h}!</div><div class="text-xs text-slate-300 mt-0.5">${esc(T.sub)}</div>
        <div class="inline-block mt-3 px-3 py-1 rounded-full bg-emerald-500 text-white text-xs font-extrabold">${T.free}</div></div>
      <ol class="p-6 space-y-3">${T.steps.map((t, i) => `<li class="flex gap-3 items-start"><span class="w-7 h-7 shrink-0 rounded-full bg-cwBlue text-white text-xs font-extrabold flex items-center justify-center">${i + 1}</span><span class="text-sm text-slate-700 pt-0.5">${t}</span></li>`).join('')}</ol>
      <div class="px-6 pb-6"><button id="emp-welcome-go" class="w-full py-3 rounded-xl bg-cwRed hover:bg-cwRedDark text-white font-bold text-sm"><i class="fa-solid fa-magnifying-glass mr-1.5"></i>${T.go}</button></div></div>`;
    document.body.appendChild(m);
    $('emp-welcome-go').onclick = () => { m.remove(); const t = $('talent'); if (t) t.scrollIntoView({ behavior: 'smooth' }); };
  }

  // ---- Promotion bar for new Employer HR users --------------------------------
  let promoClosed = false;
  try { promoClosed = sessionStorage.getItem('cw_promo_closed') === '1'; } catch (e) {}
  function renderPromo() {
    const el = $('promo-bar'); if (!el) return;
    const emp = currentUser && currentUser.role === 'employer', guest = !currentUser;
    const left = emp ? freeUnlocksLeft() : FREE_EMPLOYER_RESUMES;
    if (promoClosed || !(guest || (emp && left > 0))) { el.classList.add('hidden'); return; }
    const kh = currentLang === 'kh';
    const msg = kh
      ? (emp ? `អ្នកនៅសល់ប្រវត្តិរូបឥតគិតថ្លៃ <b>${left}</b> — ដោះសោឥឡូវនេះ!` : `និយោជក / HR ថ្មី៖ ទទួលបានប្រវត្តិរូប <b>${FREE_EMPLOYER_RESUMES} ឥតគិតថ្លៃ</b> ដោះសោទំនាក់ទំនងបេក្ខជន!`)
      : (emp ? `You have <b>${left} free resume unlock${left === 1 ? '' : 's'}</b> left. Use them now!` : `New Employer HR? Get <b>${FREE_EMPLOYER_RESUMES} resumes FREE</b> and unlock candidates’ contact details!`);
    const cta = kh ? (emp ? 'ដោះសោប្រវត្តិរូបឥតគិតថ្លៃ' : 'បង្កើតគណនីនិយោជក') : (emp ? 'Unlock resume • FREE' : 'Create Employer HR account');
    const act = emp ? "DASH.promoGo()" : "openAuthModal('register','employer')";
    el.classList.remove('hidden');
    el.innerHTML = `<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center pr-10">
        <span class="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold"><span class="px-2 py-0.5 rounded-md bg-amber-400 text-cwNavy text-[10px] font-extrabold uppercase tracking-wider">${kh ? 'ផ្សព្វផ្សាយ' : 'Special offer'}</span><i class="fa-solid fa-gift"></i><span>${msg}</span></span>
        <button onclick="${act}" class="px-4 py-1.5 rounded-full bg-white text-cwNavy hover:bg-amber-300 text-xs font-extrabold transition whitespace-nowrap"><i class="fa-solid fa-lock-open mr-1.5"></i>${cta}</button>
      </div>
      <button onclick="DASH.promoClose()" aria-label="Close" title="Close" class="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full hover:bg-white/20 text-white/80 text-xs"><i class="fa-solid fa-xmark"></i></button>`;
  }
  const toggleHowLink = () => document.querySelectorAll('[data-nav-how]').forEach(a => a.classList.toggle('!hidden', !!currentUser));
  const fab = () => { $('nav-dash-btn').classList.toggle('hidden', !(currentUser && TABS[currentUser.role]));
    const n = currentUser && currentUser.role === 'admin' ? pendingApprovals().length : 0, b = $('dash-pend-badge');
    if (b) { b.textContent = n; b.classList.toggle('hidden', !n); b.classList.toggle('inline-flex', !!n); } };
  const _auth = renderAuthUI; renderAuthUI = function () { _auth.apply(this, arguments); fab(); renderPromo(); toggleHowLink(); if (!currentUser) DASH.close(); };
  const _route = routeAfterAuth; routeAfterAuth = function (u, isNew) { if (u.role === 'admin') { setTimeout(() => DASH.open(), 150); return; } if (u.role === 'employer' && isNew) { setTimeout(() => showEmployerWelcome(u), 150); return; } _route(u, isNew); };
  fab(); renderPromo(); toggleHowLink();
})();

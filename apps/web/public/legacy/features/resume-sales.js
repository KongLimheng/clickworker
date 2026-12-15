    // =====================================================================
    // RESUME SALES: auto-price ($1–$25) and pay via the Clickworker KHQR
    // =====================================================================
    // Paste the official Clickworker KHQR image here (data URI or image path). Until then a placeholder is shown.
    const CLICKWORKER_KHQR = '';
    let purchases = loadFromStorage(STORAGE_KEYS.PURCHASES, []);
    let payingResumeId = null;
    const PRICE_MIN = 1, PRICE_MAX = 25;
    const FREE_EMPLOYER_RESUMES = 5;   // free resume unlocks given to every new Employer / HR account
    // Free unlocks left = allowance given at sign-up minus the free unlocks already used (older accounts have no allowance).
    function freeUnlocksLeft() {
      if (!isEmployer()) return 0;
      const used = purchases.filter(p => p.employerId === currentUser.id && p.free && p.status !== 'Refunded').length;
      return Math.max(0, (currentUser.freeResumes || 0) - used);
    }

    // Price = $1 base + role (max $10) + experience (max $8) + skills (max $3) + languages (max $3), clamped to $1–$25.
    function resumePriceInfo(r) {
      const h = String(r.headline || '').toLowerCase();
      let role = 0, roleLabel = 'Entry / support role';
      if (/\b(head|director|chief|vp|president|ceo|cfo|cto|general manager)\b/.test(h)) { role = 8; roleLabel = 'Executive / head'; }
      else if (/\b(manager|lead|senior|principal|architect|supervisor)\b/.test(h)) { role = 5; roleLabel = 'Manager / senior'; }
      else if (/\b(engineer|specialist|analyst|accountant|designer|developer|officer|consultant|executive|coordinator)\b/.test(h)) { role = 3; roleLabel = 'Professional / specialist'; }
      const catW = SECTOR_PRICE_WEIGHT[r.category] || 1;
      const years = parseFloat((String(r.years || '').match(/\d+(\.\d+)?/) || [0])[0]) || 0;
      const skillN = String(r.skills || '').split(/[,;\n]/).map(x => x.trim()).filter(Boolean).length;
      const langN = String(r.languages || '').split(/[,;\/&\n]|\band\b/i).map(x => x.trim()).filter(Boolean).length;
      const parts = [
        ['Base price', 1],
        [`Role (${roleLabel}, ${r.category || 'General'})`, role + catW],
        [`Experience (${years} yr${years === 1 ? '' : 's'})`, Math.min(8, years * 0.55)],
        [`Skills (${skillN})`, Math.min(3, skillN * 0.25)],
        [`Languages (${langN})`, Math.min(3, Math.max(0, langN - 1))]
      ];
      const raw = parts.reduce((s, p) => s + p[1], 0);
      const total = Math.min(PRICE_MAX, Math.max(PRICE_MIN, Math.round(raw * 2) / 2));
      return { total, parts };
    }
    const resumePrice = r => resumePriceInfo(r).total;
    const hasPurchased = r => !!(r && isEmployer() && purchases.some(p => p.resumeId === r.id && p.employerId === currentUser.id && p.status !== 'Refunded'));

    function priceBadgeHtml(r) {
      return hasPurchased(r)
        ? '<span class="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold"><i class="fa-solid fa-lock-open"></i> Unlocked</span>'
        : freeUnlocksLeft() > 0
          ? '<span class="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-extrabold">FREE</span>'
          : `<span class="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-extrabold">$${resumePrice(r).toFixed(2)}</span>`;
    }
    function lockedContactHtml(r) {
      return `<div class="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
        <span class="text-[11px] text-slate-500"><i class="fa-solid fa-lock w-4 text-slate-400"></i> Contact details locked</span>
        <button onclick="openPayModal('${r.id}')" class="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-cwNavy text-[11px] font-extrabold">Unlock • ${freeUnlocksLeft() > 0 ? 'FREE' : '$' + resumePrice(r).toFixed(2)}</button>
      </div>`;
    }

    function openPayModal(id) {
      if (!isEmployer()) { openAuthModal('login', 'employer'); showToast('Log in with an Employer account to buy resumes'); return; }
      const r = resumes.find(x => x.id === id); if (!r) return;
      if (hasPurchased(r)) { viewResumeDetails(id); return; }
      payingResumeId = id;
      const info = resumePriceInfo(r);
      if (freeUnlocksLeft() > 0) {
        closeResumeDetails();
        document.getElementById('pay-card').classList.remove('pay-wide');
        document.getElementById('pay-body').innerHTML = `
          <div class="pay-head bg-cwNavy text-white flex items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-300">Unlock full resume</div>
              <div class="font-display font-extrabold text-base truncate">${esc(r.headline)}</div>
              <div class="text-xs text-slate-300 truncate">${esc(applicantName(r))}</div>
            </div>
            <button type="button" onclick="closePayModal()" class="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="pay-scroll space-y-4">
            <div class="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-center">
              <div class="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700"><i class="fa-solid fa-gift mr-1"></i> New employer welcome offer</div>
              <div class="font-display font-extrabold text-3xl text-emerald-700 mt-1">FREE</div>
              <div class="text-xs text-slate-600 mt-1">Normal price <span class="line-through">$${info.total.toFixed(2)}</span> • You have <b class="text-cwNavy">${freeUnlocksLeft()}</b> free resume${freeUnlocksLeft() === 1 ? '' : 's'} left</div>
            </div>
          </div>
          <div class="pay-foot"><button type="button" onclick="confirmFreeUnlock()" class="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm transition">Use 1 free unlock</button></div>`;
        const fm = document.getElementById('pay-modal'); fm.classList.remove('hidden'); fm.classList.add('flex');
        return;
      }
      const ref = `CW-${String(r.id).replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(-6)}-${String(currentUser.id).replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(-4)}`;
      const inp = 'w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-cwBlue';
      const qr = CLICKWORKER_KHQR
        ? `<img src="${CLICKWORKER_KHQR}" alt="Clickworker KHQR" class="w-full h-full object-contain" />`
        : '<div class="text-center text-slate-400 px-3"><i class="fa-solid fa-qrcode text-4xl"></i><div class="text-[11px] mt-2 font-semibold">Clickworker KHQR not set yet</div></div>';
      closeResumeDetails();
      document.getElementById('pay-card').classList.add('pay-wide');
      document.getElementById('pay-body').innerHTML = `
        <div class="pay-head bg-cwNavy text-white flex items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-300">Unlock full resume</div>
            <div class="font-display font-extrabold text-base sm:text-lg truncate">${esc(r.headline)}</div>
            <div class="text-xs text-slate-300 truncate">${esc(applicantName(r))}</div>
          </div>
          <div class="hidden sm:block text-right shrink-0"><div class="text-[10px] font-bold uppercase text-slate-300">Total</div><div class="font-display font-extrabold text-xl">$${info.total.toFixed(2)}</div></div>
          <button type="button" aria-label="Close" onclick="closePayModal()" class="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <form onsubmit="confirmPayment(event)" class="pay-form">
          <div class="pay-scroll">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6 items-start">
              <div class="space-y-3 min-w-0">
                <div class="text-xs font-extrabold uppercase tracking-wider text-slate-500">Price breakdown</div>
                <div class="rounded-2xl border border-slate-200 divide-y divide-slate-100 text-xs overflow-hidden">
                  ${info.parts.map(p => `<div class="flex items-start justify-between gap-3 px-3 py-2.5 text-slate-600"><span class="min-w-0 break-words">${esc(p[0])}</span><span class="font-semibold shrink-0">$${p[1].toFixed(2)}</span></div>`).join('')}
                  <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-3 bg-amber-50"><span class="font-extrabold text-cwNavy min-w-0">Auto price <span class="font-normal text-slate-500 block sm:inline">(rounded to $0.50, range $1–$25)</span></span><span class="font-display font-extrabold text-xl text-cwNavy">$${info.total.toFixed(2)}</span></div>
                </div>
                <ul class="text-xs text-slate-600 space-y-1.5">
                  <li><i class="fa-solid fa-check text-emerald-500 mr-1.5"></i>Full experience, education &amp; certificates</li>
                  <li><i class="fa-solid fa-check text-emerald-500 mr-1.5"></i>Phone, email, Telegram &amp; LinkedIn</li>
                  <li><i class="fa-solid fa-check text-emerald-500 mr-1.5"></i>Attached CV files</li>
                </ul>
              </div>
              <div class="space-y-4 min-w-0">
                <div class="flex flex-col items-center gap-2">
                  <div class="pay-qr rounded-2xl border border-slate-200 bg-white flex items-center justify-center overflow-hidden p-1.5">${qr}</div>
                  <div class="text-[11px] sm:text-xs text-slate-500 text-center">Scan with ABA, ACLEDA, Wing or any KHQR-supported app and pay <b class="text-cwNavy">$${info.total.toFixed(2)}</b>.</div>
                </div>
                <div class="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-2">
                  <div class="min-w-0"><div class="text-[10px] font-bold uppercase text-slate-500">Put this in the payment note</div><div class="font-extrabold text-cwNavy text-sm break-all">${ref}</div></div>
                  <button type="button" onclick="try{navigator.clipboard.writeText('${ref}');showToast('Payment note copied')}catch(e){}" class="px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 shrink-0"><i class="fa-regular fa-copy"></i> Copy</button>
                </div>
                <div>
                  <label for="pay-txn" class="block text-xs font-bold text-slate-700 mb-1">Transaction ID *</label>
                  <input id="pay-txn" class="${inp}" required placeholder="From your banking app receipt" autocomplete="off" />
                </div>
              </div>
            </div>
          </div>
          <div class="pay-foot grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-2">
            <button type="button" onclick="closePayModal()" class="hidden sm:block px-5 py-3 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50">Cancel</button>
            <button type="submit" class="w-full py-3 rounded-xl bg-cwRed hover:bg-cwRedDark text-white font-bold text-sm transition">I have paid $${info.total.toFixed(2)} • Unlock resume</button>
          </div>
          <input type="hidden" id="pay-ref" value="${ref}" />
        </form>`;
      const m = document.getElementById('pay-modal'); m.classList.remove('hidden'); m.classList.add('flex');
    }
    function closePayModal() {
      const m = document.getElementById('pay-modal'); m.classList.add('hidden'); m.classList.remove('flex');
      payingResumeId = null;
    }
    function confirmPayment(e) {
      e.preventDefault();
      const r = resumes.find(x => x.id === payingResumeId);
      if (!r || !isEmployer()) return;
      const txn = document.getElementById('pay-txn').value.trim();
      if (txn.length < 4) { showToast('Enter the transaction ID from your payment receipt'); return; }
      const info = resumePriceInfo(r);
      purchases.unshift({
        id: `PU-${Date.now()}`, resumeId: r.id, employerId: currentUser.id, company: currentUser.company || '',
        amount: info.total, ownerId: r.ownerId, ownerShare: cents(info.total * OWNER_SHARE), ref: document.getElementById('pay-ref').value, txnId: txn, status: 'Paid', createdAt: Date.now()
      });
      saveToStorage(STORAGE_KEYS.PURCHASES, purchases);
      const id = r.id;
      closePayModal();
      refreshTalentViews();
      showToast(`Resume unlocked • $${info.total.toFixed(2)} paid via KHQR`);
      viewResumeDetails(id);
    }

    function confirmFreeUnlock() {
      const r = resumes.find(x => x.id === payingResumeId);
      if (!r || !isEmployer() || freeUnlocksLeft() < 1) return;
      purchases.unshift({
        id: `PU-${Date.now()}`, resumeId: r.id, employerId: currentUser.id, company: currentUser.company || '',
        amount: 0, listPrice: resumePriceInfo(r).total, ownerId: r.ownerId, ownerShare: 0, free: true, status: 'Free', createdAt: Date.now()
      });
      saveToStorage(STORAGE_KEYS.PURCHASES, purchases);
      const id = r.id, left = freeUnlocksLeft();
      closePayModal();
      refreshTalentViews();
      showToast(`Resume unlocked free • ${left} free unlock${left === 1 ? '' : 's'} left`);
      try { renderPromo(); } catch (e) {}
      viewResumeDetails(id);
    }

    // What employers see before paying: a short preview and the price.
    // ---- Sector-based portfolio templates (colour, icon, wording per applicant sector) ----
    const SECTOR_THEMES = {
      tech:      { icon: 'fa-code',            g: ['#0f172a', '#1e3a8a', '#0891b2'], accent: '#0891b2', soft: '#ecfeff', tag: 'Technical talent',      skills: 'Tech stack & tools',   exp: 'Projects & career',   ask: ['Hands-on technical test or portfolio review', 'Tools, systems and certifications used', 'How they troubleshoot and document work'] },
      business:  { icon: 'fa-chart-line',      g: ['#0f172a', '#1d4ed8', '#6366f1'], accent: '#4f46e5', soft: '#eef2ff', tag: 'Business & finance',    skills: 'Core competencies',    exp: 'Career & results',    ask: ['Targets, KPIs and results achieved', 'Reporting, accuracy and compliance habits', 'Client or stakeholder handling'] },
      people:    { icon: 'fa-people-group',    g: ['#312e81', '#6d28d9', '#0d9488'], accent: '#7c3aed', soft: '#f5f3ff', tag: 'People & services',     skills: 'Core competencies',    exp: 'Career & impact',     ask: ['Examples of handling people or cases', 'Policy, labor-law or process knowledge', 'Communication in Khmer and English'] },
      creative:  { icon: 'fa-palette',         g: ['#831843', '#db2777', '#f97316'], accent: '#db2777', soft: '#fdf2f8', tag: 'Creative & lifestyle',  skills: 'Creative toolkit',     exp: 'Work & campaigns',    ask: ['Portfolio or sample work', 'Software and creative tools used', 'Turnaround time and feedback handling'] },
      industrial:{ icon: 'fa-industry',        g: ['#1f2937', '#b45309', '#f59e0b'], accent: '#d97706', soft: '#fffbeb', tag: 'Operations & production', skills: 'Operational skills', exp: 'Career & operations', ask: ['Safety, quality and shift experience', 'Team size and output managed', 'Equipment, systems or standards known'] },
      hospitality:{ icon: 'fa-bell-concierge', g: ['#7f1d1d', '#e11d48', '#f59e0b'], accent: '#e11d48', soft: '#fff1f2', tag: 'Hospitality & service', skills: 'Service skills',       exp: 'Career & service',    ask: ['Guest or customer service examples', 'Shift flexibility and languages', 'Handling busy or difficult situations'] },
      health:    { icon: 'fa-heart-pulse',     g: ['#064e3b', '#059669', '#14b8a6'], accent: '#059669', soft: '#ecfdf5', tag: 'Healthcare & care',     skills: 'Clinical & care skills', exp: 'Career & practice', ask: ['Licences, registration and training', 'Patient or customer care experience', 'Record keeping and safety standards'] }
    };
    const SECTOR_THEME_MAP = {
      'Information Technology & Software': 'tech', 'Telecom & Digital Services': 'tech', 'Engineering & CAD': 'tech', 'Automotive & Machinery': 'tech', 'Energy, Oil & Utilities': 'tech',
      'Marketing & Sales': 'business', 'Banking, Finance & Microfinance': 'business', 'Accounting & Audit': 'business', 'Insurance': 'business', 'Import, Export & Trading': 'business', 'Retail, FMCG & Supermarket': 'business',
      'Human Resources & Recruitment': 'people', 'Education & Training': 'people', 'NGO, Development & Government': 'people', 'Legal & Compliance': 'people', 'Customer Service & Call Center': 'people',
      'Design, Media & Creative': 'creative', 'Sports & Lifestyle': 'creative',
      'Manufacturing & Production': 'industrial', 'Garment, Textile & Footwear': 'industrial', 'Construction & Real Estate': 'industrial', 'Logistics, Transport & Supply Chain': 'industrial', 'Agriculture & Agro-Industry': 'industrial', 'Security & Facility Services': 'industrial',
      'Admin & Hospitality': 'hospitality', 'Hotel, Tourism & Travel': 'hospitality', 'Food & Beverage': 'hospitality',
      'Healthcare, Pharmacy & Medical': 'health'
    };
    const themeOf = r => SECTOR_THEMES[SECTOR_THEME_MAP[r && r.category] || 'business'];
    const themeGradient = th => `background:linear-gradient(120deg,${th.g[0]} 0%,${th.g[1]} 55%,${th.g[2]} 100%)`;

    function renderLockedResume(r) {
      const info = resumePriceInfo(r), th = themeOf(r);
      const price = '$' + info.total.toFixed(2);
      const exp = r.experience || [], edu = r.education || [], certs = r.certs || [];
      const comp = String(r.skills || '').split(/[,;\n]/).map(x => x.trim()).filter(Boolean);
      const langs = String(r.languages || '').split(/[,;|\/·]|\band\b/i).map(x => x.trim()).filter(Boolean);
      const sum = String(r.summary || '');
      const cut = sum.length > 320 ? sum.slice(0, 320).trimEnd() : sum;
      const chip = (tx, c = 'bg-slate-100 text-slate-600') => `<span class="px-2.5 py-1 rounded-lg text-[11px] font-bold ${c}">${esc(tx)}</span>`;
      const h = (icon, t) => `<div class="pf-h"><i class="fa-solid ${icon}" style="color:${th.accent}"></i>${t}</div>`;
      const blur = t => `<span class="select-none" style="filter:blur(5px)" aria-hidden="true">${t}</span>`;
      const bar = w => `<div class="h-2 rounded bg-slate-200" style="width:${w}%"></div>`;
      const stat = (icon, val, label) => `<div class="rounded-2xl bg-white border border-slate-200 p-3 sm:p-4 flex items-center gap-3 min-w-0">
          <span class="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center" style="background:${th.soft};color:${th.accent}"><i class="fa-solid ${icon}"></i></span>
          <div class="min-w-0"><div class="font-display font-extrabold text-base sm:text-lg text-cwNavy leading-tight truncate">${esc(val)}</div><div class="text-[11px] font-semibold text-slate-500 truncate">${label}</div></div></div>`;
      const lockRow = (icon, fake) => `<div class="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/70 border border-slate-200 text-sm text-slate-600"><span class="w-8 h-8 shrink-0 rounded-lg bg-slate-100 text-slate-400 flex items-center justify-center"><i class="${icon}"></i></span><span class="truncate flex-1">${blur(fake)}</span><i class="fa-solid fa-lock text-slate-300 text-xs"></i></div>`;
      const tabBtn = (k, icon, t) => `<button type="button" onclick="pfGo('${k}')" class="shrink-0 px-3.5 py-2 rounded-full text-xs font-bold text-slate-600 hover:bg-slate-100 transition whitespace-nowrap"><i class="fa-solid ${icon} mr-1.5" style="color:${th.accent}"></i>${t}</button>`;
      const fact = (k, v) => v ? `<div class="flex items-start justify-between gap-3 py-2 border-b border-slate-100 last:border-0 text-xs"><span class="font-bold text-slate-500 shrink-0">${k}</span><span class="font-semibold text-cwNavy text-right break-words min-w-0">${esc(v)}</span></div>` : '';
      const btn2 = 'px-4 py-2.5 rounded-xl text-sm font-bold transition text-center ';

      const expRows = (exp.length ? exp.slice(0, 4) : [{ title: r.headline }]).map(e => `<li class="relative pl-6 sm:pl-8 pb-5 last:pb-0">
          <span class="absolute left-0 top-1.5 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-4" style="border-color:${th.accent}"></span>
          <div class="pf-card">
            <div class="font-display font-extrabold text-sm sm:text-base text-cwNavy break-words">${esc(e.title)}</div>
            <div class="text-sm font-bold mt-0.5" style="color:${th.accent}">${blur('Company name hidden')}</div>
            <div class="text-[11px] text-slate-500 mt-1">${blur('Month 0000 – Present')}</div>
            <div class="space-y-2 mt-3">${bar(95)}${bar(80)}${bar(60)}</div>
          </div></li>`).join('');

      document.getElementById('rd-card').classList.add('rd-wide');
      document.getElementById('rd-body').innerHTML = `
        <div class="pf-scroll" id="pf-scroll">
          <div class="relative bg-white">
            <div class="h-28 sm:h-36 relative overflow-hidden" style="${themeGradient(th)}">
              <i class="fa-solid ${th.icon} absolute -right-3 -bottom-6 text-white/10" style="font-size:9rem"></i>
              <div class="absolute top-3 left-4 sm:left-8 text-[11px] font-extrabold uppercase tracking-wider text-white/90"><i class="fa-solid ${th.icon} mr-1.5"></i>${esc(th.tag)}</div>
              <div class="absolute top-3 right-3 flex gap-2">
                ${rdBmBtn(r.id)}
                <button type="button" onclick="openShare('talent', '${r.id}')" title="Share applicant" aria-label="Share applicant" class="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/30 text-white flex items-center justify-center"><i class="fa-solid fa-share-nodes"></i></button>
                <button type="button" onclick="closeResumeDetails()" title="Close" aria-label="Close" class="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/30 text-white flex items-center justify-center"><i class="fa-solid fa-xmark"></i></button>
              </div>
            </div>
            <div class="relative z-10 px-4 sm:px-8 pb-5 -mt-12 sm:-mt-14 flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-5">
              <div class="rounded-3xl ring-4 ring-white shadow-lg overflow-hidden shrink-0 w-28 h-36 sm:w-[8.25rem] sm:h-[10.5rem] bg-white [&>img]:object-top">${avatarHtml(r, 'w-full h-full', 'text-2xl', 'bg-white', 'rounded-3xl')}</div>
              <div class="min-w-0 flex-1 sm:pt-[4.25rem]">
                <h3 class="font-display font-extrabold text-xl sm:text-2xl text-cwNavy break-words">${esc(applicantName(r))}</h3>
                <p class="text-sm sm:text-base font-semibold break-words" style="color:${th.accent}">${esc(r.headline)}</p>
                <div class="flex flex-wrap gap-1.5 mt-2">${chip(r.category, 'bg-slate-100 text-slate-700')}${chip(r.workType, 'bg-cwRedLight text-cwRed')}${r.location ? chip(r.location) : ''}${chip('Available', 'bg-emerald-50 text-emerald-700')}</div>
              </div>
              <div class="flex flex-col sm:items-end gap-2.5 sm:shrink-0 sm:pt-[4.25rem] min-w-0">
              <div class="grid grid-cols-2 sm:flex gap-2">
                <button onclick="closeResumeDetails(); startChatWithResume('${r.id}')" class="${btn2}border text-xs" style="border-color:${th.accent};color:${th.accent}"><i class="fa-solid fa-comments"></i> Message</button>
                <button onclick="openPayModal('${r.id}')" class="${btn2}bg-cwRed hover:bg-cwRedDark text-white text-xs"><i class="fa-solid fa-lock-open"></i> Unlock ${price}</button>
              </div>
              ${headerFilesHtml(r, true)}
              </div>
            </div>
          </div>

          <div class="sticky top-0 z-10 bg-white/95 backdrop-blur border-y border-slate-200">
            <div class="pf-tabs flex gap-1 overflow-x-auto px-3 sm:px-6 py-2">
              ${tabBtn('about', 'fa-user', 'About')}${tabBtn('experience', 'fa-briefcase', 'Experience')}${tabBtn('education', 'fa-graduation-cap', 'Education')}${tabBtn('contact', 'fa-address-card', 'Contact')}
            </div>
          </div>

          <div class="p-3 sm:p-6 lg:p-8 space-y-4 sm:space-y-6">
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
              ${stat('fa-business-time', r.years ? r.years + '+ yrs' : '—', 'Experience')}
              ${stat('fa-briefcase', String(exp.length || '—'), 'Positions held')}
              ${stat('fa-graduation-cap', String(edu.length || '—'), 'Education')}
              ${stat('fa-language', String(langs.length || '—'), 'Languages')}
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 items-start">
              <div class="lg:col-span-2 space-y-4 sm:space-y-6 min-w-0">
                <section id="pf-about" class="pf-card scroll-mt-16">
                  ${h('fa-user', 'Professional profile')}
                  <p class="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap break-words">${esc(cut || 'No summary provided.')}${sum.length > cut.length ? '… ' + blur('the rest of the profile is hidden until unlock') : ''}</p>
                </section>
                ${comp.length ? `<section class="pf-card">${h('fa-bolt', th.skills)}<div class="flex flex-wrap gap-1.5">${comp.slice(0, 8).map(c => `<span class="px-2.5 py-1 rounded-lg text-[11px] font-bold break-words" style="background:${th.soft};color:${th.accent}">${esc(c)}</span>`).join('')}${comp.length > 8 ? `<span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 text-[11px] font-bold"><i class="fa-solid fa-lock mr-1"></i>+${comp.length - 8} more</span>` : ''}</div></section>` : ''}
                <section id="pf-experience" class="scroll-mt-16">
                  ${h('fa-briefcase', th.exp)}
                  <ol class="relative border-l-2 ml-2" style="border-color:${th.soft}">${expRows}</ol>
                  <p class="text-[11px] text-slate-500 mt-3"><i class="fa-solid fa-lock mr-1"></i>Companies, dates, responsibilities and achievements are shown after unlock.</p>
                </section>
                <section id="pf-education" class="pf-card scroll-mt-16">
                  ${h('fa-graduation-cap', 'Education &amp; certifications')}
                  <div class="space-y-3">
                    ${(edu.length ? edu : [{}]).slice(0, 2).map(() => `<div class="flex items-center gap-3"><span class="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center" style="background:${th.soft};color:${th.accent}"><i class="fa-solid fa-graduation-cap"></i></span><div class="flex-1 space-y-1.5">${bar(70)}${bar(45)}</div><i class="fa-solid fa-lock text-slate-300 text-xs"></i></div>`).join('')}
                    ${certs.length ? `<div class="text-xs font-bold text-slate-500 pt-1"><i class="fa-solid fa-certificate mr-1" style="color:${th.accent}"></i>${certs.length} certification${certs.length > 1 ? 's' : ''} &amp; training course${certs.length > 1 ? 's' : ''} included</div>` : ''}
                  </div>
                </section>
                <section class="pf-card">
                  ${h('fa-clipboard-question', 'Interview focus for this sector')}
                  <ul class="space-y-1.5 text-xs sm:text-sm text-slate-700">${th.ask.map(x => `<li class="flex gap-2"><i class="fa-solid fa-circle-check mt-0.5" style="color:${th.accent}"></i><span>${esc(x)}</span></li>`).join('')}</ul>
                </section>
              </div>

              <aside class="space-y-4 sm:space-y-6 min-w-0">
                <section class="rounded-2xl p-4 sm:p-5 text-white shadow-lg" style="${themeGradient(th)}">
                  <div class="text-[11px] font-extrabold uppercase tracking-wider text-white/80"><i class="fa-solid fa-lock mr-1.5"></i>Full resume locked</div>
                  <div class="font-display font-extrabold text-2xl mt-1">${price}</div>
                  <ul class="mt-3 space-y-1.5 text-xs text-white/95">
                    <li><i class="fa-solid fa-check mr-1.5"></i>Full experience &amp; achievements</li>
                    <li><i class="fa-solid fa-check mr-1.5"></i>Education &amp; certificates</li>
                    <li><i class="fa-solid fa-check mr-1.5"></i>Phone, email, Telegram, LinkedIn</li>
                    <li><i class="fa-solid fa-check mr-1.5"></i>Attached CV files</li>
                  </ul>
                  <button onclick="openPayModal('${r.id}')" class="mt-4 w-full px-4 py-3 rounded-xl bg-white text-cwNavy hover:bg-slate-100 text-sm font-extrabold transition">Unlock full resume • ${price}</button>
                </section>
                <section id="pf-contact" class="pf-card scroll-mt-16">${h('fa-address-card', 'Contact details')}
                  <div class="space-y-1.5">${lockRow('fa-solid fa-phone', '+855 00 000 000')}${lockRow('fa-solid fa-envelope', 'name@email.com')}${lockRow('fa-brands fa-telegram', '@username')}${lockRow('fa-brands fa-linkedin', 'linkedin.com/in/name')}</div>
                </section>
                <section class="pf-card">${h('fa-circle-info', 'Quick facts')}
                  ${fact('Sector', r.category)}${fact('Work type', r.workType)}${fact('Location', r.location)}${fact('Experience', r.years ? r.years + '+ years' : '')}${fact('Profile updated', r.updatedAt ? updatedLabel(r) : '')}
                </section>
                ${langs.length ? `<section class="pf-card">${h('fa-language', 'Languages')}<div class="flex flex-wrap gap-1.5">${langs.map(l => `<span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">${esc(l)}</span>`).join('')}</div></section>` : ''}
              </aside>
            </div>
          </div>
        </div>
        <div class="shrink-0 p-3 sm:p-4 border-t border-slate-200 bg-white grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end gap-2" style="padding-bottom:max(.75rem,env(safe-area-inset-bottom))">
          ${rdNavBar()}
          <button onclick="closeResumeDetails()" class="${btn2}border border-slate-300 text-slate-700 hover:bg-slate-50">Close</button>
          <button onclick="closeResumeDetails(); startChatWithResume('${r.id}')" class="${btn2}border border-cwBlue text-cwBlue hover:bg-cwBlueLight"><i class="fa-solid fa-comments"></i> Message</button>
          <button onclick="openPayModal('${r.id}')" class="col-span-2 sm:col-span-1 ${btn2}bg-cwRed hover:bg-cwRedDark text-white"><i class="fa-solid fa-lock-open"></i> Unlock full resume • ${price}</button>
        </div>`;
      document.getElementById('pf-scroll').scrollTop = 0;
      const m = document.getElementById('resume-detail-modal'); m.classList.remove('hidden'); m.classList.add('flex');
    }

    // ---- Employer: full resume details ----
    function viewResumeDetails(id) {
      const r = resumes.find(x => x.id === id);
      const own = rdIsOwner(r), adm = rdIsAdmin(), full = own || adm;
      if (!isEmployer() && !full) { openAuthModal('login', 'employer'); return; }
      if (!r) return;
      rdEnsureNav(id);
      if (!full && !hasPurchased(r)) { renderLockedResume(r); return; }
      const sel = full ? null : mySelection(id), hired = r.status === 'Hired';
      const L = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
      const sec = (t, body) => `<div><div class="text-xs font-extrabold uppercase tracking-wider text-cwNavy border-b-2 border-cwBlue/60 pb-1 mb-3">${t}</div>${body}</div>`;
      const bullets = (arr, mark, cls) => `<ul class="space-y-1 ${cls}">${arr.map(x => `<li class="flex gap-2"><span class="text-cwBlue shrink-0">${mark}</span><span>${esc(x)}</span></li>`).join('')}</ul>`;
      const table = (heads, rows) => `<div class="overflow-x-auto"><table class="w-full text-xs border border-slate-200"><thead><tr class="bg-cwNavy text-white">${heads.map(t => `<th class="text-left px-3 py-2 font-bold">${t}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr class="border-t border-slate-200">${row.map(c => `<td class="px-3 py-2 text-slate-700 align-top">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      const chip = (t, c = 'bg-slate-100 text-slate-600') => `<span class="px-2.5 py-1 rounded-lg text-[11px] font-bold ${c}">${esc(t)}</span>`;
      const exp = r.experience || [], edu = r.education || [], certs = r.certs || [], hl = L(r.highlights);
      const comp = String(r.skills || '').split(',').map(x => x.trim()).filter(Boolean);

      const expHtml = exp.map(e => `<div class="mb-4">
          <div class="font-display font-extrabold text-sm text-cwNavy">${esc(e.title)}</div>
          <div class="text-sm font-bold text-cwBlue">${esc(e.company)}</div>
          <div class="text-xs italic text-slate-500 mb-1.5">${esc([e.period, e.location].filter(Boolean).join('  |  '))}</div>
          ${L(e.duties).length ? `<div class="text-xs font-bold text-cwNavy mb-1">Key Responsibilities:</div>${bullets(L(e.duties), '•', 'text-xs text-slate-700 mb-2')}` : ''}
          ${L(e.wins).length ? `<div class="text-xs font-bold text-cwBlue mb-1">Key Achievements:</div>${bullets(L(e.wins), '▸', 'text-xs text-slate-700')}` : ''}
        </div>`).join('') + (r.background ? `<p class="text-xs text-slate-600 whitespace-pre-wrap">${esc(r.background)}</p>` : '');

      const btn = 'px-4 py-2.5 rounded-xl text-sm font-bold transition ';
      const hire = hired
        ? `<span class="${btn}bg-emerald-50 text-emerald-700 border border-emerald-200"><i class="fa-solid fa-circle-check"></i> Hired${r.hiredBy ? ' by ' + esc(r.hiredBy) : ''}</span>`
        : sel
          ? `<button onclick="toggleSelectResume('${id}'); viewResumeDetails('${id}')" class="${btn}bg-emerald-50 text-emerald-700 border border-emerald-200"><i class="fa-solid fa-check"></i> Selected, undo</button>`
          : `<button onclick="toggleSelectResume('${id}'); viewResumeDetails('${id}')" class="${btn}bg-cwRed hover:bg-cwRedDark text-white">Select to hire</button>`;

      // ---------- Responsive portfolio ----------
      const monthIdx = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
      const tenure = p => {
        try {
          const m = String(p || '').match(/(?:([A-Za-z]{3,9})\.?\s+)?(\d{4})\s*(?:–|-|—|to)\s*(?:(Present|Now|Current)|(?:([A-Za-z]{3,9})\.?\s+)?(\d{4}))/i);
          if (!m) return '';
          const start = new Date(+m[2], m[1] ? (monthIdx[m[1].slice(0, 3).toLowerCase()] ?? 0) : 0, 1);
          const end = m[3] ? new Date() : new Date(+m[5], m[4] ? (monthIdx[m[4].slice(0, 3).toLowerCase()] ?? 11) : 11, 1);
          const mo = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1;
          if (mo < 1) return '';
          const y = Math.floor(mo / 12), mm = mo % 12;
          return [y ? y + ' yr' + (y > 1 ? 's' : '') : '', mm ? mm + ' mo' : ''].filter(Boolean).join(' ');
        } catch (e) { return ''; }
      };
      const telHref = String(r.phone || '').replace(/[^+\d]/g, '');
      const mailOk = /^[^\s@<>"']+@[^\s@<>"']+$/.test(String(r.email || '').trim());
      const tgUser = String(r.telegram || '').replace(/^.*t\.me\//i, '').replace(/^@/, '').replace(/[^\w]/g, '');
      const liUrl = (() => { const v = String(r.linkedin || '').trim(); if (!v) return ''; const u = /^https?:\/\//i.test(v) ? v : 'https://' + v.replace(/^\/+/, ''); return /^https?:\/\/[^\s"'<>]+$/.test(u) ? u : ''; })();
      const pfH = (icon, t) => `<div class="pf-h"><i class="fa-solid ${icon}"></i>${t}</div>`;
      const stat = (icon, val, label, tone) => `<div class="rounded-2xl bg-white border border-slate-200 p-3 sm:p-4 flex items-center gap-3 min-w-0">
          <span class="w-10 h-10 shrink-0 rounded-xl ${tone} flex items-center justify-center"><i class="fa-solid ${icon}"></i></span>
          <div class="min-w-0"><div class="font-display font-extrabold text-base sm:text-lg text-cwNavy leading-tight truncate">${esc(val)}</div><div class="text-[11px] font-semibold text-slate-500 truncate">${label}</div></div></div>`;
      const langs = String(r.languages || '').split(/[,;|\/·]|\band\b/i).map(x => x.trim()).filter(Boolean);
      const toolRows = L(r.tools).map(line => {
        const i = line.indexOf(':');
        const label = i > 0 && i < 40 ? line.slice(0, i).trim() : '';
        const val = i > 0 && i < 40 ? line.slice(i + 1) : line;
        const items = val.split(/,|;/).map(x => x.trim()).filter(Boolean);
        return `<div class="mb-2.5 last:mb-0">${label ? `<div class="text-[11px] font-extrabold text-slate-500 mb-1">${esc(label)}</div>` : ''}<div class="flex flex-wrap gap-1.5">${items.map(t => `<span class="px-2 py-1 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">${esc(t)}</span>`).join('')}</div></div>`;
      }).join('');
      const isCurrent = p => /present|current|now/i.test(String(p || ''));

      const hlHtml = hl.map(h => {
        const mt = h.match(/~?\d[\d,.]*\s?%\+?/);
        return `<div class="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 flex items-start gap-3">
            <span class="shrink-0 min-w-11 h-11 px-2 rounded-xl bg-white border border-amber-200 text-amber-600 font-display font-extrabold text-sm flex items-center justify-center">${mt ? esc(mt[0].replace('~', '')) : '<i class="fa-solid fa-star"></i>'}</span>
            <p class="text-xs sm:text-sm text-slate-700 leading-relaxed min-w-0 break-words">${esc(h)}</p></div>`;
      }).join('');

      const timeline = exp.map((e, i) => {
        const t = tenure(e.period), cur = isCurrent(e.period);
        return `<li class="relative pl-6 sm:pl-8 pb-6 last:pb-0">
          <span class="absolute left-0 top-1.5 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-4 ${cur ? 'border-emerald-500' : 'border-cwBlue'}"></span>
          <div class="pf-card">
            <div class="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
              <div class="min-w-0">
                <div class="font-display font-extrabold text-sm sm:text-base text-cwNavy break-words">${esc(e.title)}</div>
                <div class="text-sm font-bold text-cwBlue break-words">${esc(e.company)}</div>
              </div>
              ${cur ? '<span class="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-extrabold uppercase">Current</span>' : ''}
            </div>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-1.5 mb-3">
              ${e.period ? `<span><i class="fa-regular fa-calendar mr-1"></i>${esc(e.period)}</span>` : ''}
              ${t ? `<span class="px-1.5 py-0.5 rounded bg-slate-100 font-bold text-slate-600">${t}</span>` : ''}
              ${e.location ? `<span><i class="fa-solid fa-location-dot mr-1"></i>${esc(e.location)}</span>` : ''}
            </div>
            ${L(e.duties).length ? `<div class="text-xs font-bold text-cwNavy mb-1">Key responsibilities</div>${bullets(L(e.duties), '•', 'text-xs text-slate-700 mb-3')}` : ''}
            ${L(e.wins).length ? `<div class="rounded-xl bg-emerald-50 border border-emerald-100 p-3"><div class="text-xs font-bold text-emerald-700 mb-1"><i class="fa-solid fa-trophy mr-1"></i>Key achievements</div>${bullets(L(e.wins), '▸', 'text-xs text-slate-700')}</div>` : ''}
          </div></li>`;
      }).join('');

      const eduHtml = edu.map(e => `<div class="flex items-start gap-3 py-2.5 border-b border-slate-100 last:border-0">
          <span class="w-9 h-9 shrink-0 rounded-xl bg-cwBlueLight text-cwBlue flex items-center justify-center"><i class="fa-solid fa-graduation-cap"></i></span>
          <div class="min-w-0 flex-1"><div class="text-sm font-bold text-cwNavy break-words">${esc(e.degree)}</div><div class="text-xs text-slate-600 break-words">${esc(e.institution)}</div></div>
          ${e.year ? `<span class="text-[11px] font-bold text-slate-500 shrink-0">${esc(e.year)}</span>` : ''}</div>`).join('');
      const certHtml = certs.map(c => `<div class="flex items-start gap-3 py-2.5 border-b border-slate-100 last:border-0">
          <span class="w-9 h-9 shrink-0 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center"><i class="fa-solid fa-certificate"></i></span>
          <div class="min-w-0 flex-1"><div class="text-sm font-bold text-cwNavy break-words">${esc(c.program)}</div><div class="text-xs text-slate-600 break-words">${esc(c.issuer)}</div></div>
          ${c.year ? `<span class="text-[11px] font-bold text-slate-500 shrink-0">${esc(c.year)}</span>` : ''}</div>`).join('');

      const link = (href, icon, text, ext) => `<a href="${href}" ${ext ? 'target="_blank" rel="noopener noreferrer"' : ''} class="flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-white border border-transparent hover:border-blue-200 text-sm text-slate-700 min-w-0 transition"><span class="w-8 h-8 shrink-0 rounded-lg bg-white text-cwBlue flex items-center justify-center"><i class="${icon}"></i></span><span class="truncate font-semibold">${esc(text)}</span></a>`;
      const contactHtml = `<div class="space-y-0.5">
          ${telHref ? link('tel:' + telHref, 'fa-solid fa-phone', r.phone) : (r.phone ? `<div class="p-2.5 text-sm">${esc(r.phone)}</div>` : '')}
          ${mailOk ? link('mailto:' + encodeURI(String(r.email).trim()), 'fa-solid fa-envelope', r.email) : ''}
          ${tgUser ? link('https://t.me/' + tgUser, 'fa-brands fa-telegram', r.telegram, true) : ''}
          ${liUrl ? link(liUrl, 'fa-brands fa-linkedin', r.linkedin, true) : ''}
          ${r.location ? `<div class="flex items-center gap-2.5 p-2.5 text-sm text-slate-700"><span class="w-8 h-8 shrink-0 rounded-lg bg-white text-cwBlue flex items-center justify-center"><i class="fa-solid fa-location-dot"></i></span><span class="font-semibold">${esc(r.location)}</span></div>` : ''}</div>`;

      const fact = (k, v) => v ? `<div class="flex items-start justify-between gap-3 py-2 border-b border-slate-100 last:border-0 text-xs"><span class="font-bold text-slate-500 shrink-0">${k}</span><span class="font-semibold text-cwNavy text-right break-words min-w-0">${esc(v)}</span></div>` : '';
      const tabBtn = (k, icon, t) => `<button type="button" onclick="pfGo('${k}')" class="shrink-0 px-3.5 py-2 rounded-full text-xs font-bold text-slate-600 hover:bg-cwBlueLight hover:text-cwBlue transition whitespace-nowrap"><i class="fa-solid ${icon} mr-1.5"></i>${t}</button>`;
      const btn2 = 'px-4 py-2.5 rounded-xl text-sm font-bold transition text-center ';
      const hire2 = hired
        ? `<span class="${btn2}bg-emerald-50 text-emerald-700 border border-emerald-200"><i class="fa-solid fa-circle-check"></i> Hired${r.hiredBy ? ' by ' + esc(r.hiredBy) : ''}</span>`
        : sel
          ? `<button onclick="toggleSelectResume('${id}'); viewResumeDetails('${id}')" class="${btn2}bg-emerald-50 text-emerald-700 border border-emerald-200"><i class="fa-solid fa-check"></i> Selected, undo</button>`
          : `<button onclick="toggleSelectResume('${id}'); viewResumeDetails('${id}')" class="${btn2}bg-cwRed hover:bg-cwRedDark text-white">Select to hire</button>`;

      document.getElementById('rd-card').classList.add('rd-wide');
      document.getElementById('rd-body').innerHTML = `
        <div class="pf-scroll" id="pf-scroll">
          <!-- Hero -->
          <div class="relative bg-white">
            <div class="h-28 sm:h-36 relative overflow-hidden" style="${themeGradient(themeOf(r))}">
              <i class="fa-solid ${themeOf(r).icon} absolute -right-3 -bottom-6 text-white/10" style="font-size:9rem"></i>
              <div class="absolute top-3 left-4 sm:left-8 text-[11px] font-extrabold uppercase tracking-wider text-white/90"><i class="fa-solid ${themeOf(r).icon} mr-1.5"></i>${esc(themeOf(r).tag)}</div>
              <div class="absolute inset-0 opacity-20" style="background:radial-gradient(circle at 20% 20%,#fff 0,transparent 40%),radial-gradient(circle at 85% 80%,#fff 0,transparent 35%)"></div>
              <div class="absolute top-3 right-3 flex gap-2">
                ${rdBmBtn(r.id)}
                <button type="button" onclick="openShare('talent', '${r.id}')" title="Share applicant" aria-label="Share applicant" class="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/30 text-white flex items-center justify-center"><i class="fa-solid fa-share-nodes"></i></button>
                <button type="button" onclick="closeResumeDetails()" title="Close" aria-label="Close" class="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/30 text-white flex items-center justify-center"><i class="fa-solid fa-xmark"></i></button>
              </div>
            </div>
            <div class="relative z-10 px-4 sm:px-8 pb-5 -mt-12 sm:-mt-14 flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-5">
              <div class="rounded-3xl ring-4 ring-white shadow-lg overflow-hidden shrink-0 w-28 h-36 sm:w-[8.25rem] sm:h-[10.5rem] bg-white [&>img]:object-top">${avatarHtml(r, 'w-full h-full', 'text-2xl', 'bg-white', 'rounded-3xl')}</div>
              <div class="min-w-0 flex-1 sm:pt-[4.25rem]">
                <h3 class="font-display font-extrabold text-xl sm:text-2xl text-cwNavy break-words">${esc(applicantName(r))}</h3>
                <p class="text-sm sm:text-base font-semibold text-cwBlue break-words">${esc(r.headline)}</p>
                <div class="flex flex-wrap gap-1.5 mt-2">${chip(r.category, 'bg-cwBlueLight text-cwBlue')}${chip(r.workType, 'bg-cwRedLight text-cwRed')}${chip(hired ? 'Hired' : 'Available', hired ? 'bg-emerald-50 text-emerald-700' : 'bg-emerald-50 text-emerald-700')}${r.location ? chip(r.location) : ''}</div>
              </div>
              <div class="flex flex-col sm:items-end gap-2.5 sm:shrink-0 sm:pt-[4.25rem] min-w-0">
              <div class="grid grid-cols-3 sm:flex gap-2">
                ${telHref ? `<a href="tel:${telHref}" class="${btn2}border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs"><i class="fa-solid fa-phone"></i><span class="hidden sm:inline"> Call</span></a>` : ''}
                ${mailOk ? `<a href="mailto:${encodeURI(String(r.email).trim())}" class="${btn2}border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs"><i class="fa-solid fa-envelope"></i><span class="hidden sm:inline"> Email</span></a>` : ''}
                ${full ? rdActBtns(r, btn2, 'text-xs') : `<button onclick="closeResumeDetails(); startChatWithResume('${id}')" class="${btn2}bg-cwBlue hover:bg-cwBlueDark text-white text-xs"><i class="fa-solid fa-comments"></i> Message</button>`}
              </div>
              ${headerFilesHtml(r, false)}
              </div>
            </div>
          </div>

          <!-- Sticky section nav -->
          <div class="sticky top-0 z-10 bg-white/95 backdrop-blur border-y border-slate-200">
            <div class="pf-tabs flex gap-1 overflow-x-auto px-3 sm:px-6 py-2">
              ${tabBtn('about', 'fa-user', 'About')}${exp.length ? tabBtn('experience', 'fa-briefcase', 'Experience') : ''}${(edu.length || certs.length) ? tabBtn('education', 'fa-graduation-cap', 'Education') : ''}${(comp.length || langs.length || toolRows) ? tabBtn('skills', 'fa-bolt', 'Skills') : ''}${tabBtn('contact', 'fa-address-card', 'Contact')}
            </div>
          </div>

          <div class="p-3 sm:p-6 lg:p-8 space-y-4 sm:space-y-6">
            <!-- Quick stats -->
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
              ${stat('fa-business-time', r.years ? r.years + '+ yrs' : (exp.length ? exp.length + ' roles' : '—'), 'Experience', 'bg-cwBlueLight text-cwBlue')}
              ${stat('fa-briefcase', String(exp.length || '—'), 'Positions held', 'bg-violet-50 text-violet-600')}
              ${stat('fa-certificate', String(certs.length + edu.length || '—'), 'Education &amp; certs', 'bg-amber-50 text-amber-600')}
              ${stat('fa-sack-dollar', r.salary || 'Negotiable', 'Expected salary', 'bg-emerald-50 text-emerald-600')}
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 items-start">
              <!-- Main column -->
              <div class="lg:col-span-2 space-y-4 sm:space-y-6 min-w-0">
                <section id="pf-about" class="pf-card scroll-mt-16">
                  ${pfH('fa-user', 'Professional profile')}
                  <p class="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap break-words">${esc(r.summary || 'No summary provided.')}</p>
                </section>
                ${hl.length ? `<section class="space-y-2.5">${pfH('fa-star', 'Career highlights')}<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">${hlHtml}</div></section>` : ''}
                ${exp.length ? `<section id="pf-experience" class="scroll-mt-16">${pfH('fa-briefcase', 'Professional experience')}<ol class="relative border-l-2 border-blue-100 ml-2">${timeline}</ol>${r.background ? `<p class="text-xs text-slate-600 whitespace-pre-wrap mt-3">${esc(r.background)}</p>` : ''}</section>` : (r.background ? `<section id="pf-experience" class="pf-card scroll-mt-16">${pfH('fa-briefcase', 'Background')}<p class="text-sm text-slate-700 whitespace-pre-wrap">${esc(r.background)}</p></section>` : '')}
                ${(edu.length || certs.length) ? `<section id="pf-education" class="grid grid-cols-1 ${edu.length && certs.length ? 'md:grid-cols-2' : ''} gap-4 scroll-mt-16">
                  ${edu.length ? `<div class="pf-card">${pfH('fa-graduation-cap', 'Education')}${eduHtml}</div>` : ''}
                  ${certs.length ? `<div class="pf-card">${pfH('fa-award', 'Certifications &amp; training')}${certHtml}</div>` : ''}</section>` : ''}
              </div>

              <!-- Sidebar -->
              <aside class="space-y-4 sm:space-y-6 min-w-0 lg:sticky lg:top-16">
                <section id="pf-contact" class="pf-card bg-cwBlueLight/40 border-blue-200 scroll-mt-16">${pfH('fa-address-card', 'Contact details')}${contactHtml}</section>
                <section class="pf-card">${pfH('fa-circle-info', 'Quick facts')}
                  ${fact('Availability', r.availability || 'Not specified')}${fact('Salary expectation', r.salary || 'Negotiable')}${fact('Work type', r.workType)}${fact('Sector', r.category)}${fact('Location', r.location)}${fact('Profile updated', r.updatedAt ? updatedLabel(r) : '')}${fact('Created', r.createdAt ? fullDate(r.createdAt) : '')}${fact('References', 'Available upon request')}
                </section>
                ${comp.length ? `<section id="pf-skills" class="pf-card scroll-mt-16">${pfH('fa-bolt', 'Key competencies')}<div class="flex flex-wrap gap-1.5">${comp.map(c => `<span class="px-2.5 py-1 rounded-lg bg-cwBlueLight text-cwBlue text-[11px] font-bold break-words">${esc(c)}</span>`).join('')}</div></section>` : ''}
                ${langs.length ? `<section class="pf-card">${pfH('fa-language', 'Languages')}<div class="flex flex-wrap gap-1.5">${langs.map(l => `<span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">${esc(l)}</span>`).join('')}</div></section>` : ''}
                ${toolRows ? `<section class="pf-card">${pfH('fa-screwdriver-wrench', 'Systems &amp; tools')}${toolRows}</section>` : ''}
              </aside>
            </div>
          </div>
        </div>
        <div class="shrink-0 p-3 sm:p-4 border-t border-slate-200 bg-white grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end gap-2" style="padding-bottom:max(.75rem,env(safe-area-inset-bottom))">
          ${rdNavBar()}
          <button onclick="closeResumeDetails()" class="${btn2}border border-slate-300 text-slate-700 hover:bg-slate-50">Close</button>
          ${full ? rdActBtns(r, btn2, '') : `
          <button onclick="closeResumeDetails(); startChatWithResume('${id}')" class="${btn2}border border-cwBlue text-cwBlue hover:bg-cwBlueLight"><i class="fa-solid fa-comments"></i> Message</button>
          <div class="col-span-2 sm:col-span-1 flex [&>*]:flex-1 sm:[&>*]:flex-none">${hire2}</div>
          `}
        </div>`;
      document.getElementById('pf-scroll').scrollTop = 0;
      const m = document.getElementById('resume-detail-modal');
      m.classList.remove('hidden');
      m.classList.add('flex');
    }


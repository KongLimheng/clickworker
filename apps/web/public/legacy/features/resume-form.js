    // ---- Resume template sections (experience, education, certifications) ----
    const ROW_CFG = {
      exp: { list: 'rs-exp-list', key: 'experience', f: [['title', 'Job title'], ['company', 'Company / group'], ['period', 'Period e.g. Mar 2022 – Oct 2023'], ['location', 'Location'], ['duties', 'Key responsibilities (one per line)', 1], ['wins', 'Key achievements (one per line)', 1]] },
      edu: { list: 'rs-edu-list', key: 'education', f: [['degree', 'Degree'], ['institution', 'Institution'], ['year', 'Year e.g. 2018 – 2022']] },
      cert: { list: 'rs-cert-list', key: 'certs', f: [['program', 'Program / certificate'], ['issuer', 'Issuer'], ['year', 'Year']] }
    };
    const ROW_INP = 'w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-cwBlue';

    function addRow(kind, data = {}) {
      const cfg = ROW_CFG[kind], row = document.createElement('div');
      row.className = 'rrow relative p-3 pr-9 rounded-xl border border-slate-200 bg-slate-50 grid grid-cols-1 sm:grid-cols-2 gap-2';
      row.innerHTML = cfg.f.map(([k, ph, area]) => area
        ? `<textarea data-f="${k}" rows="3" placeholder="${ph}" class="${ROW_INP} sm:col-span-2"></textarea>`
        : `<input data-f="${k}" placeholder="${ph}" class="${ROW_INP}" />`).join('') +
        `<button type="button" onclick="this.closest('.rrow').remove()" class="absolute top-2 right-2 w-6 h-6 rounded-md text-cwRed hover:bg-cwRedLight" title="Remove"><i class="fa-solid fa-xmark"></i></button>`;
      row.querySelectorAll('[data-f]').forEach(el => { el.value = data[el.dataset.f] || ''; });
      document.getElementById(cfg.list).appendChild(row);
    }

    const collectRows = kind => [...document.querySelectorAll('#' + ROW_CFG[kind].list + ' .rrow')]
      .map(row => Object.fromEntries([...row.querySelectorAll('[data-f]')].map(el => [el.dataset.f, el.value.trim()])))
      .filter(o => Object.values(o).some(Boolean));

    function structured() {
      const v = id => document.getElementById(id).value.trim();
      return { highlights: v('rs-highlights'), tools: v('rs-tools'), phone: v('rs-phone'), availability: v('rs-avail'), telegram: v('rs-telegram'), linkedin: v('rs-linkedin'),
        experience: collectRows('exp'), education: collectRows('edu'), certs: collectRows('cert') };
    }

    function rsDraftObj() {
      const v = k => { const el = document.getElementById('rs-' + k); return el ? el.value.trim() : ''; };
      const cur = editingResumeId ? resumes.find(x => x.id === editingResumeId) : null;
      // Only what is actually filled in on the form counts: nothing is pre-filled from the account
      return { photo: resumePhotoDraft, gen_photo: !!(cur && cur.gen_photo && resumePhotoDraft === cur.photo),
        applicantName: v('applicant'), headline: v('headline'), category: v('category'), workType: v('type'), salary: v('salary'),
        location: v('location'), years: v('years'), skills: v('skills'), languages: v('langs'), summary: v('summary'),
        highlights: v('highlights'), phone: v('phone'), email: v('email'), telegram: v('telegram'), linkedin: v('linkedin'),
        experience: collectRows('exp'), education: collectRows('edu'), certs: collectRows('cert'), tools: v('tools'), availability: v('avail'),
        attachments: resumeFilesDraft,
        ...(window.cwResumeForm && window.cwResumeForm.getState ? window.cwResumeForm.getState() : { provinces: [], coverUrl: null, references: [], cvTemplate: 'slate' }) };
    }
    // Completeness item -> form field, so the applicant can jump straight to what is missing
    const RS_FIELD_MAP = { 'Photo': 'rs-photo-input', 'Name': 'rs-applicant', 'Headline': 'rs-headline', 'Sector': 'rs-category', 'Work type': 'rs-type',
      'Location': 'rs-location', 'Years of experience': 'rs-years', 'Skills': 'rs-skills', 'Languages': 'rs-langs', 'Summary': 'rs-summary',
      'Phone': 'rs-phone', 'Experience': 'rs-exp-list', 'Education': 'rs-edu-list', 'Systems & tools': 'rs-tools', 'Availability': 'rs-avail',
      'Expected salary': 'rs-salary', 'Career highlights': 'rs-highlights', 'Certifications': 'rs-cert-list', 'Email': 'rs-email', 'Telegram': 'rs-telegram', 'LinkedIn': 'rs-linkedin', 'CV file': 'rs-file-input',
      'Provinces': 'rs-provinces-panel', 'Cover image': 'rs-cover-upload', 'References': 'rs-add-reference' };
    function rsGoto(label) {
      const id = RS_FIELD_MAP[label]; const el = id && document.getElementById(id); if (!el) return;
      if (id === 'rs-photo-input') { el.click(); return; }
      if (id === 'rs-file-input') { const k = document.getElementById('rs-file-kind'); if (k) k.value = 'CV'; el.click(); return; }
      if (id === 'rs-cert-list' && !el.querySelector('.rrow')) addRow('cert');
      const box = el.closest('div') || el;
      const target = (id === 'rs-exp-list' || id === 'rs-edu-list' || id === 'rs-cert-list') ? (el.parentElement || el) : el;
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const focusEl = (el.matches('input,select,textarea') ? el : el.querySelector('input,select,textarea'));
      if (focusEl) setTimeout(() => { try { focusEl.focus({ preventScroll: true }); } catch (e) {} }, 350);
      const ring = (focusEl || target);
      ring.classList.add('ring-2', 'ring-amber-400');
      setTimeout(() => ring.classList.remove('ring-2', 'ring-amber-400'), 1800);
    }
    function rsUpdateComplete() {
      const bar = document.getElementById('rs-complete-bar'); if (!bar) return;
      const c = resumeCompleteness(rsDraftObj()), low = c.pct < RESUME_MIN_COMPLETE && !(currentUser && currentUser.role === 'admin');
      bar.style.width = c.pct + '%'; bar.className = 'h-full transition-all ' + (c.pct < RESUME_MIN_COMPLETE ? 'bg-red-500' : c.pct < 60 ? 'bg-amber-500' : 'bg-emerald-500');
      document.getElementById('rs-complete-pct').textContent = c.pct + '%';
      const cnt = document.getElementById('rs-complete-count'); if (cnt) cnt.textContent = `${c.filled} of ${c.total} filled`;
      const note = document.getElementById('rs-complete-note');
      note.innerHTML = (low ? `<div class="font-semibold text-cwRed mb-1.5">Fill in at least ${RESUME_MIN_COMPLETE}% to request publishing.</div>` : '')
        + (c.missing.length
          ? `<div class="mb-1.5">Tap a missing item to fill it in:</div><div class="flex flex-wrap gap-1.5">${c.missing.map(m => RS_FIELD_MAP[m]
              ? `<button type="button" onclick="rsGoto('${m.replace(/'/g, "\\'")}')" class="px-2.5 py-1 rounded-full bg-cwBlueLight text-cwBlue font-bold hover:bg-blue-100 transition"><i class="fa-solid fa-plus mr-1"></i>${esc(m)}</button>`
              : `<span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 font-semibold" title="Taken from your account">${esc(m)}</span>`).join('')}</div>`
          : '<div class="font-semibold text-emerald-600"><i class="fa-solid fa-circle-check mr-1"></i>All fields are filled in.</div>');
      const cb = document.getElementById('rs-publish');
      if (low && !cb.disabled) { cb.dataset.was = cb.checked ? '1' : ''; cb.checked = false; cb.disabled = true; }
      else if (!low && cb.disabled) { cb.disabled = false; cb.checked = cb.dataset.was === '1'; }
    }
    ['input', 'change', 'click'].forEach(ev => document.addEventListener(ev, e => { if (e.target.closest && e.target.closest('#resume-modal')) setTimeout(rsUpdateComplete, 0); }));
    window.addEventListener('cw-resume-changed', () => setTimeout(rsUpdateComplete, 0));
    function fillStructured(r) {
      const set = (id, v) => { document.getElementById(id).value = v || ''; };
      set('rs-highlights', r && r.highlights); set('rs-tools', r && r.tools); set('rs-avail', r && r.availability);
      set('rs-phone', r ? r.phone : ''); set('rs-email', r ? r.email : ''); set('rs-telegram', r && r.telegram); set('rs-linkedin', r && r.linkedin);
      Object.keys(ROW_CFG).forEach(k => {
        document.getElementById(ROW_CFG[k].list).innerHTML = '';
        const arr = (r && r[ROW_CFG[k].key]) || [];
        (arr.length ? arr : k === 'cert' ? [] : [{}]).forEach(d => addRow(k, d));
      });
      window.dispatchEvent(new Event('cw-resume-changed'));
    }

    // ---- AI professional summary, written from the resume form AND the attached CV file ----
    // Reads the attached CV (PDF / DOCX / TXT) in the browser, merges it with what is already typed in the form,
    // then writes the summary. If AI_ENDPOINT is set, the combined data and the CV text are sent to the AI
    // ({ task:'generate_summary', ...fields, cvText, cvFileName } -> { text }); otherwise the built-in writer is used.
    async function readAttachedCv() {
      const cvs = resumeFilesDraft.filter(f => f.kind === 'CV');
      const list = cvs.length ? cvs : resumeFilesDraft.filter(f => /\.(pdf|docx|txt)$/i.test(f.name));
      for (const f of list) {
        try {
          let blob = pendingFiles.get(f.id);
          if (!blob) blob = await idbGet(f.id);
          if (!blob) continue;
          const file = new File([blob], f.name, { type: f.type });
          const text = (await extractResumeText(file)).trim();
          if (text.length >= 30) return { name: f.name, text };
        } catch (e) { /* unreadable file (scan, .doc, image): try the next one */ }
      }
      return null;
    }

    function buildTemplateSummary(d) {
      const list = (s, n) => String(s || '').split(/[,\n]/).map(x => x.trim()).filter(Boolean).slice(0, n);
      const andJoin = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : (a[0] || '');
      const skills = list(d.skills, 5), langs = andJoin(String(d.languages || '').split(/\s*[|,]\s*/).map(x => x.replace(/\s*\(.*?\)/g, '').trim()).filter(Boolean));
      const co = c => String(c || '').split('|')[0].trim();
      const nice = t => { t = String(t || '').trim(); return t === t.toUpperCase() ? t.toLowerCase().replace(/\b([a-z])/g, m => m.toUpperCase()).replace(/\b(And|Of|The)\b/g, m => m.toLowerCase()).replace(/&/g, '&') : t; };
      const exp = (d.experience || []).filter(e => e.title || e.company).map(e => ({ ...e, company: co(e.company), title: nice(e.title) }));
      const job = exp[0], edu = (d.education || [])[0];
      const yrs = parseInt(d.years, 10);
      const companies = [...new Set(exp.map(e => e.company).filter(Boolean))].slice(0, 3);

      let s1 = `${nice(d.headline)}${yrs ? ` with ${yrs}+ years of experience` : ''}`;
      if (job && job.title && job.company && job.title.toLowerCase() !== String(d.headline).toLowerCase()) s1 += `, most recently as ${job.title} at ${job.company}`;
      else if (companies.length > 1) s1 += ` across ${andJoin(companies)}`;
      const parts = [s1.replace(/\.$/, '') + '.'];

      if (skills.length) parts.push(`Skilled in ${andJoin(skills)}.`);

      const win = list((exp.find(e => e.wins) || {}).wins, 1)[0] || list(d.highlights, 1)[0];
      if (win) parts.push(win.replace(/^[•\-*★\s]+/, '').replace(/\.$/, '') + '.');
      else if (edu && edu.degree) parts.push(`Holds a ${edu.degree}${edu.institution ? ' from ' + edu.institution : ''}.`);

      parts.push(`Based in ${d.location || 'Phnom Penh'}${langs ? ', fluent in ' + langs : ''}, and ${d.availability ? d.availability.toLowerCase().replace(/\.$/, '') + ' for' : 'open to'} ${String(d.workType || 'full-time').toLowerCase()} opportunities.`);

      let out = parts.join(' ');
      while (out.length > 600 && parts.length > 2) { parts.splice(parts.length - 2, 1); out = parts.join(' '); }   // keep within the 600-character limit
      return out.slice(0, 600);
    }

    async function generateResumeSummary() {
      const el = id => document.getElementById(id), v = id => el(id).value.trim();
      const btn = el('ai-summary-btn'), label = btn.querySelector('span');
      btn.disabled = true;
      label.textContent = 'Reading CV...';

      // 1) Read the attached CV, if there is one
      const cv = await readAttachedCv();
      const cvData = cv ? parseResumeText(cv.text, cv.name) : null;
      const hadFiles = resumeFilesDraft.length > 0;

      // 2) Merge: what is typed in the form always wins, the CV fills the gaps
      const form = { headline: v('rs-headline'), category: v('rs-category'), workType: v('rs-type'), location: v('rs-location'), years: v('rs-years'),
        skills: v('rs-skills'), languages: v('rs-langs'), notes: v('rs-summary'), ...structured() };
      const d = { ...form };
      const filled = [];
      if (cvData) {
        ['headline', 'years', 'skills', 'languages', 'location', 'highlights', 'tools', 'availability', 'telegram', 'linkedin'].forEach(k => {
          if (!d[k] && cvData[k]) { d[k] = cvData[k]; filled.push(k); }
        });
        ['experience', 'education', 'certs'].forEach(k => {
          if (!(d[k] || []).length && (cvData[k] || []).length) { d[k] = cvData[k]; filled.push(k); }
        });
      }
      if (!d.headline) {
        btn.disabled = false; label.textContent = 'Generate with AI';
        showToast(hadFiles ? 'Could not read text from the attached file (scanned image or .doc?). Enter the resume headline instead.' : 'Attach your CV or enter the resume headline first so the AI knows who you are');
        el('rs-headline').focus();
        return;
      }

      // 3) Write the summary
      label.textContent = 'Generating...';
      let text = '', usedAi = false;
      try {
        if (AI_ENDPOINT) {
          const body = { task: 'generate_summary', ...d, cvFileName: cv ? cv.name : '', cvText: cv ? cv.text.slice(0, 12000) : '' };
          const res = await fetch(AI_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
          if (!res.ok) throw new Error('AI request failed');
          text = ((await res.json()).text || '').trim();
          usedAi = !!text;
        }
      } catch (err) { /* fall back to the template below */ }
      if (!text) text = buildTemplateSummary(d);

      // 4) Fill the empty form fields that were taken from the CV, then show the summary
      const setIfEmpty = (id, val) => { if (val && !el(id).value.trim()) el(id).value = val; };
      setIfEmpty('rs-headline', d.headline); setIfEmpty('rs-years', d.years); setIfEmpty('rs-skills', d.skills);
      setIfEmpty('rs-langs', d.languages); setIfEmpty('rs-location', d.location);
      if (cvData && filled.some(k => ['highlights', 'tools', 'availability', 'telegram', 'linkedin', 'experience', 'education', 'certs'].includes(k))) {
        const cur = structured(), merged = {};
        Object.keys(cur).forEach(k => { merged[k] = Array.isArray(cur[k]) ? (cur[k].length ? cur[k] : d[k]) : (cur[k] || d[k]); });
        fillStructured(merged); rsUpdateComplete();
      }
      el('rs-summary').value = text;
      btn.disabled = false;
      label.textContent = 'Regenerate';

      const src = cv ? `your CV (${cv.name}) and resume details` : 'your resume details';
      showToast(usedAi ? `AI summary written from ${src}. Review and edit it before saving.`
        : `Summary written from ${src}. Connect AI_ENDPOINT for AI-written summaries.`
          + (hadFiles && !cv ? ' The attached file could not be read (scan or .doc), so only the form was used.' : ''));
    }


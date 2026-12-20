    // =====================================================================
    // IMPORT RESUME FILES (PDF / DOCX / TXT) -> RESUME FORMAT
    // Files are read in the browser. If AI_ENDPOINT is set, it is also asked to parse
    // ({ task:'parse_resume', text } -> { resume:{...fields} }); otherwise the built-in parser is used.
    // =====================================================================
    const RESUME_CATEGORIES = SECTORS;
    const CATEGORY_KEYWORDS = Object.assign({}, SECTOR_KEYWORDS, {
      'Engineering & CAD': ['engineer', 'autocad', 'civil', 'cad', 'construction', 'architect', 'drafting', 'mechanical', 'electrical', 'surveyor'],
      'Marketing & Sales': ['marketing', 'sales', 'facebook ads', 'seo', 'social media', 'brand', 'advertis', 'campaign'],
      'Admin & Hospitality': ['reception', 'admin', 'office', 'secretary', 'front desk', 'assistant'],
      'Sports & Lifestyle': ['coach', 'trainer', 'fitness', 'gym', 'sport', 'yoga', 'wellness', 'instructor']
    });
    const SKILL_WORDS = ['AutoCAD', 'Civil 3D', 'Revit', 'SketchUp', 'Photoshop', 'Illustrator', 'Canva', 'Excel', 'MS Word', 'PowerPoint', 'SQL', 'Python', 'JavaScript', 'Facebook Ads', 'Google Ads', 'SEO', 'Content Writing', 'Video Editing', 'Accounting', 'QuickBooks', 'Customer Service', 'Negotiation', 'Project Management', 'Scheduling', 'Front Desk', 'Coaching', 'Personal Training', 'Site Supervision'];
    const LANG_WORDS = ['Khmer', 'English', 'Chinese', 'Thai', 'Vietnamese', 'Japanese', 'Korean', 'French'];
    const PLACE_WORDS = ['Phnom Penh', 'Siem Reap', 'Battambang', 'Sihanoukville', 'Kampot', 'Kandal', 'Kampong Cham'];
    const PROVINCE_WORDS = ['Banteay Meanchey', 'Battambang', 'Kampong Cham', 'Kampong Chhnang', 'Kampong Speu', 'Kampong Thom', 'Kampot', 'Kandal', 'Kep', 'Koh Kong', 'Kratie', 'Mondulkiri', 'Oddar Meanchey', 'Pailin', 'Phnom Penh', 'Preah Sihanouk', 'Preah Vihear', 'Prey Veng', 'Pursat', 'Ratanakiri', 'Siem Reap', 'Stung Treng', 'Svay Rieng', 'Takeo', 'Tboung Khmum'];
    const HEAD_RE = /^(summary|professional summary|profile|objective|career objective|about me|skills?|key skills|technical skills|languages?|education|experience|work experience|employment history|certifications?|projects?|references?|contact|contact details|professional profile|career highlights|key competencies|professional experience|certifications? (?:&|and) training|additional information|(?:hr )?systems (?:&|and) tools)\s*:?$/i;

    const STOP_INLINE = /^(languages?|salary|expected salary|phone|email|address|skills?|education|experience|summary|profile|objective|references?)\s*:/i;

    function resumeSection(lines, names) {
      const start = new RegExp('^(' + names + ')\\s*:?$', 'i');
      const i = lines.findIndex(l => start.test(l));
      if (i < 0) return '';
      const out = [];
      for (let j = i + 1; j < lines.length && !HEAD_RE.test(lines[j]) && !STOP_INLINE.test(lines[j]); j++) out.push(lines[j]);
      return out.join('\n');
    }
    const hasWord = (text, w) => new RegExp('(^|[^a-z0-9])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9]|$)', 'i').test(text);

    function parseResumeText(text, fileName = '') {
      const lines = text.replace(/\r/g, '').split('\n').map(l => l.replace(/^[\s•\-*▪●·]+/, '').trim()).filter(Boolean);
      const flat = lines.join('\n');
      const lower = flat.toLowerCase();
      const email = (flat.match(/[\w.+-]+@[\w-]+\.[\w.-]+/) || [''])[0];
      const phone = (flat.match(/(?:\+?855|0)[\s-]?\d{2}[\s-]?\d{3}[\s-]?\d{3,4}/) || [''])[0];

      const nameLike = l => /^[A-Za-z'.\- ]{3,40}$/.test(l) && l.split(/\s+/).length >= 2 && l.split(/\s+/).length <= 4 && l.split(/\s+/).every(w => /^[A-Z]/.test(w));
      const first = nameLike((lines[0] || '').split('|')[0].trim()) ? 1 : 0;
      const headline = lines.slice(first, first + 4).find(l => l.length >= 3 && l.length <= 70 && !/@|\d{5,}|http/i.test(l) && !HEAD_RE.test(l))
        || fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Imported resume';

      const yrs = [...flat.matchAll(/(\d{1,2})\+?\s*(?:years?|yrs?)(?!\s*old)/gi)].map(m => +m[1]).filter(n => n <= 40);
      const years = yrs.length ? String(Math.max(...yrs)) : '';

      let skills = '';
      const inline = lines.map(l => l.match(/^(?:skills?|key skills|technical skills)\s*:\s*(.+)$/i)).find(Boolean);
      const block = resumeSection(lines, 'skills?|key skills|technical skills');
      const raw = inline ? inline[1] : block;
      if (raw) skills = raw.split(/[,;|\n•]/).map(s => s.trim()).filter(s => s.length >= 2 && s.length <= 30).slice(0, 10).join(', ');
      if (!skills) skills = flat.split('\n').filter(l => l.includes('✓')).join(' ').split('✓').map(x => x.trim()).filter(x => x.length > 2).slice(0, 12).join(', ').slice(0, 200);
      if (!skills) skills = SKILL_WORDS.filter(w => hasWord(flat, w)).slice(0, 10).join(', ');

      const langLine = lines.map(l => l.match(/^languages?\s*:?\s+(.{3,})$/i)).find(Boolean);
      const langs = langLine ? langLine[1] : LANG_WORDS.filter(w => hasWord(flat, w)).join(', ');
      let summary = resumeSection(lines, 'summary|professional summary|professional profile|profile|objective|career objective|about me').replace(/\n/g, ' ').trim();
      if (!summary) summary = lines.filter(l => l.length > 60).slice(0, 2).join(' ');
      const bg = [resumeSection(lines, 'education'), resumeSection(lines, 'experience|work experience|employment history')]
        .filter(Boolean).map(s => s.split('\n').slice(0, 6).join('\n')).join('\n');

      const scores = RESUME_CATEGORIES.map(c => [c, CATEGORY_KEYWORDS[c].filter(k => lower.includes(k)).length]).sort((a, b) => b[1] - a[1]);
      const category = scores[0][1] ? scores[0][0] : 'Admin & Hospitality';
      const workType = /freelanc/i.test(flat) ? 'Freelance' : /part[- ]?time/i.test(flat) ? 'Part-time' : 'Full-time';
      const location = PLACE_WORDS.find(p => lower.includes(p.toLowerCase())) || 'Phnom Penh';
      const salLine = lines.find(l => /salary|expected/i.test(l) && /\$/.test(l)) || lines.find(l => /^\$\s?\d[\d,]*\+?\s*(?:per month|\/\s*month|monthly)/i.test(l));
      const salary = salLine ? (salLine.match(/\$\s?\d[\d,]*\+?(?:\s*(?:-|–|to)\s*\$?\s?\d[\d,]*)?/) || [''])[0] + (/per month|monthly|\/\s*month/i.test(salLine) ? ' / month' : '') : '';

      const st = parseTemplateSections(lines, flat);
      const provinces = PROVINCE_WORDS.filter(p => lower.includes(p.toLowerCase()));
      return { headline, category, workType, salary, location, provinces, years, skills, languages: langs, summary, background: (st.experience.length || st.education.length) ? '' : bg, phone, email, ...st };
    }

    // Reads the sections of the resume template: experience, education, certifications, highlights, tools
    const DATE_RE = /(?:[A-Za-z]+\.?\s+)?(?:19|20)\d\s?\d\s*(?:–|-|—|to)\s*(?:present|current|(?:[A-Za-z]+\.?\s+)?(?:19|20)\d\s?\d)/i;
    function parseTemplateSections(lines, flat) {
      const sectionRows = (names, skip) => resumeSection(lines, names).split('\n')
        .filter(l => !skip.test(l) && l.length <= 130 && !/^(i am|proud|studying|thank|congrat|training on)/i.test(l) && /(?:19|20)\d{2}/.test(l)).slice(0, 8)
        .map(l => {
          const y = l.match(/(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(?:19|20)\d{2}(?:\s*[–-]\s*(?:(?:19|20)\d{2}|present))?\s*$/i);
          const text = y ? l.slice(0, y.index).trim() : l;
          const cut = text.search(/\s(?=(?:National|Royal|International|Institute|University|College|School|Academy|Phnom Penh)\b)/);
          const parts = /[|,—]/.test(text) ? text.split(/\s*[|,—]\s*/) : cut > 8 ? [text.slice(0, cut), text.slice(cut).trim()] : [text];
          return { first: parts[0], rest: parts.slice(1).join(', '), year: y ? y[0] : '' };
        });
      const education = sectionRows('education', /^(degree|languages?)\b/i).filter(e => e.year).map(e => ({ degree: e.first, institution: e.rest, year: e.year }));
      const certs = sectionRows('certifications? (?:&|and) training|certifications?', /^program\b/i).filter(e => e.year).map(e => ({ program: e.first, issuer: e.rest, year: e.year }));

      const ex = resumeSection(lines, 'professional experience|work experience|experience|employment history').split('\n');
      const metas = [];
      ex.forEach((l, i) => {
        const m = l.length < 140 && DATE_RE.exec(l);
        if (!m) return;
        const before = l.slice(0, m.index).replace(/[|\s]+$/, ''), after = l.slice(m.index + m[0].length).replace(/^[\s|,-]+/, '');
        const meta = { i, period: m[0].replace(/(\d{3})\s(\d)(?!\d)/g, '$1$2') };
        if (before.length > 2) { const p = before.split(/\s*\|\s*/); Object.assign(meta, { company: p[0], location: p[1] || after, title: ex[i - 1] || '', start: i - 1 }); }
        else Object.assign(meta, { company: ex[i - 1] || '', location: after, title: ex[i - 2] || '', start: i - 2 });
        metas.push(meta);
      });
      const experience = metas.slice(0, 10).map((m, k) => {
        const end = k + 1 < metas.length ? Math.max(m.i + 1, metas[k + 1].start) : ex.length;
        const duties = [], wins = [];
        let mode = duties;
        ex.slice(m.i + 1, end).forEach(l => {
          if (/^key achievements?:?$/i.test(l)) mode = wins;
          else if (/^key responsibilities:?$/i.test(l)) mode = duties;
          else mode.push(l);
        });
        const clean = t => String(t || '').replace(/[\s|]+$/, '');
        return { title: clean(m.title), company: clean(m.company), period: m.period, location: clean(m.location), duties: duties.slice(0, 10).join('\n'), wins: wins.slice(0, 8).join('\n') };
      });

      const highlights = resumeSection(lines, 'career highlights').split('\n').filter(l => l.length > 15).slice(0, 6).join('\n');
      const tools = resumeSection(lines, '(?:hr )?systems (?:&|and) tools').slice(0, 500);
      const telegram = (flat.match(/telegram:?\s*(@[\w]+)/i) || ['', ''])[1];
      const linkedin = (flat.match(/linkedin\.com\/in\/[\w-]+/i) || [''])[0];
      const availability = (flat.match(/availability:?\s*([^\n]+)/i) || ['', ''])[1];
      const referenceLines = resumeSection(lines, 'references?').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 10);
      const references = referenceLines.map(line => {
        const email = (line.match(/[\w.+-]+@[\w-]+\.[\w.-]+/) || [''])[0];
        const phone = (line.match(/(?:\+?855|0)[\s-]?\d{2}[\s-]?\d{3}[\s-]?\d{3,4}/) || [''])[0];
        const rest = line.replace(email, '').replace(phone, '').replace(/[|,;]+$/, '').trim();
        const parts = rest.split(/\s*[|,]\s*/).map(x => x.trim()).filter(Boolean);
        const name = parts.shift() || '';
        return { name, position: parts.join(', '), phone, email };
      }).filter(ref => ref.name || ref.phone || ref.email);
      return { experience, education, certs, highlights, tools, telegram, linkedin, availability, references };
    }

    function cleanResume(d) {
      const s = (v, n) => String(v ?? '').trim().slice(0, n);
      const rowsOf = (a, keys) => (Array.isArray(a) ? a : []).slice(0, 12).map(o => Object.fromEntries(keys.map(k => [k, s(o && o[k], 1200)]))).filter(o => Object.values(o).some(Boolean));
      return {
        headline: s(d.headline, 80) || 'Imported resume',
        category: RESUME_CATEGORIES.includes(d.category) ? d.category : 'Admin & Hospitality',
        workType: ['Full-time', 'Part-time', 'Freelance'].includes(d.workType) ? d.workType : 'Full-time',
        salary: s(d.salary, 40), location: s(d.location, 60) || 'Phnom Penh',
        years: /^\d{1,2}$/.test(String(d.years)) ? String(d.years) : '',
        skills: s(d.skills, 200) || 'To be added', languages: s(d.languages, 80) || 'Khmer',
        summary: s(d.summary, 600) || 'Imported resume. Please add a short professional summary.',
        background: s(d.background, 600), phone: s(d.phone, 30), email: s(d.email, 80),
        highlights: s(d.highlights, 800), tools: s(d.tools, 600), availability: s(d.availability, 60), telegram: s(d.telegram, 40), linkedin: s(d.linkedin, 80),
        provinces: Array.isArray(d.provinces) ? d.provinces.map(x => s(x, 80)).filter(Boolean).slice(0, 25) : [],
        coverUrl: null, cvTemplate: 'slate',
        references: rowsOf(d.references, ['name', 'position', 'phone', 'email']),
        experience: rowsOf(d.experience, ['title', 'company', 'period', 'location', 'duties', 'wins']),
        education: rowsOf(d.education, ['degree', 'institution', 'year']),
        certs: rowsOf(d.certs, ['program', 'issuer', 'year'])
      };
    }

    const LIB_URLS = {
      mammoth: 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js',
      pdfjsLib: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'
    };
    const PDF_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    function ensureLib(name) {
      if (window[name]) return Promise.resolve();
      return new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = LIB_URLS[name];
        s.onload = res;
        s.onerror = () => rej(new Error('reader library could not load (check internet)'));
        document.head.appendChild(s);
      });
    }

    async function extractResumeText(file) {
      const ext = file.name.split('.').pop().toLowerCase();
      if (ext === 'txt' || ext === 'md') return file.text();
      if (ext === 'docx') {
        await ensureLib('mammoth');
        return (await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
      }
      if (ext === 'pdf') {
        await ensureLib('pdfjsLib');
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER;
        const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
        let out = '';
        for (let p = 1; p <= Math.min(pdf.numPages, 5); p++) {
          const items = (await (await pdf.getPage(p)).getTextContent()).items;
          let y = null;
          items.forEach(it => {
            const iy = it.transform[5];
            out += (y !== null && Math.abs(iy - y) > 2 ? '\n' : ' ') + it.str;
            y = iy;
          });
          out += '\n';
        }
        return out;
      }
      throw new Error('.' + ext + ' is not supported, use PDF, DOCX or TXT');
    }

    function triggerResumeImport() {
      if (!isSeeker()) { showToast('Log in as a Job Seeker or Freelancer to import resumes'); return; }
      document.getElementById('resume-import-input').click();
    }

    async function importResumeFiles(input) {
      const files = [...input.files].slice(0, 10);
      input.value = '';
      if (!files.length || !isSeeker()) return;
      showToast(`Reading ${files.length} file${files.length > 1 ? 's' : ''}...`);
      let ok = 0;
      const failed = [];
      for (const file of files) {
        try {
          if (file.size > 5 * 1024 * 1024) throw new Error('over 5 MB');
          const text = (await extractResumeText(file)).trim();
          if (text.length < 30) throw new Error('no readable text, it may be a scanned image');
          let data = parseResumeText(text, file.name);
          if (AI_ENDPOINT) {
            try {
              const res = await fetch(AI_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task: 'parse_resume', fileName: file.name, text: text.slice(0, 12000) }) });
              if (res.ok) { const j = await res.json(); if (j.resume) data = { ...data, ...j.resume }; }
            } catch (e) { /* keep the built-in parse */ }
          }
          const { phone, email, ...rest } = cleanResume(data);
          resumes.unshift({ id: `R-${Date.now()}-${ok}`, ownerId: currentUser.id, ownerName: currentUser.name, status: 'Available', published: false, source: file.name, createdAt: Date.now(), updatedAt: Date.now(), ...rest, phone: phone || currentUser.phone, email: email || currentUser.email });
          ok++;
        } catch (err) { failed.push(`${file.name} (${err.message})`); }
      }
      saveResumes();
      refreshTalentViews();
      showToast((ok ? `Imported ${ok} resume${ok > 1 ? 's' : ''} as private drafts. Review and publish them in My resumes.` : 'No resumes were imported.') + (failed.length ? ` Failed: ${failed.join('; ')}` : ''));
      if (ok) openApplicationsDrawer();
    }

    // ---- Applicant photo ----
    let resumePhotoDraft = '';
    // Default avatar picture (person silhouette) used when a profile has no photo
    const DEFAULT_AVATAR = 'data:image/svg+xml;utf8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#DBEAFE"/><stop offset="1" stop-color="#93C5FD"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/><circle cx="60" cy="46" r="21" fill="#fff" fill-opacity=".95"/><path d="M18 120c0-26 19-42 42-42s42 16 42 42z" fill="#fff" fill-opacity=".95"/></svg>');
    function avatarHtml(r, size, text, bg, round = 'rounded-xl') {
      const owner = users.find(u => u.id === r.ownerId);
      const own = [r.photo, owner && owner.photo].find(p => p && String(p).startsWith('data:image/'));
      const src = own || DEFAULT_AVATAR;
      return `<img src="${src}" alt="${esc(applicantName(r))}" class="${size} ${round} object-cover shrink-0 bg-slate-100 ${own ? '' : 'ring-1 ring-blue-200'}" />`;
    }

    function renderPhotoPreview() {
      document.getElementById('rs-photo-preview').innerHTML = resumePhotoDraft
        ? `<img src="${resumePhotoDraft}" alt="Applicant photo" class="w-full h-full object-cover" />`
        : '<i class="fa-solid fa-user"></i>';
      document.getElementById('rs-photo-remove').classList.toggle('hidden', !resumePhotoDraft);
    }

    // Crops to a centered square and shrinks to 240px so it stays small in browser storage
    function fileToPhoto(file) {
      return new Promise((resolve, reject) => {
        if (!file.type.startsWith('image/')) return reject(new Error('Choose an image file (JPG, PNG or WebP)'));
        if (file.size > 8 * 1024 * 1024) return reject(new Error('That image is over 8 MB'));
        const url = URL.createObjectURL(file), img = new Image();
        img.onload = () => {
          const S = 240, m = Math.min(img.width, img.height), c = document.createElement('canvas');
          c.width = c.height = S;
          c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
          URL.revokeObjectURL(url);
          resolve(c.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that image')); };
        img.src = url;
      });
    }

    async function onResumePhoto(input) {
      const file = input.files[0];
      input.value = '';
      if (!file) return;
      try {
        resumePhotoDraft = await fileToPhoto(file); rsUpdateComplete();
        renderPhotoPreview();
      } catch (err) { showToast(err.message); }
    }

    function removeResumePhoto() {
      resumePhotoDraft = ''; rsUpdateComplete();
      renderPhotoPreview();
    }

    // ---- Resume dates: generated automatically on create, edit, import and publish changes ----
    const fullDate = ts => new Date(ts).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
    function updatedLabel(r) {
      if (!r.updatedAt) return '';
      const days = Math.floor((Date.now() - r.updatedAt) / 864e5);
      if (days < 1) return 'Updated today';
      if (days === 1) return 'Updated yesterday';
      return days < 30 ? `Updated ${days} days ago` : `Updated ${fullDate(r.updatedAt)}`;
    }


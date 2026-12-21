    // ---- Resume attachments (CV / other files) ----
    // Files are stored in this browser's IndexedDB (too large for localStorage). A live site needs server storage.
    let resumeFilesDraft = [], resumeFilesOriginal = [];
    const pendingFiles = new Map();
    const FILE_EXTS = ['pdf', 'doc', 'docx', 'txt', 'png', 'jpg', 'jpeg'];
    const fmtSize = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

    function idbOp(mode, fn) {
      return new Promise((resolve, reject) => {
        const open = indexedDB.open('cw_resume_files', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('files');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('files', mode);
          const req = fn(tx.objectStore('files'));
          tx.oncomplete = () => { open.result.close(); resolve(req.result); };
          tx.onerror = () => reject(tx.error);
        };
      });
    }
    const idbPut = (id, blob) => idbOp('readwrite', s => s.put(blob, id));
    const idbGet = id => idbOp('readonly', s => s.get(id));
    const idbDel = id => idbOp('readwrite', s => s.delete(id));

    async function persistResumeFiles() {
      for (const f of resumeFilesDraft) if (pendingFiles.has(f.id)) await idbPut(f.id, pendingFiles.get(f.id));
      for (const id of resumeFilesOriginal) if (!resumeFilesDraft.some(f => f.id === id)) await idbDel(id);
      pendingFiles.clear();
    }

    function renderResumeFiles() {
      document.getElementById('rs-file-list').innerHTML = resumeFilesDraft.map(f => `
        <div class="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <span class="px-2 py-0.5 rounded-md ${f.kind === 'CV' ? 'bg-cwRedLight text-cwRed' : 'bg-cwBlueLight text-cwBlue'} font-extrabold">${esc(f.kind)}</span>
          <span class="truncate flex-1 font-semibold text-slate-700">${esc(f.name)}</span>
          <span class="text-slate-400 shrink-0">${fmtSize(f.size)}</span>
          <button type="button" onclick="removeResumeFile('${f.id}')" class="text-cwRed font-bold shrink-0" title="Remove"><i class="fa-solid fa-xmark"></i></button>
        </div>`).join('');
    }

    function onResumeFiles(input) {
      const kind = document.getElementById('rs-file-kind').value;
      const problems = [];
      [...input.files].forEach((file, i) => {
        const ext = file.name.split('.').pop().toLowerCase();
        if (resumeFilesDraft.length >= 5) return problems.push(`${file.name} (limit is 5 files)`);
        if (!FILE_EXTS.includes(ext)) return problems.push(`${file.name} (type not supported)`);
        if (file.size > 30 * 1024 * 1024) return problems.push(`${file.name} (over 30 MB)`);
        const id = `F-${Date.now()}-${i}`;
        pendingFiles.set(id, file);
        resumeFilesDraft.push({ id, name: file.name, type: file.type, size: file.size, kind });
      });
      input.value = '';
      renderResumeFiles();
      if (problems.length) showToast('Not attached: ' + problems.join('; '));
    }

    function removeResumeFile(id) {
      resumeFilesDraft = resumeFilesDraft.filter(f => f.id !== id);
      pendingFiles.delete(id);
      renderResumeFiles();
    }

    // ---- CV Studio integration ----
    // Adds a generated PDF to the pending attachment list; it uploads and links when the resume is saved.
    function attachCvStudioPdf(file) {
      const id = `F-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      pendingFiles.set(id, file);
      resumeFilesDraft.push({ id, name: file.name, type: file.type || 'application/pdf', size: file.size, kind: 'CV', generated: true });
      renderResumeFiles();
      if (typeof rsUpdateComplete === 'function') rsUpdateComplete();
      window.dispatchEvent(new Event('cw-resume-changed'));
    }

    // Records a CV Studio file that was already uploaded and linked through the API.
    function addResumeFileFromServer(file) {
      const kind = file.kind === 'CV' ? 'CV' : 'Other';
      const meta = { id: file.id, name: file.name, type: file.mimeType, size: file.size, kind, serverFile: true, url: file.url };
      const existing = resumeFilesDraft.find(f => f.id === file.id);
      if (existing) Object.assign(existing, meta); else resumeFilesDraft.push({ ...meta });
      if (!resumeFilesOriginal.includes(file.id)) resumeFilesOriginal.push(file.id);
      renderResumeFiles();
      const row = editingResumeId && resumes.find(x => x.id === editingResumeId);
      if (row) {
        row.attachments = [...(row.attachments || []).filter(a => a && a.id !== file.id), { ...meta }];
        row.updatedAt = Date.now();
        saveResumes();
        refreshTalentViews();
      }
      if (typeof rsUpdateComplete === 'function') rsUpdateComplete();
      window.dispatchEvent(new Event('cw-resume-changed'));
    }

    function attachmentsHtml(r) {
      const files = r.attachments || [];
      if (!files.length) return '';
      return `<div><div class="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">Attached files</div><div class="space-y-1.5">${files.map(f => `
        <div class="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <span class="px-2 py-0.5 rounded-md ${f.kind === 'CV' ? 'bg-cwRedLight text-cwRed' : 'bg-cwBlueLight text-cwBlue'} font-extrabold">${esc(f.kind)}</span>
          <span class="truncate flex-1 font-semibold text-slate-700">${esc(f.name)}</span>
          <span class="text-slate-400 shrink-0">${fmtSize(f.size)}</span>
          <button onclick="downloadResumeFile('${r.id}', '${f.id}')" class="px-2.5 py-1.5 rounded-lg bg-cwNavy text-white font-bold shrink-0"><i class="fa-solid fa-download"></i> Download</button>
        </div>`).join('')}</div></div>`;
    }

    // Compact CV / attached-files block shown in the profile header (top right, under the action buttons).
    // When the applicant has no CV attached, it offers a button that generates a PDF CV from the resume data.
    function headerFilesHtml(r, locked) {
      const files = (r.attachments || []).slice().sort((a, b) => (b.kind === 'CV') - (a.kind === 'CV'));
      const hasUploadedCv = files.some(f => f.kind === 'CV' && !f.generated);
      const hasGen = files.some(f => f.generated);
      const gbtn = 'inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold shadow-sm shrink-0 transition ';
      const label = '<div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1 sm:text-right"><i class="fa-solid fa-paperclip mr-1"></i>CV / Resume files</div>';
      if (locked) {
        if (!files.length) return `<div class="w-full sm:w-[22rem] max-w-full">${label}<div class="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-600"><span class="flex-1 font-semibold min-w-0">No CV attached</span><button type="button" onclick="openPayModal('${r.id}')" class="${gbtn}bg-cwBlue hover:bg-cwBlueDark text-white"><i class="fa-solid fa-lock"></i> Unlock to generate PDF</button></div></div>`;
        const kinds = [...new Set(files.map(a => a.kind))].map(esc).join(', ');
        return `<div class="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 w-full sm:w-[22rem] max-w-full"><i class="fa-solid fa-paperclip text-slate-400"></i><span class="font-semibold min-w-0">${files.length} file${files.length > 1 ? 's' : ''} (${kinds}) <i class="fa-solid fa-lock mx-0.5"></i> after unlock</span></div>`;
      }
      const genBtn = hasUploadedCv ? '' : `<button type="button" onclick="generateResumePdf('${r.id}')" class="${gbtn}bg-cwBlue hover:bg-cwBlueDark text-white"><i class="fa-solid fa-file-pdf"></i> ${hasGen ? 'Regenerate PDF' : 'Generate CV (PDF)'}</button>`;
      const rows = files.map(f => `
          <div class="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <span class="px-1.5 py-0.5 rounded-md ${f.kind === 'CV' ? 'bg-cwRedLight text-cwRed' : 'bg-cwBlueLight text-cwBlue'} font-extrabold">${esc(f.kind)}</span>
            <span class="truncate flex-1 min-w-0 font-semibold text-slate-700" title="${esc(f.name)}">${esc(f.name)}</span>
            <span class="text-slate-400 shrink-0 hidden md:inline">${fmtSize(f.size)}</span>
            <button type="button" onclick="downloadResumeFile('${r.id}', '${f.id}')" class="px-2.5 py-1 rounded-lg bg-cwNavy text-white font-bold shrink-0"><i class="fa-solid fa-download"></i> Download</button>
          </div>`).join('');
      if (!files.length) return `<div class="w-full sm:w-[22rem] max-w-full min-w-0">${label}<div class="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500"><span class="flex-1 font-semibold min-w-0">No CV attached</span>${genBtn}</div></div>`;
      return `<div class="w-full sm:w-[22rem] max-w-full min-w-0">${label}<div class="space-y-1.5 max-h-[7.5rem] overflow-y-auto">${rows}</div>${genBtn ? `<div class="mt-1.5 flex sm:justify-end">${genBtn}</div>` : ''}</div>`;
    }

    // ---- Generate a PDF CV from the resume data ----
    // Standard PDF fonts only cover Latin text; characters outside that range (e.g. Khmer script) are left out.
    function buildResumePdf(r, templateId) {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const W = 595.28, H = 841.89, M = 42, CW = W - 2 * M;
      let y = 0, skipped = false;
      const THEMES = {
        slate: { headerBg: [241, 245, 249], headerH: 112, name: [15, 23, 42], headline: [71, 85, 105], contact: [71, 85, 105], accent: [71, 85, 105], section: [51, 65, 85], line: [203, 213, 225], text: [51, 65, 85] },
        navy: { headerBg: [15, 23, 42], headerH: 122, name: [255, 255, 255], headline: [147, 197, 253], contact: [226, 232, 240], accent: [0, 102, 204], section: [0, 102, 204], line: [0, 102, 204], text: [51, 65, 85] },
        banner: { headerBg: [37, 99, 235], headerH: 118, name: [255, 255, 255], headline: [219, 234, 254], contact: [239, 246, 255], accent: [30, 64, 175], section: [30, 64, 175], line: [147, 197, 253], text: [51, 65, 85] }
      };
      const theme = THEMES[templateId] || THEMES.slate;
      const NAVY = [15, 23, 42], GREY = theme.contact, TEXT = theme.text;
      const t = v => {
        const raw = String(v == null ? '' : v).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[▸▪●]/g, '•').replace(/ /g, ' ');
        const out = raw.replace(/[^\n -~¡-ÿ–—•…]/g, '');
        if (out.replace(/\s/g, '').length < raw.replace(/\s/g, '').length) skipped = true;
        return out;
      };
      const L = v => t(v).split('\n').map(x => x.trim()).filter(Boolean);
      const ensure = h => { if (y + h > H - 50) { doc.addPage(); y = M; } };
      const font = (size, style, color) => { doc.setFont('helvetica', style || 'normal'); doc.setFontSize(size); doc.setTextColor(...(color || TEXT)); };
      const para = (text, size, style, color, indent, gap) => {
        font(size, style, color);
        doc.splitTextToSize(text, CW - (indent || 0)).forEach(line => { ensure(size * 1.4); doc.text(line, M + (indent || 0), y); y += size * 1.4; });
        y += gap || 0;
      };
      const bullet = (text, size) => {
        font(size || 9.5, 'normal', TEXT);
        const lines = doc.splitTextToSize(text, CW - 16);
        lines.forEach((line, i) => { ensure((size || 9.5) * 1.4); if (!i) doc.text('•', M + 4, y); doc.text(line, M + 16, y); y += (size || 9.5) * 1.4; });
      };
      const heading = title => {
        ensure(40); y += 8; font(10.5, 'bold', theme.section); doc.text(title.toUpperCase(), M, y); y += 5;
        doc.setDrawColor(...theme.line); doc.setLineWidth(1); doc.line(M, y, W - M, y); y += 14;
      };

      // Header band (template-aware)
      doc.setFillColor(...theme.headerBg); doc.rect(0, 0, W, theme.headerH, 'F');
      if (templateId === 'banner') { doc.setFillColor(250, 204, 21); doc.rect(0, 0, 8, theme.headerH, 'F'); }
      if (templateId === 'navy') { doc.setFillColor(...theme.accent); doc.rect(0, theme.headerH - 5, W, 5, 'F'); }
      if (templateId === 'slate' || !templateId) { doc.setFillColor(...theme.line); doc.rect(0, theme.headerH - 2, W, 2, 'F'); }
      let textW = CW;
      if (r.photo && !r.gen_photo && /^data:image\/(png|jpe?g|webp)/i.test(r.photo)) {
        try {
          const fmt = /png/i.test(r.photo.slice(0, 30)) ? 'PNG' : /webp/i.test(r.photo.slice(0, 30)) ? 'WEBP' : 'JPEG';
          doc.addImage(r.photo, fmt, W - M - 86, 18, 86, 86); textW = CW - 100;
        } catch (e) { /* photo skipped */ }
      }
      font(24, 'bold', theme.name); doc.text(doc.splitTextToSize(t(r.applicantName || r.ownerName || 'Applicant'), textW)[0], M, 50);
      font(12.5, 'bold', theme.headline); doc.text(doc.splitTextToSize(t(r.headline), textW)[0] || '', M, 70);
      font(9, 'normal', theme.contact);
      const c1 = [r.phone, r.email].filter(Boolean).map(t).join('   |   '), c2 = [r.telegram, r.linkedin, r.location].filter(Boolean).map(t).join('   |   ');
      if (c1) doc.text(doc.splitTextToSize(c1, textW)[0], M, 90);
      if (c2) doc.text(doc.splitTextToSize(c2, textW)[0], M, 104);
      y = theme.headerH + 18;

      if (r.summary) { heading('Professional summary'); para(t(r.summary), 10, 'normal', TEXT, 0, 4); }
      const hl = L(r.highlights);
      if (hl.length) { heading('Career highlights'); hl.forEach(x => bullet(x)); }
      const exp = r.experience || [];
      if (exp.length) {
        heading('Professional experience');
        exp.forEach(e => {
          ensure(44);
          if (e.title) para(t(e.title), 10.5, 'bold', NAVY, 0, 0);
          if (e.company) para(t(e.company), 10, 'bold', theme.section, 0, 0);
          const meta = [e.period, e.location].filter(Boolean).map(t).join('   |   ');
          if (meta) para(meta, 9, 'italic', GREY, 0, 3);
          if (L(e.duties).length) { para('Key responsibilities', 9.5, 'bold', NAVY, 0, 1); L(e.duties).forEach(x => bullet(x)); }
          if (L(e.wins).length) { para('Key achievements', 9.5, 'bold', theme.section, 0, 1); L(e.wins).forEach(x => bullet(x)); }
          y += 6;
        });
      }
      if (r.background) para(t(r.background), 9.5, 'normal', TEXT, 0, 4);
      const edu = r.education || [];
      if (edu.length) { heading('Education'); edu.forEach(e => { para(t(e.degree), 10.5, 'bold', NAVY, 0, 0); para([e.institution, e.year].filter(Boolean).map(t).join('   |   '), 9.5, 'normal', GREY, 0, 4); }); }
      const certs = r.certs || [];
      if (certs.length) { heading('Certifications & training'); certs.forEach(c => { para(t(c.program), 10.5, 'bold', NAVY, 0, 0); para([c.issuer, c.year].filter(Boolean).map(t).join('   |   '), 9.5, 'normal', GREY, 0, 4); }); }
      const skills = String(r.skills || '').split(',').map(x => t(x).trim()).filter(Boolean);
      if (skills.length) { heading('Key skills'); para(skills.join('  •  '), 10, 'normal', TEXT, 0, 4); }
      const langs = String(r.languages || '').split(/[,;|\/·]/).map(x => t(x).trim()).filter(Boolean);
      if (langs.length) { heading('Languages'); para(langs.join('  •  '), 10, 'normal', TEXT, 0, 4); }
      const tools = L(r.tools);
      if (tools.length) { heading('Systems & tools'); tools.forEach(x => bullet(x)); }
      const facts = [['Sector', r.category], ['Work type', r.workType], ['Expected salary', r.salary], ['Availability', r.availability], ['Preferred provinces', (r.provinces || []).join(', ')], ['Years of experience', r.years ? r.years + '+ years' : '']].filter(f => f[1]);
      if (facts.length) { heading('Additional information'); facts.forEach(f => { font(10, 'bold', NAVY); ensure(14); doc.text(t(f[0]) + ':', M, y); font(10, 'normal', TEXT); doc.text(t(f[1]), M + 140, y); y += 14; }); }
      const refs = r.references || [];
      const filledRefs = refs.filter(ref => ref && String(ref.name || '').trim());
      if (filledRefs.length) {
        heading('References');
        filledRefs.forEach(ref => {
          ensure(30);
          para(t(ref.name), 10.5, 'bold', NAVY, 0, 0);
          const meta = [ref.position, ref.phone, ref.email].filter(Boolean).map(t).join('   |   ');
          if (meta) para(meta, 9.5, 'normal', GREY, 0, 5);
        });
      }

      // Footer on every page
      const pages = doc.getNumberOfPages(), stamp = new Date().toLocaleDateString('en-GB');
      for (let i = 1; i <= pages; i++) {
        doc.setPage(i); font(8, 'normal', GREY);
        doc.text(`Generated from ClickWorker profile  •  ${stamp}`, M, H - 26);
        doc.text(`Page ${i} of ${pages}`, W - M, H - 26, { align: 'right' });
      }
      return { blob: doc.output('blob'), skipped };
    }

    async function generateResumePdf(id) {
      const r = resumes.find(x => x.id === id); if (!r) return;
      if (!(window.jspdf && window.jspdf.jsPDF)) { showToast('The PDF tool could not load. Check your internet connection and try again'); return; }
      const own = rdIsOwner(r), adm = rdIsAdmin();
      if (!own && !adm && !hasPurchased(r)) { if (!isEmployer()) { openAuthModal('login', 'employer'); return; } openPayModal(id); return; }
      let res;
      try { res = buildResumePdf(r, r.cvTemplate); } catch (e) { console.error(e); showToast('Could not generate the PDF'); return; }
      const name = (String(r.applicantName || r.ownerName || 'Applicant').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') || 'Applicant') + '_CV.pdf';
      let saved = false;
      if (own || adm) {   // the owner's resume keeps the generated file so it can be downloaded again later
        try {
          (r.attachments || []).filter(a => a.generated).forEach(a => { idbDel(a.id).catch(() => {}); });
          const fid = 'F-' + Date.now() + '-gen';
          await idbPut(fid, res.blob);
          r.attachments = (r.attachments || []).filter(a => !a.generated).concat([{ id: fid, name, type: 'application/pdf', size: res.blob.size, kind: 'CV', generated: true }]);
          r.updatedAt = Date.now(); saveResumes(); saved = true;
        } catch (e) { console.error(e); }
      }
      const url = URL.createObjectURL(res.blob), a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast((saved ? 'CV generated and attached as PDF' : 'CV generated as PDF') + (res.skipped ? ' (text in non-Latin scripts, such as Khmer, is not included)' : ''));
      if (saved) { try { refreshTalentViews(); } catch (e) {} viewResumeDetails(id); }
    }

    async function downloadResumeFile(resumeId, fileId) {
      const rr = resumes.find(x => x.id === resumeId);
      if (!(currentUser && (currentUser.role === 'admin' || (rr && rr.ownerId === currentUser.id)))) {
        if (!isEmployer()) { openAuthModal('login', 'employer'); return; }
        if (!hasPurchased(rr)) { openPayModal(resumeId); return; }
      }
      const meta = ((resumes.find(x => x.id === resumeId) || {}).attachments || []).find(a => a.id === fileId);
      let blob = null;
      try { blob = await idbGet(fileId); } catch (e) { /* handled below */ }
      // API-stored files live behind /v1/files/:id, which needs the Bearer token.
      if (!blob && meta && (meta.serverFile || meta.url) && window.cwFilesBridge && typeof window.cwFilesBridge.download === 'function') {
        try {
          blob = await window.cwFilesBridge.download(meta.serverFile ? meta.id : fileId);
        } catch (e) {
          showToast(window.cwFilesBridge.errorMessage ? window.cwFilesBridge.errorMessage(e) : 'Could not download this file');
          return;
        }
      }
      if (!meta || !blob) { showToast('This file is not available in this browser'); return; }
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url;
      a.download = meta.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }


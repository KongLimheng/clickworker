    // =====================================================================
    // COMPANY PROFILE: contact, address, sector, job posts
    // =====================================================================
    function openCompanyFromModal() { if (selectedJobForModal) openCompany(selectedJobForModal.id); }
    function closeCompany() {
      const m = document.getElementById('company-modal');
      m.classList.add('hidden'); m.classList.remove('flex');
      if (document.getElementById('job-modal').classList.contains('hidden') && document.getElementById('job-split').classList.contains('hidden')) document.body.style.overflow = '';
    }
    function openCompany(jobId) {
      const job = jobsData.find(j => j.id === jobId); if (!job) return;
      const key = String(job.company || '').trim().toLowerCase();
      const emp = users.find(x => x.role === 'employer' && ((job.employerId && x.id === job.employerId) || String(x.company || '').trim().toLowerCase() === key)) || {};
      const posts = jobsData.filter(j => String(j.company || '').trim().toLowerCase() === key && jobIsLive(j));
      const set = (id, html) => { document.getElementById(id).innerHTML = html; };
      set('cm-logo', companyLogoTile(job, 'w-16 h-16 sm:w-20 sm:h-20'));
      set('cm-name', esc(job.company));
      const sectors = [...new Set([emp.sector, ...posts.map(j => j.category), job.category].filter(Boolean))];
      set('cm-tags', [...sectors, emp.companySize].filter(Boolean).map(t => `<span class="px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-bold">${esc(t)}</span>`).join(''));
      const about = document.getElementById('cm-about');
      about.textContent = emp.about || '';
      document.getElementById('cm-about-wrap').classList.toggle('hidden', !emp.about);

      const hr = ([job, ...posts].map(j => (String(j.schedule || '').match(/HR Contact:\s*(.+)$/i) || [])[1]).find(Boolean)) || '';
      const phone = String(emp.phone || '').trim(), mail = String(emp.email || '').trim();
      const site = String(emp.website || '').trim();
      const okMail = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(mail);
      const okSite = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/[^\s"'<>]*)?$/i.test(site);
      const contactName = [emp.contactName, emp.contactTitle].filter(Boolean).join(' · ') || hr;
      const row = (icon, label, val) => val ? `<div class="flex gap-3 min-w-0"><span class="w-9 h-9 shrink-0 rounded-xl bg-cwBlueLight text-cwBlue flex items-center justify-center"><i class="fa-solid ${icon}"></i></span><div class="min-w-0"><dt class="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">${label}</dt><dd class="font-semibold text-slate-800 break-words">${val}</dd></div></div>` : '';
      const places = [...new Set(posts.map(j => j.location).filter(Boolean))].join(', ');
      set('cm-facts',
        row('fa-layer-group', 'Sector', esc(sectors.join(', '))) +
        row('fa-users', 'Company size', esc(emp.companySize || '')) +
        row('fa-location-dot', 'Address', esc(emp.address || places || job.location)) +
        row('fa-user-tie', 'Contact person', esc(contactName)) +
        row('fa-phone', 'Phone / Telegram', phone ? `<a href="tel:${esc(phone.replace(/[^\d+]/g, ''))}" class="text-cwBlue hover:underline">${esc(phone)}</a>` : '') +
        row('fa-envelope', 'Email', mail ? (okMail ? `<a href="mailto:${esc(mail)}" class="text-cwBlue hover:underline">${esc(mail)}</a>` : esc(mail)) : '') +
        row('fa-globe', 'Website', site ? (okSite ? `<a href="${/^https?:/i.test(site) ? '' : 'https://'}${esc(site)}" target="_blank" rel="noopener noreferrer" class="text-cwBlue hover:underline">${esc(site)}</a>` : esc(site)) : '') +
        row('fa-briefcase', 'Open positions', `${posts.length} job${posts.length === 1 ? '' : 's'} hiring now`));

      document.getElementById('cm-count').textContent = posts.length;
      set('cm-jobs', posts.length ? posts.map(j => `
        <div class="flex flex-col sm:flex-row sm:items-center gap-3 p-3.5 rounded-xl border ${j.id === jobId ? 'border-cwBlue bg-cwBlueLight/30' : 'border-slate-200'} hover:border-cwBlue transition">
          <div class="min-w-0 flex-1">
            <div class="font-bold text-cwBlue leading-snug break-words">${esc(j.title)}</div>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-slate-600">
              <span><i class="fa-solid fa-location-dot text-cwRed"></i> ${esc(j.location)}</span>
              <span class="font-bold text-cwNavy"><i class="fa-solid fa-money-bill-wave text-emerald-600"></i> ${esc(j.salary)}</span>
              <span class="px-2 py-0.5 rounded-full bg-slate-100 font-semibold">${esc(j.type)}</span>
              <span class="font-bold text-cwRed">${esc(j.posts)}</span>
            </div>
          </div>
          <div class="flex gap-2 shrink-0">
            <button type="button" onclick="companyJobApply(${j.id})" class="flex-1 sm:flex-none px-3.5 py-2 rounded-xl border-2 border-cwBlue text-cwBlue hover:bg-cwBlueLight text-xs font-bold whitespace-nowrap"><i class="fa-solid fa-bolt"></i> Easy Apply</button>
            <button type="button" onclick="companyJobDetails(${j.id})" class="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-xs font-bold whitespace-nowrap">See more <i class="fa-solid fa-arrow-right"></i></button>
          </div>
        </div>`).join('') : '<div class="p-4 rounded-xl bg-slate-50 text-sm text-slate-500">This company has no open job posts right now.</div>');

      const m = document.getElementById('company-modal');
      m.classList.remove('hidden'); m.classList.add('flex');
      m.querySelector('.cm-body').scrollTop = 0;
      document.body.style.overflow = 'hidden';
    }
    function companyJobApply(id) { closeCompany(); openJobModal(id); }
    function companyJobDetails(id) { closeCompany(); closeJobModal(); openJobSplit(id); }
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !document.getElementById('company-modal').classList.contains('hidden')) { e.stopImmediatePropagation(); closeCompany(); }
    }, true);

    // share and bookmark the job shown in the Easy Apply window
    function updateModalSaveBtn() {
      const b = document.getElementById('jm-save'); if (!b || !selectedJobForModal) return;
      const on = savedJobIds.includes(selectedJobForModal.id);
      b.innerHTML = `<i class="fa-${on ? 'solid' : 'regular'} fa-bookmark ${on ? 'text-amber-300' : ''}"></i>`;
      b.setAttribute('aria-pressed', on); b.title = b.ariaLabel = on ? 'Remove bookmark' : 'Save job';
    }
    function jobModalShare() { if (selectedJobForModal) openShare('job', selectedJobForModal.id); }
    function jobModalSave(e) { if (!selectedJobForModal) return; toggleSaveJob(e, selectedJobForModal.id); updateModalSaveBtn(); }

    // previous / next similar job inside the Easy Apply window (keeps what the applicant already typed)
    function jobModalStep(d) {
      const L = jobNav.list; if (L.length < 2) return;
      jobNav.idx = (jobNav.idx + d + L.length) % L.length;
      openJobModal(L[jobNav.idx].id, true);
    }
    document.addEventListener('keydown', e => {
      const m = document.getElementById('job-modal');
      if (!m || m.classList.contains('hidden') || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) return;
      if (e.key === 'ArrowLeft') jobModalStep(-1); else if (e.key === 'ArrowRight') jobModalStep(1);
    });

    function closeJobModal() {
      const modal = document.getElementById('job-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function updateCvFileName(input) {
      const label = document.getElementById('cv-file-name');
      if (input.files && input.files[0]) {
        label.textContent = `Selected: ${input.files[0].name}`;
        label.classList.add('text-cwBlue');
      }
    }

    // Applications received for this employer's own job posts
    function receivedApplications() {
      if (!isEmployer()) return [];
      const co = String(currentUser.company || '').trim().toLowerCase();
      return atsCandidates.filter(c => c.direct && (c.employerId ? c.employerId === currentUser.id : co && String(c.company || '').trim().toLowerCase() === co));
    }
    async function downloadApplicantCv(id) {
      const c = receivedApplications().find(x => x.id === id);
      let blob = null;
      if (c && c.cv) { try { blob = await idbGet(c.cv.id); } catch (e) { /* handled below */ } }
      if (!blob) { showToast('This CV is not available in this browser'); return; }
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = c.cv.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    let applySending = false;
    async function submitApplication(e) {
      e.preventDefault();
      if (applySending) return;
      const form = e.target;
      if (!selectedJobForModal) return;

      const job = selectedJobForModal;
      const clean = id => document.getElementById(id).value.replace(/[<>"]/g, '').trim();
      const name = clean('app-name'), skills = clean('app-skills'), phone = clean('app-phone'), email = clean('app-email');
      const matchScore = Math.floor(85 + Math.random() * 14);

      const file = document.getElementById('app-cv-file').files[0];
      let cv = null;
      if (file) {
        if (!/\.(pdf|docx?)$/i.test(file.name) || file.size > 5 * 1024 * 1024) { showToast('Attach a PDF or Word file of 5 MB or less'); return; }
        cv = { id: `app-cv-${Date.now()}`, name: file.name };
        applySending = true;
        try { await idbPut(cv.id, file); }
        catch (err) { showToast('Could not save your CV. Application not sent.'); return; }
        finally { applySending = false; }
      }

      const newApp = {
        id: `APP-${Math.floor(102 + Math.random() * 890)}`,
        jobTitle: job.title,
        company: job.company,
        appliedDate: "Just now",
        stage: "Applied",
        matchScore: matchScore
      };
      myApplications.unshift(newApp);
      saveToStorage(STORAGE_KEYS.APPS, myApplications);

      atsCandidates.unshift({
        id: `C-${Date.now()}`,
        name: name,
        role: job.title.split('(')[0].trim(),
        stage: "Applied",
        score: matchScore,
        tag: skills.split(',')[0].trim() || "Verified",
        appId: newApp.id,
        ownerId: currentUser ? currentUser.id : undefined,
        direct: true, jobId: job.id, jobTitle: job.title, employerId: job.employerId, phone, email, skills, cv, date: new Date().toISOString(),
        company: job.company
      });
      saveToStorage(STORAGE_KEYS.ATS, atsCandidates);

      updateApplicationsUI();
      renderAtsPipeline();
      closeJobModal();
      form.reset();
      document.getElementById('cv-file-name').textContent = "Click to select your CV file (or use Quick Profile)";

      showToast(`Application submitted for ${job.title}! AI Skill Match: ${matchScore}%`);
    }


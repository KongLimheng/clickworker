    // =====================================================================
    // JOB MODAL & AUTOMATIC JOB SEEKER PRE-FILL
    // =====================================================================
    // Company information shown in the Easy Apply window (logo, sector, size, place, website, about, open roles)
    function companyLogoTile(job, cls) {
      const own = String(job.company).trim().toLowerCase().startsWith('clickworker');
      const logo = employerLogoFor(job) || (own ? (document.getElementById('nav-logo') || {}).src || '' : '');
      if (logo) return `<img src="${logo}" alt="${esc(job.company)} logo" class="${cls} object-contain bg-white rounded-2xl border border-slate-200 p-2" />`;
      const ini = String(job.company).replace(/\(.*?\)|Co\.,?|Ltd\.?|&/gi, ' ').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
      return `<span class="${cls} rounded-2xl bg-cwNavy text-white font-extrabold text-2xl flex items-center justify-center" role="img" aria-label="${esc(job.company)}">${esc(ini)}</span>`;
    }
    function fillCompanyCard(job) {
      const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
      const name = String(job.company || '').trim().toLowerCase();
      const emp = users.find(x => x.role === 'employer' && ((job.employerId && x.id === job.employerId) || String(x.company || '').trim().toLowerCase() === name)) || {};
      set('modal-company-logo', companyLogoTile(job, 'w-20 h-20'));
      set('modal-company-name', esc(job.company));
      const tags = [emp.sector || job.category, emp.companySize].filter(Boolean);
      set('modal-company-tags', tags.map(t => `<span class="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">${esc(t)}</span>`).join(''));
      const about = document.getElementById('modal-company-about');
      about.textContent = emp.about || '';
      about.classList.toggle('hidden', !emp.about);
      const open = jobsData.filter(j => j.company === job.company && jobIsLive(j)).length;
      const hr = (String(job.schedule || '').match(/HR Contact:\s*(.+)$/i) || [])[1];
      const site = String(emp.website || '').trim();
      const siteOk = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/[^\s"'<>]*)?$/i.test(site);
      const row = (icon, label, val) => val ? `<div class="flex gap-2.5 min-w-0"><i class="fa-solid ${icon} text-cwBlue w-4 mt-0.5 shrink-0"></i><div class="min-w-0"><dt class="text-[11px] font-semibold text-slate-500">${label}</dt><dd class="font-semibold text-slate-800 break-words">${val}</dd></div></div>` : '';
      set('modal-company-facts',
        row('fa-location-dot', 'Location', esc(emp.address || job.location)) +
        row('fa-briefcase', 'Open positions', `${open} job${open === 1 ? '' : 's'} hiring now`) +
        row('fa-globe', 'Website', site ? (siteOk ? `<a href="${/^https?:/i.test(site) ? '' : 'https://'}${esc(site)}" target="_blank" rel="noopener noreferrer" class="text-cwBlue hover:underline">${esc(site)}</a>` : esc(site)) : '') +
        row('fa-user-tie', 'HR contact', hr ? esc(hr) : ''));
    }

    function openJobModal(jobId, keepNav) {
      const job = jobsData.find(j => j.id === jobId);
      if (!job) return;
      selectedJobForModal = job;
      if (!keepNav) jobNav = window.jobNavFor ? window.jobNavFor(jobId) : { list: [job], idx: 0 };

      document.getElementById('modal-job-type').textContent = job.type;
      document.getElementById('modal-job-cat').textContent = job.category;
      document.getElementById('modal-job-title').textContent = job.title;
      document.getElementById('modal-job-company').textContent = `${job.company} • ${job.schedule}`;
      const mcover = document.getElementById('modal-job-cover');
      mcover.classList.toggle('hidden', !job.cover);
      if (job.cover) mcover.src = job.cover; else mcover.removeAttribute('src');
      document.getElementById('modal-job-salary').textContent = job.salary;
      document.getElementById('modal-job-location').textContent = job.location;
      document.getElementById('modal-job-posts').textContent = job.posts;
      document.getElementById('modal-job-desc').innerHTML = formatJobText(job.description);
      fillCompanyCard(job);

      document.getElementById('modal-job-benefits').innerHTML = job.benefits.map(b => `
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
          <i class="fa-solid fa-circle-check text-emerald-500"></i> ${b}
        </span>
      `).join('');

      const autofillEl = document.getElementById('autofill-indicator');
      if (currentUser && currentUser.role === 'seeker') {
        document.getElementById('app-name').value = currentUser.name || '';
        document.getElementById('app-phone').value = currentUser.phone || '';
        document.getElementById('app-email').value = currentUser.email || '';
        document.getElementById('app-skills').value = currentUser.skill || '';
        autofillEl.textContent = `Auto-filled from ${currentUser.name}'s profile`;
        autofillEl.className = 'text-xs font-bold text-emerald-600';
      } else {
        autofillEl.textContent = 'Instant ATS Sync';
        autofillEl.className = 'text-xs font-semibold text-cwBlue';
      }

      const modal = document.getElementById('job-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      const many = jobNav.list.length > 1;
      modal.classList.toggle('jm-single', !many);
      const cnt = document.getElementById('jm-count-h');
      if (cnt) cnt.textContent = many ? `${jobNav.idx + 1} / ${jobNav.list.length}` : '';
      modal.querySelectorAll('.jm-body, .jm-info, .jm-form').forEach(el => { el.scrollTop = 0; });
      updateModalSaveBtn();
    }



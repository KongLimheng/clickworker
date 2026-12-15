    // =====================================================================
    // EMPLOYER COMPANY LOGO
    // Employers upload a logo at registration or later from My Portal. It shows on job cards,
    // the job details window, the pipeline and the top bar. Stored small (max 256px PNG) in the browser.
    // =====================================================================
    let companyLogoDraft = '';

    function fileToLogo(file) {
      return new Promise((resolve, reject) => {
        if (!/^image\/(png|jpe?g|webp|svg\+xml)$/.test(file.type)) return reject(new Error('Choose a PNG, JPG, WebP or SVG image'));
        if (file.size > 4 * 1024 * 1024) return reject(new Error('That image is over 4 MB'));
        const url = URL.createObjectURL(file), img = new Image();
        img.onload = () => {
          const MAX = 256, w = img.naturalWidth || img.width || MAX, h = img.naturalHeight || img.height || MAX;
          const k = Math.min(1, MAX / Math.max(w, h)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));   // keeps the logo's own proportions
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          resolve(c.toDataURL('image/png'));
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that image')); };
        img.src = url;
      });
    }

    // Looks up the employer's current logo (by employer id, then by company name)
    function employerLogoFor(job) {
      if (job && job.postLogo) return job.postLogo;
      const name = String((job && job.company) || '').trim().toLowerCase();
      const u = users.find(x => x.role === 'employer' && x.logo && ((job && job.employerId && x.id === job.employerId) || String(x.company || '').trim().toLowerCase() === name));
      return u ? u.logo : ((job && job.logo) || '');
    }

    // Small logo tile, or the building icon when no logo exists
    function companyIcon(company, employerId, fallbackLogo, size = 'w-8 h-8') {
      const logo = employerLogoFor({ company, employerId, logo: fallbackLogo });
      return logo
        ? `<img src="${logo}" alt="${esc(company)} logo" class="${size} rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0" />`
        : `<i class="fa-solid fa-building text-slate-400 w-4"></i>`;
    }

    function renderRegLogo() {
      const prev = document.getElementById('reg-emp-logo-preview'); if (!prev) return;
      prev.innerHTML = companyLogoDraft ? `<img src="${companyLogoDraft}" alt="Company logo" class="w-full h-full object-contain p-1" />` : '<i class="fa-regular fa-building"></i>';
      document.getElementById('reg-emp-logo-remove').classList.toggle('hidden', !companyLogoDraft);
    }
    async function onRegLogo(input) {
      const f = input.files && input.files[0]; input.value = '';
      if (!f) return;
      try { companyLogoDraft = await fileToLogo(f); renderRegLogo(); } catch (e) { showToast(e.message); }
    }
    function removeRegLogo() { companyLogoDraft = ''; renderRegLogo(); }

    function applyCompanyLogo(logo) {
      if (!isEmployer()) return;
      currentUser.logo = logo || '';
      const u = users.find(x => x.id === currentUser.id);
      if (u) u.logo = currentUser.logo;
      saveToStorage(STORAGE_KEYS.USERS, users);
      saveToStorage(STORAGE_KEYS.SESSION, currentUser);
      renderAuthUI();
      filterJobs();
      renderAtsPipeline();
      updateApplicationsUI();
    }
    async function onCompanyLogoFile(input) {
      const f = input.files && input.files[0]; input.value = '';
      if (!f) return;
      if (!isEmployer()) { showToast('Only Employer HR accounts can set a company logo'); return; }
      try { applyCompanyLogo(await fileToLogo(f)); showToast('Company logo updated. It now shows on your job posts.'); }
      catch (e) { showToast(e.message); }
    }
    function removeCompanyLogo() { applyCompanyLogo(''); showToast('Company logo removed'); }


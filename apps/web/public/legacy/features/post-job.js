    // =====================================================================
    // POST A JOB MODAL & EMPLOYER PRE-FILL
    // =====================================================================
    const postImages = { cover: '', logo: '' };
    function setPostImage(kind, src) {
      postImages[kind] = src;
      const el = document.getElementById(`new-job-${kind}-preview`);
      const shown = src || (kind === 'logo' && currentUser && currentUser.logo) || '';
      el.innerHTML = shown
        ? `<img src="${shown}" alt="${kind} preview" class="w-full h-full ${kind === 'cover' ? 'object-cover' : 'object-contain p-1'}" />`
        : kind === 'cover' ? '<span><i class="fa-regular fa-image mr-1.5"></i>Upload cover picture</span>' : '<i class="fa-regular fa-building"></i>';
    }
    function fileToCover(file) {
      return new Promise((resolve, reject) => {
        if (file.size > 8 * 1024 * 1024) return reject(new Error('That picture is over 8 MB'));
        const url = URL.createObjectURL(file), img = new Image();
        img.onload = () => {   // crop to a wide banner and compress so it fits browser storage
          const c = document.createElement('canvas'); c.width = 960; c.height = 320;
          const k = Math.max(960 / img.width, 320 / img.height), w = img.width * k, h = img.height * k;
          const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 960, 320);
          g.drawImage(img, (960 - w) / 2, (320 - h) / 2, w, h);
          URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.78));
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that picture')); };
        img.src = url;
      });
    }
    async function onPostImage(input, kind) {
      const f = input.files && input.files[0]; input.value = '';
      if (!f) return;
      try { setPostImage(kind, await (kind === 'cover' ? fileToCover(f) : fileToLogo(f))); } catch (e) { showToast(e.message); }
    }

    function openPostJobModal() {
      if (!currentUser) { openAuthModal('register', 'employer'); showToast('Create an Employer account first to post a job'); return; }
      if (currentUser && currentUser.role === 'seeker') { showToast('Job Seeker accounts cannot post vacancies. Log in with an Employer account to post a job.'); return; }
      const companyInput = document.getElementById('new-job-company');
      const hrContactInput = document.getElementById('new-job-hr-contact');

      if (currentUser && currentUser.role === 'employer') {
        companyInput.value = currentUser.company || 'Clickworker Co., Ltd.';
        hrContactInput.value = `${currentUser.contactName || 'HR Team'} (${currentUser.phone || currentUser.email})`;
      } else {
        companyInput.value = 'Clickworker Co., Ltd.';
        hrContactInput.value = '';
      }

      setPostImage('cover', postImages.cover);
      setPostImage('logo', postImages.logo);
      const modal = document.getElementById('post-job-modal');
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function closePostJobModal() {
      const modal = document.getElementById('post-job-modal');
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }

    function submitNewJob(e) {
      e.preventDefault();
      if (!currentUser) { closePostJobModal(); openAuthModal('register', 'employer'); showToast('Create an Employer account first to post a job'); return; }
      if (currentUser && currentUser.role === 'seeker') { closePostJobModal(); showToast('Job Seeker accounts cannot post vacancies.'); return; }
      const title = document.getElementById('new-job-title').value.trim();
      const company = document.getElementById('new-job-company').value.trim() || 'Clickworker Co., Ltd.';
      const hrContact = document.getElementById('new-job-hr-contact').value.trim();
      const category = document.getElementById('new-job-category').value;
      const type = document.getElementById('new-job-type').value;
      const salary = document.getElementById('new-job-salary').value.trim();
      const location = document.getElementById('new-job-location').value.trim();
      const desc = document.getElementById('new-job-desc').value.trim();

      const newJob = {
        id: Date.now(),
        title,
        khmerTitle: "ឱកាសការងារថ្មី • Clickworker Co., Ltd.",
        company,
        category,
        type,
        salary,
        location,
        employerId: currentUser && currentUser.role === 'employer' ? currentUser.id : undefined,
        published: true,
        postedAt: Date.now(),
        expiresAt: Date.now() + JOB_LIFE_DAYS * DAY_MS,
        posts: "New Vacancy",
        schedule: hrContact ? `HR Contact: ${hrContact}` : "Flexible / Standard Business Hours",
        description: desc,
        benefits: ["Cloud ATS Verified", "Competitive Salary", "Career Growth"]
      };

      Object.assign(newJob, { cover: postImages.cover, postLogo: postImages.logo });
      jobsData.unshift(newJob);
      try { localStorage.setItem(STORAGE_KEYS.JOBS, JSON.stringify(jobsData.filter(j => !j.gen))); }
      catch (err) {
        jobsData.shift();
        showToast('Not published: browser storage is full. Remove the pictures or use smaller ones.'); return;
      }
      filterJobs();
      recoJobId = newJob.id;
      if (typeof renderTalentBoard === 'function') renderTalentBoard();
      closePostJobModal();
      e.target.reset();
      setPostImage('cover', ''); setPostImage('logo', '');
      showToast(`Published "${title}" for ${company} to the live ClickWorker job board!`);
    }


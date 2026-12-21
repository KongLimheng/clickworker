    // ---------------------------------------------------------------------
    // ACCOUNT SETTINGS: users edit their own photo, phone, email and bank account
    // ---------------------------------------------------------------------
    let profileFormOpen = false;
    let profilePhotoDraft = '';

    function fileToAvatar(file) {
      return new Promise((resolve, reject) => {
        if (!file || !/^image\/(png|jpe?g|webp)$/.test(file.type)) return reject(new Error('Choose a PNG, JPG or WebP photo'));
        if (file.size > 6 * 1024 * 1024) return reject(new Error('That photo is over 6 MB'));
        const url = URL.createObjectURL(file), img = new Image();
        img.onload = () => {
          const S = 256, side = Math.min(img.width, img.height), c = document.createElement('canvas');
          c.width = c.height = S;   // centered square crop
          c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, S, S);
          URL.revokeObjectURL(url);
          resolve(c.toDataURL('image/jpeg', 0.86));
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that photo')); };
        img.src = url;
      });
    }
    function renderProfilePhotoPreview() {
      const box = document.getElementById('prof-photo-preview'); if (!box) return;
      box.innerHTML = profilePhotoDraft
        ? `<img src="${profilePhotoDraft}" alt="Profile photo" class="w-full h-full object-cover" />`
        : `<span class="font-display font-extrabold text-lg text-white">${esc(getUserInitials(currentUser))}</span>`;
      box.className = 'w-16 h-16 shrink-0 rounded-2xl overflow-hidden flex items-center justify-center ' + (profilePhotoDraft ? 'bg-slate-100' : 'bg-cwBlue');
      const rm = document.getElementById('prof-photo-remove'); if (rm) rm.classList.toggle('hidden', !profilePhotoDraft);
    }
    async function onProfilePhoto(input) {
      const file = input.files && input.files[0]; input.value = '';
      if (!file) return;
      try { profilePhotoDraft = await fileToAvatar(file); renderProfilePhotoPreview(); }
      catch (err) { showToast(err.message); }
    }
    function removeProfilePhoto() { profilePhotoDraft = ''; renderProfilePhotoPreview(); }

    let profileLogoDraft = '';
    function renderProfileLogo() {
      const el = document.getElementById('prof-logo-preview');
      if (el) el.innerHTML = profileLogoDraft ? `<img src="${profileLogoDraft}" alt="Company logo" class="w-full h-full object-contain p-1" />` : '<i class="fa-regular fa-building"></i>';
    }
    async function onProfileLogo(input) {
      const f = input.files && input.files[0]; input.value = '';
      if (!f) return;
      try { profileLogoDraft = await fileToLogo(f); renderProfileLogo(); } catch (e) { showToast(e.message); }
    }
    function openEmployerProfile() {
      if (!isEmployer()) return;
      profileFormOpen = false;
      openApplicationsDrawer();
      toggleProfileForm();
    }
    function toggleProfileForm() {
      profileFormOpen = !profileFormOpen;
      profilePhotoDraft = profileFormOpen && isSeeker() ? (currentUser.photo || '') : '';
      if (profileFormOpen) bankFormOpen = false;
      updateApplicationsUI();
      if (profileFormOpen && isSeeker()) renderProfilePhotoPreview();
      if (profileFormOpen && isEmployer()) { profileLogoDraft = currentUser.logo || ''; renderProfileLogo(); }
    }
    function editBankFromProfile() {
      profileFormOpen = false;
      bankFormOpen = true;
      bankQrDraft = currentUser.bank ? (currentUser.bank.khqr || '') : '';
      updateApplicationsUI();
      renderBankQrPreview();
      const el = document.getElementById('bank-name'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    function profileFormHtml() {
      if (!currentUser) return '';
      const u = currentUser, seeker = isSeeker();
      const inp = 'w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-cwBlue';
      const lab = 'block text-[11px] font-bold text-slate-600 mb-1';
      const prefs = ['Full-time', 'Part-time', 'Freelance / Remote'];
      const bank = u.bank;
      const photoBlock = seeker ? `
        <div class="flex items-center gap-3">
          <div id="prof-photo-preview"></div>
          <div class="text-[11px] text-slate-500">
            <div class="font-bold text-xs text-slate-700">Profile photo</div>
            <div class="flex gap-2 mt-1.5 font-bold">
              <button type="button" onclick="document.getElementById('prof-photo-input').click()" class="px-2.5 py-1 rounded-lg bg-cwBlueLight text-cwBlue"><i class="fa-solid fa-camera"></i> Change</button>
              <button type="button" id="prof-photo-remove" onclick="removeProfilePhoto()" class="hidden px-2.5 py-1 rounded-lg text-cwRed hover:bg-cwRedLight">Remove</button>
            </div>
            <input id="prof-photo-input" type="file" accept="image/png,image/jpeg,image/webp" class="hidden" onchange="onProfilePhoto(this)" />
          </div>
        </div>` : `
        <div class="flex items-center gap-3">
          <div id="prof-logo-preview" class="w-16 h-16 rounded-xl bg-white border border-slate-200 text-slate-300 text-2xl flex items-center justify-center overflow-hidden shrink-0"></div>
          <div class="text-[11px]">
            <div class="font-bold text-xs text-slate-700">Company logo</div>
            <div class="flex gap-2 mt-1.5 font-bold">
              <button type="button" onclick="document.getElementById('prof-logo-input').click()" class="px-2.5 py-1 rounded-lg bg-cwRedLight text-cwRed">Change</button>
              <button type="button" onclick="profileLogoDraft = ''; renderProfileLogo()" class="px-2.5 py-1 rounded-lg text-slate-500">Remove</button>
            </div>
            <input id="prof-logo-input" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" class="hidden" onchange="onProfileLogo(this)" />
          </div>
        </div>`;
      const fields = seeker ? `
        <div><label class="${lab}">Full name *</label><input id="prof-name" value="${esc(u.name || '')}" class="${inp}" /></div>
        <div class="grid grid-cols-2 gap-2">
          <div><label class="${lab}">Phone number</label><input id="prof-phone" value="${esc(u.phone || '')}" class="${inp}" /></div>
          <div><label class="${lab}">Email</label><input id="prof-email" type="email" value="${esc(u.email || '')}" class="${inp}" /></div>
        </div>
        <div><label class="${lab}">Skills *</label><input id="prof-skill" value="${esc(u.skill || '')}" class="${inp}" /></div>
        <div><label class="${lab}">Work preference</label>
          <select id="prof-pref" class="${inp} bg-white">${prefs.map(p => `<option ${u.preference === p ? 'selected' : ''}>${p}</option>`).join('')}</select>
        </div>` : `
        <div><label class="${lab}">Company name *</label><input id="prof-company" value="${esc(u.company || '')}" class="${inp}" /></div>
        <div><label class="${lab}">Contact job title</label><input id="prof-title" value="${esc(u.contactTitle || '')}" class="${inp}" /></div>
        <div><label class="${lab}">Industry / sector *</label><input id="prof-sector" value="${esc(u.sector || '')}" class="${inp}" /></div>
        <div><label class="${lab}">Website</label><input id="prof-website" value="${esc(u.website || '')}" placeholder="www.company.com.kh" class="${inp}" /></div>
        <div><label class="${lab}">Office address</label><input id="prof-address" value="${esc(u.address || '')}" class="${inp}" /></div>
        <div><label class="${lab}">About the company</label><textarea id="prof-about" rows="4" maxlength="600" class="${inp}">${esc(u.about || '')}</textarea></div>
        <div><label class="${lab}">Company size</label>
          <select id="prof-size" class="${inp} bg-white">${['1–20 Employees', '21–100 Employees', '101–500 Employees', '500+ Enterprise'].map(o => `<option ${u.companySize === o ? 'selected' : ''}>${o}</option>`).join('')}</select>
        </div>
        <div><label class="${lab}">Contact name *</label><input id="prof-name" value="${esc(u.contactName || '')}" class="${inp}" /></div>
        <div class="grid grid-cols-2 gap-2">
          <div><label class="${lab}">Phone number</label><input id="prof-phone" value="${esc(u.phone || '')}" class="${inp}" /></div>
          <div><label class="${lab}">Email</label><input id="prof-email" type="email" value="${esc(u.email || '')}" class="${inp}" /></div>
        </div>`;
      const pwBlock = `
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <div class="text-xs font-bold text-slate-700"><i class="fa-solid fa-key mr-1.5 text-cwBlue"></i>Change password <span class="font-medium text-slate-400">(leave empty to keep your current password)</span></div>
          <div><label class="${lab}">Current password</label><input id="prof-pw-current" type="password" autocomplete="current-password" class="${inp}" /></div>
          <div class="grid grid-cols-2 gap-2">
            <div><label class="${lab}">New password (min. 4 characters)</label><input id="prof-pw-new" type="password" autocomplete="new-password" class="${inp}" /></div>
            <div><label class="${lab}">Confirm new password</label><input id="prof-pw-confirm" type="password" autocomplete="new-password" class="${inp}" /></div>
          </div>
          <label class="flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer"><input type="checkbox" onchange="['prof-pw-current','prof-pw-new','prof-pw-confirm'].forEach(i => document.getElementById(i).type = this.checked ? 'text' : 'password')" /> Show passwords</label>
        </div>`;
      const bankRow = seeker ? `
        <div class="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
          <div class="min-w-0 text-xs">
            <div class="font-bold text-slate-700"><i class="fa-solid fa-building-columns mr-1.5 text-cwBlue"></i>Bank account</div>
            <div class="text-[11px] text-slate-500 truncate">${bank ? `${esc(bank.bankName)} • ${esc(maskAccount(bank.accountNumber))}${bank.khqr ? ' • KHQR added' : ''}` : 'Not added yet'}</div>
          </div>
          <button type="button" onclick="editBankFromProfile()" class="px-2.5 py-1.5 rounded-lg bg-cwBlue text-white text-[11px] font-bold shrink-0">${bank ? 'Edit' : 'Add'} bank account</button>
        </div>` : '';
      return `
        <form onsubmit="saveProfile(event)" class="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500"><i class="fa-solid fa-user-pen mr-1 text-cwBlue"></i> ${seeker ? 'Edit my profile' : 'Edit company profile'}</span>
          </div>
          ${photoBlock}
          ${fields}
          ${pwBlock}
          ${bankRow}
          <div class="flex gap-2 text-xs font-bold">
            <button type="submit" class="flex-1 py-2.5 rounded-xl bg-cwBlue hover:bg-blue-700 text-white">Save changes</button>
            <button type="button" onclick="toggleProfileForm()" class="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-600">Cancel</button>
          </div>
        </form>`;
    }

    function saveProfile(e) {
      e.preventDefault();
      if (!currentUser) return;
      const v = id => document.getElementById(id).value.trim();
      const name = v('prof-name'), phone = v('prof-phone'), email = v('prof-email');
      if (!name || (!phone && !email)) { showToast('Enter your name and a phone number or an email'); return; }
      if (email && !isEmailStr(email)) { showToast('Enter a valid email address'); return; }
      if (phone && normPhone(phone).length < 7) { showToast('Enter a valid phone number'); return; }
      if (email && users.some(x => x.id !== currentUser.id && (x.email || '').toLowerCase() === email.toLowerCase())) {
        showToast('That email is already used by another account'); return;
      }
      if (phone && users.some(x => x.id !== currentUser.id && x.phone && normPhone(x.phone) === normPhone(phone))) {
        showToast('That phone number is already used by another account'); return;
      }
      const changes = { phone, email };
      // Optional password change: needs the current password, a new one of 4+ characters, and a matching confirmation
      const pwCur = document.getElementById('prof-pw-current').value, pwNew = document.getElementById('prof-pw-new').value, pwCon = document.getElementById('prof-pw-confirm').value;
      const changingPw = !!(pwCur || pwNew || pwCon);
      if (changingPw) {
        const stored = (users.find(x => x.id === currentUser.id) || currentUser).password;
        if (stored && pwCur !== stored) { showToast('Your current password is not correct'); return; }
        if (pwNew.length < 4) { showToast('New password must be at least 4 characters'); return; }
        if (pwNew !== pwCon) { showToast('New password and confirmation do not match'); return; }
        if (pwNew === pwCur) { showToast('Choose a new password that is different from the current one'); return; }
        changes.password = pwNew;
      }
      if (isSeeker()) {
        const skill = v('prof-skill');
        if (!skill) { showToast('Add at least one skill'); return; }
        Object.assign(changes, { name, skill, preference: document.getElementById('prof-pref').value, photo: profilePhotoDraft });
      } else {
        const company = v('prof-company'), sector = v('prof-sector');
        if (!company || !sector) { showToast('Company name and sector are required'); return; }
        const key = c => String(c || '').trim().toLowerCase();
        const oldKey = key(currentUser.company);
        const others = users.filter(x => x.id !== currentUser.id && x.role === 'employer');
        if (key(company) !== oldKey && (others.some(x => key(x.company) === key(company)) || jobsData.some(j => j.employerId !== currentUser.id && key(j.company) === key(company)))) {
          showToast('That company name is already in use'); return;
        }
        Object.assign(changes, { contactName: name, company, sector, contactTitle: v('prof-title'), website: v('prof-website'), address: v('prof-address'), about: v('prof-about'), companySize: document.getElementById('prof-size').value, logo: profileLogoDraft });
        if (company !== currentUser.company) {   // carry the new name to this employer's jobs, pipeline and chats
          const shared = others.some(x => key(x.company) === oldKey);
          jobsData.forEach(j => { if (j.employerId === currentUser.id || (!shared && oldKey && key(j.company) === oldKey)) { j.company = company; j.employerId = currentUser.id; } });
          [...atsCandidates, ...selections, ...chat.threads].forEach(x => { if (x.employerId === currentUser.id) x.company = company; });
          saveToStorage(STORAGE_KEYS.ATS, atsCandidates);
          saveToStorage(STORAGE_KEYS.SELECTIONS, selections);
        }
      }
      Object.assign(currentUser, changes);
      const u = users.find(x => x.id === currentUser.id);
      if (u) Object.assign(u, changes);
      if (isSeeker()) {   // keep the Talent Board contact details in sync with the account
        resumes.filter(r => r.ownerId === currentUser.id).forEach(r => { r.ownerName = name; r.phone = phone; r.email = email; });
        saveResumes();
      }
      saveToStorage(STORAGE_KEYS.USERS, users);
      profileFormOpen = false;
      profilePhotoDraft = '';
      renderAuthUI();
      filterJobs();
      renderAtsPipeline();
      refreshTalentViews();
      updateApplicationsUI();
      showToast(changingPw ? 'Your profile and password have been updated' : 'Your profile has been updated');
    }

    function updateApplicationsUI() {
      document.getElementById('app-count-badge').textContent = myApplications.length;
      const list = document.getElementById('my-applications-list');

      let profileSummaryHtml = '';
      if (currentUser && currentUser.role === 'seeker') {
        profileSummaryHtml = `
          <div class="bg-cwBlueLight/70 border border-blue-200 p-4 rounded-2xl space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-extrabold uppercase tracking-wider text-cwBlue">
                <i class="fa-solid fa-circle-check mr-1"></i> Verified Candidate Profile
              </span>
              <span class="px-2 py-0.5 rounded bg-white text-cwBlue text-[10px] font-bold">${currentUser.preference || 'Full-time'}</span>
            </div>
            <div class="flex items-center gap-3">
              ${currentUser.photo ? `<img src="${currentUser.photo}" alt="" class="w-12 h-12 rounded-xl object-cover shrink-0" />` : `<div class="w-12 h-12 rounded-xl bg-cwBlue text-white font-display font-extrabold text-sm flex items-center justify-center shrink-0">${esc(getUserInitials(currentUser))}</div>`}
              <div class="font-display font-extrabold text-sm text-cwNavy">${esc(currentUser.name)}</div>
            </div>
            <div class="text-xs text-slate-600 space-y-0.5">
              <div><i class="fa-solid fa-phone w-4 text-slate-400"></i> ${currentUser.phone}</div>
              <div><i class="fa-solid fa-envelope w-4 text-slate-400"></i> ${currentUser.email}</div>
              <div><i class="fa-solid fa-wand-magic-sparkles w-4 text-cwRed"></i> ${currentUser.skill}</div>
            </div>
          </div>
        `;
      } else if (currentUser && currentUser.role === 'employer') {
        profileSummaryHtml = `
          <div class="bg-cwRedLight/50 border border-red-200 p-4 rounded-2xl space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-extrabold uppercase tracking-wider text-cwRed">
                <i class="fa-solid fa-building-shield mr-1"></i> Verified Employer HR
              </span>
              <span class="px-2 py-0.5 rounded bg-white text-cwRed text-[10px] font-bold">${currentUser.companySize || 'HR'}</span>
            </div>
            <div class="flex items-center gap-3">
              <div class="w-16 h-16 rounded-xl bg-white border border-red-100 flex items-center justify-center overflow-hidden shrink-0 text-slate-300 text-2xl">${currentUser.logo ? `<img src="${currentUser.logo}" alt="${esc(currentUser.company)} logo" class="w-full h-full object-contain p-1" />` : '<i class="fa-regular fa-building"></i>'}</div>
              <div class="min-w-0">
                <div class="font-display font-extrabold text-sm text-cwNavy">${currentUser.company}</div>
                <div class="text-xs text-slate-600">${currentUser.contactName} • ${currentUser.sector || 'Partner'}</div>
              </div>
            </div>
            ${currentUser.website || currentUser.address || currentUser.about ? `<div class="text-xs text-slate-600 space-y-1 break-words">
              ${currentUser.website ? `<div><i class="fa-solid fa-globe w-4 text-slate-400"></i> ${esc(currentUser.website)}</div>` : ''}
              ${currentUser.address ? `<div><i class="fa-solid fa-location-dot w-4 text-slate-400"></i> ${esc(currentUser.address)}</div>` : ''}
              ${currentUser.about ? `<p class="whitespace-pre-line">${esc(currentUser.about)}</p>` : ''}
            </div>` : ''}
            <button onclick="toggleProfileForm()" class="w-full py-2 rounded-xl bg-cwRed hover:bg-cwRedDark text-white text-xs font-bold"><i class="fa-solid fa-pen"></i> Edit company profile</button>
            <div class="flex flex-wrap gap-2 text-[11px] font-bold">
              <button onclick="document.getElementById('company-logo-input').click()" class="px-2.5 py-1.5 rounded-lg bg-white text-cwRed border border-red-200"><i class="fa-solid fa-image"></i> ${currentUser.logo ? 'Change logo' : 'Upload company logo'}</button>
              ${currentUser.logo ? '<button onclick="removeCompanyLogo()" class="px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-cwRed">Remove</button>' : ''}
            </div>
            <button onclick="closeApplicationsDrawer(); handleWorkspaceShortcut();" class="mt-1 w-full py-2 rounded-xl bg-cwNavy text-white text-xs font-bold">
              Go to Employer ATS Pipeline
            </button>
          </div>
        `;
      } else {
        profileSummaryHtml = `
          <div class="bg-white border border-slate-200 p-4 rounded-2xl flex items-center justify-between gap-3">
            <div>
              <div class="text-xs font-extrabold text-cwNavy">Sign in to auto-fill applications</div>
              <div class="text-[11px] text-slate-500">Save your profile &amp; track your career</div>
            </div>
            <button onclick="closeApplicationsDrawer(); openAuthModal('login');" class="px-3 py-2 rounded-xl bg-cwBlue text-white text-xs font-bold shrink-0">
              Log In
            </button>
          </div>
        `;
      }

      const hr = isEmployer();
      document.getElementById('portal-tag').textContent = hr ? '#ClickWorker Employer HR Portal' : '#ClickWorker Candidate Portal';
      document.getElementById('portal-title').textContent = hr ? 'Employer HR Portal & ATS Status' : 'My Portal & ATS Status';

      const savedJobsList = jobsData.filter(j => savedJobIds.includes(j.id));
      const savedSectionHtml = savedJobsList.length > 0
        ? `
          <div class="space-y-2">
            <div class="text-xs font-extrabold uppercase tracking-wider text-slate-500">Saved / Bookmarked Jobs (${savedJobsList.length})</div>
            ${savedJobsList.map(sj => `
              <div class="bg-white p-3 rounded-xl border border-amber-200 flex items-center justify-between gap-2">
                ${sj.coverUrl ? `<img src="${esc(sj.coverUrl)}" alt="" class="w-16 h-12 rounded-lg object-cover border border-slate-200 shrink-0" />` : ''}
                <div class="min-w-0 flex-1">
                  <div class="text-xs font-bold text-cwNavy truncate">${sj.title}</div>
                  <div class="text-[11px] text-slate-500">${sj.salary} • ${sj.location}</div>
                </div>
                <button onclick="closeApplicationsDrawer(); openJobModal('${esc(sj.id)}');" class="px-2.5 py-1.5 rounded-lg bg-cwBlueLight text-cwBlue text-[11px] font-bold shrink-0">
                  Apply
                </button>
              </div>
            `).join('')}
          </div>
        `
        : '';

      const appsSectionHtml = `
        <div class="space-y-2.5">
          <div class="text-xs font-extrabold uppercase tracking-wider text-slate-500">Submitted Applications (${myApplications.length})</div>
          ${myApplications.map(app => `
            <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <span class="text-[11px] font-bold text-slate-400">${app.id} • ${app.appliedDate}</span>
                  <h4 class="font-display font-bold text-sm text-cwNavy mt-0.5">${app.jobTitle}</h4>
                  <p class="text-xs text-slate-500">${app.company}</p>
                </div>
                <span class="px-2.5 py-1 rounded-lg bg-cwBlueLight text-cwBlue text-xs font-extrabold">
                  ${app.matchScore}% AI Fit
                </span>
              </div>

              <div class="pt-3 border-t border-slate-100 space-y-2">
                <div class="flex items-center justify-between text-xs">
                  <span class="text-slate-500"><i class="fa-solid fa-satellite-dish text-cwBlue"></i> Live recruitment pipeline</span>
                  <span class="font-bold ${app.stage === 'Hired' ? 'text-emerald-700' : 'text-cwBlue'}">${app.stage}</span>
                </div>
                ${pipelineStepper(app.stage)}
              </div>
            </div>
          `).join('')}
        </div>
      `;

      const editBar = currentUser && !profileFormOpen ? `<button onclick="toggleProfileForm()" class="w-full py-2.5 rounded-xl bg-white border border-slate-300 hover:border-cwBlue text-cwNavy text-xs font-bold transition"><i class="fa-solid fa-user-pen mr-1.5 text-cwBlue"></i>Edit my profile &amp; settings</button>` : '';
      const mine = hr ? atsCandidates.filter(c => c.employerId === currentUser.id || (currentUser.company && c.company === currentUser.company)) : [];
      const atsStatusHtml = hr ? `
        <div class="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
          <div class="text-xs font-extrabold uppercase tracking-wider text-slate-500"><i class="fa-solid fa-diagram-project mr-1 text-cwBlue"></i> ATS status (${mine.length} candidate${mine.length === 1 ? '' : 's'})</div>
          <div class="grid grid-cols-4 gap-2 text-center">${atsStages.map(st => `<div class="rounded-xl bg-slate-50 border border-slate-200 py-2"><div class="font-display font-extrabold text-lg text-cwNavy">${mine.filter(c => c.stage === st).length}</div><div class="text-[10px] text-slate-500">${STAGE_SHORT[st]}</div></div>`).join('')}</div>
          <button onclick="closeApplicationsDrawer(); DASH.open();" class="w-full py-2.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-xs font-bold"><i class="fa-solid fa-chart-pie mr-1.5"></i>Open Employer HR Dashboard</button>
        </div>` : '';
      list.innerHTML = (profileFormOpen ? profileFormHtml() : profileSummaryHtml + editBar) + atsStatusHtml + seekerDashboardHtml() + myResumesHtml() + savedSectionHtml + (hr ? '' : appsSectionHtml);
    }


    // =====================================================================
    // CANDIDATE PORTAL DRAWER (VERIFIED PROFILE + SAVED + APPLICATIONS)
    // =====================================================================
    function openApplicationsDrawer() {
      // The portal reads currentUser; signed-out visitors must sign in first.
      if (!currentUser) {
        closeApplicationsDrawer();
        openAuthModal('login');
        return;
      }
      updateApplicationsUI();
      const drawer = document.getElementById('applications-drawer');
      drawer.classList.remove('hidden');
      drawer.classList.add('flex');
    }

    function closeApplicationsDrawer() {
      const drawer = document.getElementById('applications-drawer');
      drawer.classList.add('hidden');
      drawer.classList.remove('flex');
    }

    // ---------------------------------------------------------------------
    // JOB SEEKER DASHBOARD: stats, rewards ($0.10 per public resume), bank account
    // ---------------------------------------------------------------------
    const RESUME_REWARD = 0.10;
    const OWNER_SHARE = 0.70;   // resume owner receives 70% of every Resume Access price an employer pays
    const PAYOUT_MIN = 25;   // rewards are released monthly once the balance reaches this amount (USD)
    let bankFormOpen = false;
    let bankQrDraft = '';
    // Official bank logos (embedded, so the page stays a single file). Add a bank by adding an entry here.
    const BANKS = [
      { name: 'ABA Bank',    logo: 'assets/banks/aba.png' },
      { name: 'ACLEDA Bank', logo: 'assets/banks/acleda.png' },
      { name: 'Wing Bank',   logo: 'assets/banks/wing.png' }
    ];
    const BANK_OPTIONS = BANKS.map(b => b.name);
    const bankLogo = name => (BANKS.find(b => b.name === name) || {}).logo || '';
    function selectBank(name) {
      document.getElementById('bank-name').value = name;
      document.querySelectorAll('[data-bank-card]').forEach(el => {
        const on = el.getAttribute('data-bank-card') === name;
        el.classList.toggle('border-cwBlue', on);
        el.classList.toggle('bg-cwBlueLight', on);
        el.classList.toggle('ring-2', on);
        el.classList.toggle('ring-cwBlue', on);
        el.classList.toggle('border-slate-200', !on);
        el.setAttribute('aria-checked', on);
      });
    }

    // Reads a KHQR image and shrinks it (max 900px) so it stays scannable but small enough to store.
    function readKhqrImage(file) {
      return new Promise((resolve, reject) => {
        if (!file || !/^image\/(png|jpe?g|webp)$/.test(file.type)) { reject(new Error('Upload your KHQR as a PNG, JPG or WEBP image')); return; }
        const fr = new FileReader();
        fr.onerror = () => reject(new Error('Could not read that image'));
        fr.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('Could not read that image'));
          img.onload = () => {
            const k = Math.min(1, 900 / Math.max(img.width, img.height));
            const c = document.createElement('canvas');
            c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
            const ctx = c.getContext('2d');
            ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
            ctx.drawImage(img, 0, 0, c.width, c.height);
            resolve(c.toDataURL('image/png'));
          };
          img.src = fr.result;
        };
        fr.readAsDataURL(file);
      });
    }
    function renderBankQrPreview() {
      const box = document.getElementById('bank-qr-preview'); if (!box) return;
      box.innerHTML = bankQrDraft
        ? `<img src="${bankQrDraft}" alt="KHQR code" class="w-full h-full object-contain" />`
        : '<i class="fa-solid fa-qrcode text-slate-300 text-2xl"></i>';
      const rm = document.getElementById('bank-qr-remove'); if (rm) rm.classList.toggle('hidden', !bankQrDraft);
    }
    async function onBankQr(input) {
      const file = input.files && input.files[0]; input.value = '';
      if (!file) return;
      try { bankQrDraft = await readKhqrImage(file); renderBankQrPreview(); }
      catch (err) { showToast(err.message); }
    }
    function removeBankQr() { bankQrDraft = ''; renderBankQrPreview(); }

    let payoutRequests = loadFromStorage(STORAGE_KEYS.PAYOUTS, []);
    const cents = n => Math.round(n * 100) / 100;

    function seekerRewardStats() {
      const mine = resumes.filter(r => r.ownerId === currentUser.id);
      const paid = mine.filter(r => r.rewarded || r.published).length;
      // 70% of each resume sale goes to the resume's owner (stored per purchase; older purchases are computed from the price)
      const sales = loadFromStorage(STORAGE_KEYS.PURCHASES, []).filter(pu => {
        const owner = pu.ownerId || ((resumes.find(r => r.id === pu.resumeId) || {}).ownerId);
        return owner === currentUser.id && pu.status !== 'Refunded' && !pu.free && pu.amount > 0;
      });
      const salesEarned = cents(sales.reduce((sum, pu) => sum + (typeof pu.ownerShare === 'number' ? pu.ownerShare : cents(pu.amount * OWNER_SHARE)), 0));
      const earned = cents(paid * RESUME_REWARD + salesEarned);
      const reqs = payoutRequests.filter(p => p.userId === currentUser.id).sort((a, b) => b.createdAt - a.createdAt);
      const committed = cents(reqs.filter(p => p.status !== 'Rejected').reduce((s, p) => s + p.amount, 0));
      const available = Math.max(0, cents(earned - committed));
      return { mine, published: mine.filter(r => r.published).length, paid, earned, salesEarned, salesCount: sales.length, reqs, committed, available, pending: reqs.find(p => p.status === 'Pending') };
    }

    // Job Seeker asks Admin to release the reward payment once every condition is met.
    function requestPayout() {
      if (!isSeeker()) return;
      const st = seekerRewardStats(), bank = currentUser.bank;
      if (st.pending) { showToast('You already have a payment request waiting for Admin'); return; }
      if (!bank) { showToast('Add a bank account before requesting payment'); return; }
      if (st.available < PAYOUT_MIN) { showToast(`You need at least $${PAYOUT_MIN.toFixed(2)} available to request payment`); return; }
      payoutRequests.unshift({
        id: `PR-${Date.now()}`, userId: currentUser.id, userName: currentUser.name, amount: st.available, resumes: st.paid,
        bankName: bank.bankName, accountName: bank.accountName, accountNumber: bank.accountNumber, hasKhqr: !!bank.khqr,
        status: 'Pending', createdAt: Date.now()
      });
      saveToStorage(STORAGE_KEYS.PAYOUTS, payoutRequests);
      updateApplicationsUI();
      showToast(`Payment request for $${st.available.toFixed(2)} sent to Admin`);
    }

    function maskAccount(n) {
      const d = String(n || '').replace(/\s+/g, '');
      return d.length > 4 ? '•••• ' + d.slice(-4) : d;
    }
    function toggleBankForm() {
      bankFormOpen = !bankFormOpen;
      bankQrDraft = bankFormOpen && currentUser.bank ? (currentUser.bank.khqr || '') : '';
      updateApplicationsUI();
      if (bankFormOpen) renderBankQrPreview();
    }
    function saveBankAccount(e) {
      e.preventDefault();
      const v = id => document.getElementById(id).value.trim();
      const bank = { bankName: v('bank-name'), accountName: v('bank-holder'), accountNumber: v('bank-number'), khqr: bankQrDraft };
      if (!BANK_OPTIONS.includes(bank.bankName) || !bank.accountName || !/^[0-9 -]{5,30}$/.test(bank.accountNumber)) {
        showToast('Select a bank, then enter the account holder and a valid account number'); return;
      }
      currentUser.bank = bank;
      const u = users.find(x => x.id === currentUser.id);
      if (u) u.bank = bank;
      saveToStorage(STORAGE_KEYS.USERS, users);
      bankFormOpen = false;
      bankQrDraft = '';
      updateApplicationsUI();
      showToast(bank.khqr ? 'Bank account and KHQR saved as your payment method' : 'Bank account saved as your payment method');
    }
    function removeBankAccount() {
      delete currentUser.bank;
      const u = users.find(x => x.id === currentUser.id);
      if (u) delete u.bank;
      saveToStorage(STORAGE_KEYS.USERS, users);
      updateApplicationsUI();
    }

    function seekerDashboardHtml() {
      if (!isSeeker()) return '';
      const st = seekerRewardStats();
      const bank = currentUser.bank;
      const tile = (icon, color, value, label) => `
        <div class="bg-white rounded-2xl border border-slate-200 p-3 text-center">
          <i class="fa-solid ${icon} ${color} text-sm"></i>
          <div class="font-display font-extrabold text-xl text-cwNavy leading-tight mt-1">${value}</div>
          <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">${label}</div>
        </div>`;
      const stats = `
        <div class="grid grid-cols-4 gap-2">
          ${tile('fa-file-lines', 'text-cwBlue', st.mine.length, 'Resumes')}
          ${tile('fa-earth-asia', 'text-emerald-600', st.published, 'Public')}
          ${tile('fa-paper-plane', 'text-cwRed', myApplications.length, 'Applied')}
          ${tile('fa-bookmark', 'text-amber-500', savedJobIds.length, 'Saved')}
        </div>`;
      const bankBlock = bank ? `
        <div class="flex items-center justify-between gap-2 bg-white/10 rounded-xl px-3 py-2.5">
          <div class="min-w-0 text-xs">
            <div class="font-bold truncate">${bankLogo(bank.bankName) ? `<img src="${bankLogo(bank.bankName)}" alt="" class="inline-block h-5 w-auto rounded mr-1.5 align-text-bottom" />` : `<i class="fa-solid fa-building-columns mr-1.5 text-emerald-300"></i>`}${esc(bank.bankName)} • ${esc(maskAccount(bank.accountNumber))}</div>
            <div class="text-[11px] text-slate-300 truncate">${esc(bank.accountName)}${bank.khqr ? ' • KHQR added' : ''}</div>
          </div>
          ${bank.khqr ? `<a href="${bank.khqr}" target="_blank" rel="noopener" title="View KHQR" class="w-11 h-11 shrink-0 rounded-lg bg-white p-0.5 overflow-hidden"><img src="${bank.khqr}" alt="KHQR" class="w-full h-full object-contain" /></a>` : ''}
          <div class="flex gap-1.5 shrink-0 text-[11px] font-bold">
            <button onclick="toggleBankForm()" class="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25">Edit</button>
            <button onclick="removeBankAccount()" class="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/25 text-red-200">Remove</button>
          </div>
        </div>` : `
        <div class="flex items-center justify-between gap-2 bg-amber-400/15 border border-amber-300/40 rounded-xl px-3 py-2.5">
          <div class="text-xs text-amber-100"><i class="fa-solid fa-triangle-exclamation mr-1.5"></i>Add a bank account to receive your rewards.</div>
          <button onclick="toggleBankForm()" class="px-2.5 py-1.5 rounded-lg bg-amber-400 text-cwNavy text-[11px] font-extrabold shrink-0">Add bank account</button>
        </div>`;
      const inp = 'w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-cwBlue';
      const form = bankFormOpen ? `
        <form onsubmit="saveBankAccount(event)" class="bg-white rounded-xl p-3 space-y-2">
          <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Select bank</div>
          <input type="hidden" id="bank-name" value="${bank && BANK_OPTIONS.includes(bank.bankName) ? esc(bank.bankName) : ''}" />
          <div class="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Bank">
            ${BANKS.map(b => {
              const on = bank && bank.bankName === b.name;
              return `<button type="button" role="radio" aria-checked="${on ? 'true' : 'false'}" data-bank-card="${b.name}" onclick="selectBank('${b.name}')" class="flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-center transition hover:border-cwBlue ${on ? 'border-cwBlue bg-cwBlueLight ring-2 ring-cwBlue' : 'border-slate-200'}">
                <span class="h-12 w-full flex items-center justify-center"><img src="${b.logo}" alt="${b.name} logo" class="max-h-12 max-w-full object-contain" /></span>
                <span class="text-[11px] font-bold text-cwNavy leading-tight">${b.name}</span>
              </button>`;
            }).join('')}
          </div>
          <input id="bank-holder" value="${esc(bank ? bank.accountName : currentUser.name || '')}" placeholder="Account holder name" class="${inp}" />
          <input id="bank-number" value="${esc(bank ? bank.accountNumber : '')}" inputmode="numeric" placeholder="Account number" class="${inp}" />
          <div class="flex items-center gap-3 p-2.5 rounded-lg border border-dashed border-slate-300">
            <div id="bank-qr-preview" class="w-16 h-16 shrink-0 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden"></div>
            <div class="min-w-0 text-[11px] text-slate-500">
              <div class="font-bold text-xs text-slate-700">KHQR code <span class="font-normal text-slate-400">(optional)</span></div>
              <div>Upload the KHQR image from your banking app.</div>
              <div class="flex gap-2 mt-1.5 font-bold">
                <button type="button" onclick="document.getElementById('bank-qr-input').click()" class="px-2.5 py-1 rounded-lg bg-cwBlueLight text-cwBlue"><i class="fa-solid fa-upload"></i> Upload</button>
                <button type="button" id="bank-qr-remove" onclick="removeBankQr()" class="hidden px-2.5 py-1 rounded-lg text-cwRed hover:bg-cwRedLight">Remove</button>
              </div>
              <input id="bank-qr-input" type="file" accept="image/png,image/jpeg,image/webp" class="hidden" onchange="onBankQr(this)" />
            </div>
          </div>
          <div class="flex gap-2 text-xs font-bold">
            <button type="submit" class="flex-1 py-2 rounded-lg bg-cwBlue text-white">Save payment method</button>
            <button type="button" onclick="toggleBankForm()" class="px-3 py-2 rounded-lg bg-slate-100 text-slate-600">Cancel</button>
          </div>
        </form>` : '';
      const eligible = st.available >= PAYOUT_MIN;
      const pct = Math.min(100, st.available / PAYOUT_MIN * 100);
      const conds = [
        [eligible, `Balance of at least $${PAYOUT_MIN.toFixed(2)}`],
        [!!bank, 'Bank account added'],
        [!st.pending, 'No request waiting for Admin']
      ];
      const canRequest = conds.every(c => c[0]);
      const payoutStatus = st.pending
        ? `Request for $${st.pending.amount.toFixed(2)} sent to Admin — waiting for release`
        : eligible
          ? (bank ? 'Eligible — you can request payment release now' : 'Eligible — add a bank account to request payment release')
          : `$${(PAYOUT_MIN - st.available).toFixed(2)} more to reach the $${PAYOUT_MIN.toFixed(2)} minimum payout`;
      const statusStyle = { Pending: 'bg-amber-400/20 text-amber-200', Approved: 'bg-emerald-400/20 text-emerald-200', Paid: 'bg-emerald-400/20 text-emerald-200', Rejected: 'bg-red-400/20 text-red-200' };
      const fmtDate = ts => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      const payoutBlock = `
        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-[11px] text-slate-300">
            <span><i class="fa-regular fa-calendar-check mr-1"></i>Released monthly • minimum $${PAYOUT_MIN.toFixed(2)}</span>
            <span class="font-bold">${Math.floor(pct)}%</span>
          </div>
          <div class="h-2 rounded-full bg-white/15 overflow-hidden"><div class="h-full rounded-full ${eligible ? 'bg-emerald-400' : 'bg-amber-400'}" style="width:${pct}%"></div></div>
          <div class="text-[11px] font-semibold ${eligible ? 'text-emerald-300' : 'text-slate-300'}">${payoutStatus}</div>
        </div>`;
      const requestBlock = `
        <div class="bg-white/5 rounded-xl p-3 space-y-2.5">
          <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-300"><i class="fa-solid fa-paper-plane mr-1"></i> Request payment from Admin</div>
          <ul class="space-y-1 text-[11px]">
            ${conds.map(([ok, label]) => `<li class="flex items-center gap-1.5 ${ok ? 'text-emerald-300' : 'text-slate-400'}"><i class="fa-solid ${ok ? 'fa-circle-check' : 'fa-circle'} text-[10px]"></i>${label}</li>`).join('')}
          </ul>
          <button type="button" onclick="requestPayout()" ${canRequest ? '' : 'disabled'} class="w-full py-2.5 rounded-xl text-xs font-extrabold transition ${canRequest ? 'bg-emerald-400 hover:bg-emerald-300 text-cwNavy' : 'bg-white/10 text-slate-400 cursor-not-allowed'}">
            ${canRequest ? `Request payment release • $${st.available.toFixed(2)}` : 'Request payment release'}
          </button>
          ${st.reqs.length ? `
            <div class="pt-2 border-t border-white/10 space-y-1.5">
              <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Payment requests</div>
              ${st.reqs.slice(0, 3).map(p => `
                <div class="flex items-center justify-between gap-2 text-[11px]">
                  <span class="text-slate-300 truncate">Requested ${fmtDate(p.createdAt)}</span>
                  <span class="flex items-center gap-2 shrink-0"><span class="font-bold">$${p.amount.toFixed(2)}</span><span class="px-2 py-0.5 rounded-md font-bold ${statusStyle[p.status] || statusStyle.Pending}">${p.status}</span></span>
                </div>`).join('')}
            </div>` : ''}
        </div>`;
      const rewards = `
        <div class="bg-gradient-to-br from-cwNavy to-slate-800 text-white rounded-2xl p-4 space-y-3">
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-300"><i class="fa-solid fa-wallet mr-1"></i> My rewards</div>
              <div class="font-display font-extrabold text-3xl mt-0.5">$${st.available.toFixed(2)}</div>
              <div class="text-[11px] text-slate-300">${st.paid} public resume${st.paid === 1 ? '' : 's'} × $${RESUME_REWARD.toFixed(2)}${st.salesCount ? ` + ${st.salesCount} resume sale${st.salesCount === 1 ? '' : 's'} (70%): $${st.salesEarned.toFixed(2)}` : ''}${st.committed ? ` • $${st.committed.toFixed(2)} already requested` : ''}</div>
            </div>
            <a href="#pricing" onclick="closeApplicationsDrawer()" class="text-[11px] font-bold text-slate-300 hover:text-white underline underline-offset-2 shrink-0">How it works</a>
          </div>
          ${payoutBlock}
          ${bankBlock}
          ${form}
          ${requestBlock}
        </div>`;

      return stats + rewards;
    }


    // =====================================================================
    // SHARED LEGACY UI HELPERS (language, share, talent view controls)
    // The job board itself now lives in React (jobs slice); these helpers are
    // still used by the not-yet-migrated Talent Board, Auth and Portal screens.
    // =====================================================================
    function toggleLanguage() {
      currentLang = currentLang === 'en' ? 'kh' : 'en';
      const on = 'px-2.5 sm:px-3 py-1.5 rounded-full bg-cwBlue text-white shadow-sm transition-all duration-200';
      const off = 'px-2.5 sm:px-3 py-1.5 rounded-full text-slate-500 transition-all duration-200';
      document.getElementById('lang-opt-en').className = currentLang === 'en' ? on : off;
      document.getElementById('lang-opt-kh').className = currentLang === 'kh' ? on : off;
      document.getElementById('lang-toggle-btn').setAttribute('aria-checked', currentLang === 'kh');

      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (translations[currentLang][key]) {
          el.textContent = translations[currentLang][key];
        }
      });

      document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        if (translations[currentLang][key]) {
          el.placeholder = translations[currentLang][key];
        }
      });

      renderAuthUI();
      if (typeof syncAuthLanguage === 'function') syncAuthLanguage();
      showToast(currentLang === 'kh' ? 'បានប្តូរទៅជាភាសាខ្មែរ' : 'Switched to English');
    }

    // ---- Clicking the Clickworker logo scrolls back to the top of the page ----
    function scrollToPageTop(e) {
      if (e) e.preventDefault();
      if (typeof DASH !== 'undefined' && DASH && typeof DASH.close === 'function') { try { DASH.close(); } catch (err) { /* nothing open */ } }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      try { history.replaceState(null, '', location.pathname + location.search); } catch (err) { /* keep the hash */ }
      return false;
    }

    // ---- Display limit and "See all" for the Talent Board (Jobs uses React state) ----
    const PAGE_LIMIT_OPTIONS = ['5', '6', '8', '10', '50', 'ALL'];
    const PAGE_LIMIT_DEFAULT = { jobs: '6', talent: '8' };
    const pageLimit = { ...PAGE_LIMIT_DEFAULT };
    function limitItems(kind, list) {
      const v = pageLimit[kind];
      return v === 'ALL' ? list : list.slice(0, parseInt(v, 10));
    }
    function syncLimitUI(kind, total, shown) {
      const sel = document.getElementById(`${kind}-limit`);
      if (sel && sel.value !== pageLimit[kind]) sel.value = pageLimit[kind];
      const box = document.getElementById(`${kind}-seeall`);
      if (!box) return;
      if (total > shown) {
        box.classList.remove('hidden');
        box.innerHTML = `<button type="button" onclick="setPageLimit('${kind}', 'ALL')" class="px-6 py-3 rounded-xl bg-cwNavy hover:bg-slate-800 text-white text-sm font-bold transition"><i class="fa-solid fa-list-ul mr-1"></i> See all ${total} ${kind === 'jobs' ? 'jobs' : 'resumes'}</button>`;
      } else if (pageLimit[kind] === 'ALL' && total > 5) {
        box.classList.remove('hidden');
        box.innerHTML = `<button type="button" onclick="setPageLimit('${kind}', '${PAGE_LIMIT_DEFAULT[kind]}')" class="px-6 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-cwNavy text-sm font-bold transition"><i class="fa-solid fa-angle-up mr-1"></i> Show less</button>`;
      } else {
        box.classList.add('hidden');
        box.innerHTML = '';
      }
    }
    function setPageLimit(kind, val) {
      if (!PAGE_LIMIT_OPTIONS.includes(String(val))) return;
      pageLimit[kind] = String(val);
      if (kind === 'talent') renderTalentBoard();
    }

    // ---- List or box view for the Talent Board, remembered in this browser ----
    const VIEW_DEFAULTS = { talent: 'box' };
    function setView(kind, mode, remember = true) {
      const grid = document.getElementById(`${kind}-grid`);
      if (!grid) return;
      grid.classList.toggle('view-list', mode === 'list');
      grid.classList.toggle('view-box', mode === 'box');
      document.querySelectorAll(`[data-view-for="${kind}"] button`).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === mode));
      if (remember) try { localStorage.setItem(`cw_view_${kind}`, mode); } catch (e) { /* keep for this visit only */ }
    }
    window.addEventListener('DOMContentLoaded', () => Object.keys(VIEW_DEFAULTS).forEach(kind => {
      let saved = null;
      try { saved = localStorage.getItem(`cw_view_${kind}`); } catch (e) { /* use the default */ }
      setView(kind, saved === 'list' || saved === 'box' ? saved : VIEW_DEFAULTS[kind], false);
    }));

    // ---- Share a job or talent profile on social media ----
    function openShare(kind, id) {
      const item = kind === 'job' ? jobsData.find(j => String(j.id) === String(id)) : resumes.find(r => String(r.id) === String(id));
      if (!item) return;
      const isTalent = kind !== 'job';
      if (isTalent && !item.published) { showToast('Publish this resume first, then you can share the applicant'); return; }
      const name = isTalent ? applicantName(item) : '';
      const url = `${location.href.split('#')[0]}#${kind}-${encodeURIComponent(id)}`;
      const text = isTalent ? `${name}, ${item.headline} — available on the Clickworker Talent Board` : `${item.title} at ${item.company} (${item.location})`;
      const u = encodeURIComponent(url), t = encodeURIComponent(text);
      const links = [
        ['Facebook', 'fa-brands fa-facebook', '#1877f2', `https://www.facebook.com/sharer/sharer.php?u=${u}`],
        ['Telegram', 'fa-brands fa-telegram', '#229ed9', `https://t.me/share/url?url=${u}&text=${t}`],
        ['LinkedIn', 'fa-brands fa-linkedin', '#0a66c2', `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
        ['WhatsApp', 'fa-brands fa-whatsapp', '#1faa53', `https://wa.me/?text=${t}%20${u}`],
        ['X', 'fa-brands fa-x-twitter', '#000', `https://twitter.com/intent/tweet?url=${u}&text=${t}`],
        ['Email', 'fa-solid fa-envelope', '#475569', `mailto:?subject=${encodeURIComponent(isTalent ? `${name} – ${item.headline}` : item.title)}&body=${t}%0A%0A${u}`]
      ];
      const canNative = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
      const tileCls = 'flex flex-col items-center gap-1.5 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700';
      const head = isTalent
        ? `<div class="flex items-center gap-3 min-w-0">
            <img src="${applicantPhotoSrc(item)}" alt="${esc(name)}" class="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0" />
            <div class="min-w-0"><h3 class="font-display font-extrabold text-base text-cwNavy truncate">Share ${esc(name)}</h3><p class="text-xs text-slate-500 truncate">${esc(item.headline)}</p></div>
          </div>`
        : `<div><h3 class="font-display font-extrabold text-base text-cwNavy">Share this job</h3><p class="text-xs text-slate-500">${esc(text)}</p></div>`;
      closeShare();
      const box = document.createElement('div');
      box.id = 'share-box';
      box.className = 'fixed inset-0 z-[95] bg-slate-900/50 flex items-end sm:items-center justify-center p-4';
      box.onclick = e => { if (e.target === box) closeShare(); };
      box.innerHTML = `<div role="dialog" aria-label="Share" class="bg-white rounded-2xl w-full max-w-sm p-5 space-y-4">
        <div class="flex items-start justify-between gap-3">${head}
          <button type="button" onclick="closeShare()" aria-label="Close" class="w-8 h-8 shrink-0 rounded-lg bg-slate-100"><i class="fa-solid fa-xmark"></i></button></div>
        <div class="grid grid-cols-4 gap-2">${links.map(l => `<a href="${l[3]}" target="_blank" rel="noopener noreferrer" class="${tileCls}"><i class="${l[1]} text-2xl" style="color:${l[2]}"></i>${l[0]}</a>`).join('\n')}
          <button type="button" id="share-copy" class="${tileCls}"><i class="fa-solid fa-link text-2xl"></i>Copy link</button>
          ${canNative ? `<button type="button" id="share-native" class="${tileCls}"><i class="fa-solid fa-arrow-up-from-bracket text-2xl text-cwBlue"></i>More</button>` : ''}</div>
        <input readonly value="${esc(url).replace(/"/g, '&quot;')}" onfocus="this.select()" class="w-full px-3 py-2 rounded-lg border border-slate-300 text-[11px] text-slate-500" />
        ${isTalent ? '<p class="text-[11px] text-slate-400"><i class="fa-solid fa-shield-halved mr-1"></i>Only the name, title and profile link are shared. Phone and email stay private until an employer unlocks the resume.</p>' : ''}
      </div>`;
      document.body.appendChild(box);
      box.querySelector('#share-copy').onclick = async () => {
        try { await navigator.clipboard.writeText(url); showToast('Link copied'); }
        catch (e) { box.querySelector('input').select(); showToast('Select the link and copy it'); }
      };
      const nb = box.querySelector('#share-native');
      if (nb) nb.onclick = async () => { try { await navigator.share({ title: isTalent ? name : item.title, text, url }); } catch (e) { /* cancelled */ } };
    }
    function closeShare() { const el = document.getElementById('share-box'); if (el) el.remove(); }
    function openSharedLink() {
      const m = location.hash.match(/^#(job|talent)-(.+)$/);
      if (!m) return;
      const id = decodeURIComponent(m[2]);
      if (m[1] === 'job') {
        if (typeof window.openJobModal === 'function') window.openJobModal(id);
        else showToast('This job is no longer available');
      } else {
        const card = document.getElementById(`talent-${id}`);
        if (card) { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); card.style.outline = '3px solid #0066cc'; }
        else showToast('This profile is no longer available');
      }
    }
    window.addEventListener('load', () => setTimeout(openSharedLink, 300));
    window.addEventListener('hashchange', openSharedLink);

    // ---- Number of published talent in each sector ----
    function countBySector(items) {
      return items.reduce((m, x) => m.set(x.category, (m.get(x.category) || 0) + 1), new Map());
    }
    let talentSectorsOpen = false;   // Talent Board "More sectors" state
    function updateSectorCounts() {
      const people = resumes.filter(r => r.published), tc = countBySector(people);
      const sel = document.getElementById('talent-cat'), box = document.getElementById('talent-sector-counts');
      if (!sel || !box) return;
      [...sel.options].forEach(o => {
        if (!o.hasAttribute('value')) o.setAttribute('value', o.textContent);
        o.textContent = o.value === 'ALL' ? `All categories (${people.length})` : `${o.value} (${tc.get(o.value) || 0})`;
      });
      const chip = (value, label, n, i) => {
        const on = sel.value === value, extra = i >= SHORT_SECTOR && !talentSectorsOpen;
        const cls = on ? 'bg-cwBlue text-white font-bold' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold';
        return `<button type="button" data-cat="${esc(value)}" aria-pressed="${on}" class="sc-btn ${extra ? 'hidden ' : ''}px-3 py-1.5 rounded-xl text-[11px] sm:text-xs transition ${cls}">${esc(label)}<span class="cnt">${n}</span></button>`;
      };
      box.innerHTML = chip('ALL', 'All Sectors', people.length, -1)
        + SECTORS.map((c, i) => chip(c, c, tc.get(c) || 0, i)).join('')
        + `<button type="button" onclick="toggleTalentSectors()" class="px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold border border-dashed border-cwBlue text-cwBlue hover:bg-cwBlueLight transition">${talentSectorsOpen ? '<i class="fa-solid fa-chevron-up"></i> Show fewer' : `<i class="fa-solid fa-chevron-down"></i> More sectors (+${SECTORS.length - SHORT_SECTOR})`}</button>`;
      box.querySelectorAll('.sc-btn').forEach(b => b.onclick = () => { sel.value = b.dataset.cat; renderTalentBoard(); });
    }
    function toggleTalentSectors() { talentSectorsOpen = !talentSectorsOpen; updateSectorCounts(); }

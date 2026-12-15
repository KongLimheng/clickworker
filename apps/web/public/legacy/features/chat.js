    // =====================================================================
    // CHAT: EMPLOYERS & HR TEAMS <-> JOB SEEKERS & FREELANCERS
    // Employers start a conversation from a resume; seekers reply in their inbox.
    // =====================================================================
    const saveChat = () => saveToStorage(STORAGE_KEYS.CHATS, chat);
    const myRole = () => currentUser.role;
    const myThreads = () => chat.threads.filter(t => myRole() === 'employer' ? t.employerId === currentUser.id : t.seekerId === currentUser.id);
    const threadMsgs = id => chat.messages.filter(m => m.threadId === id).sort((a, b) => a.ts - b.ts);
    const threadUnread = t => threadMsgs(t.id).filter(m => m.from !== myRole() && m.ts > (t.lastRead[myRole()] || 0)).length;
    const otherName = t => myRole() === 'employer' ? t.seekerName : t.company;
    function fmtTime(ts) {
      const d = new Date(ts), today = new Date().toDateString() === d.toDateString();
      return today ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }

    function renderChatBadge() {
      const btn = document.getElementById('nav-chat-btn');
      if (!btn) return;
      btn.classList.toggle('hidden', !currentUser);
      btn.classList.toggle('inline-flex', !!currentUser);
      if (!currentUser) { closeChat(); return; }
      const n = myThreads().reduce((sum, t) => sum + threadUnread(t), 0);
      const badge = document.getElementById('chat-badge');
      badge.textContent = n;
      badge.classList.toggle('hidden', n === 0);
      badge.classList.toggle('inline-flex', n > 0);
    }

    function openChat(threadId = null) {
      if (!currentUser) { openAuthModal('login'); return; }
      activeThreadId = typeof threadId === 'string' ? threadId : null;
      const d = document.getElementById('chat-drawer');
      d.classList.remove('hidden');
      d.classList.add('flex');
      renderChat();
    }

    function closeChat() {
      const d = document.getElementById('chat-drawer');
      if (!d) return;
      d.classList.add('hidden');
      d.classList.remove('flex');
      activeThreadId = null;
    }

    function renderChat() {
      const body = document.getElementById('chat-body');
      const form = document.getElementById('chat-form');
      const back = document.getElementById('chat-back');
      const t = chat.threads.find(x => x.id === activeThreadId);

      if (!t) {
        back.classList.add('hidden'); back.classList.remove('flex');
        form.classList.add('hidden'); form.classList.remove('flex');
        document.getElementById('chat-title').textContent = 'Messages';
        document.getElementById('chat-subtitle').textContent = isEmployer() ? 'Conversations with candidates' : 'Conversations with employers';
        const threads = myThreads().map(th => ({ th, last: threadMsgs(th.id).slice(-1)[0] })).sort((a, b) => (b.last?.ts || 0) - (a.last?.ts || 0));
        body.innerHTML = threads.length ? threads.map(({ th, last }) => {
          const u = threadUnread(th);
          return `<button onclick="openChat('${th.id}')" class="w-full text-left p-3.5 rounded-2xl bg-white border ${u ? 'border-cwBlue' : 'border-slate-200'} hover:border-cwBlue transition flex items-start gap-3">
            <div class="w-10 h-10 rounded-xl ${isEmployer() ? 'bg-cwBlue' : 'bg-cwRed'} text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0">${esc(initialsOf(otherName(th)))}</div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2"><span class="text-sm font-extrabold text-cwNavy truncate">${esc(otherName(th))}</span><span class="text-[11px] text-slate-400 shrink-0">${last ? fmtTime(last.ts) : ''}</span></div>
              <div class="text-[11px] text-slate-500 truncate">Re: ${esc(th.resumeHeadline)}</div>
              <div class="text-xs ${u ? 'text-cwNavy font-semibold' : 'text-slate-500'} truncate mt-0.5">${last ? esc(last.text) : 'No messages yet'}</div>
            </div>
            ${u ? `<span class="min-w-5 h-5 px-1 rounded-full bg-cwRed text-white text-[11px] font-bold inline-flex items-center justify-center">${u}</span>` : ''}
          </button>`;
        }).join('') : `<div class="p-8 text-center text-sm text-slate-500 rounded-2xl border border-dashed border-slate-300">${isEmployer()
          ? 'No conversations yet. Open the Talent Board and click Message on a resume to start one.'
          : 'No messages yet. When an employer messages you about a resume, the conversation appears here.'}</div>`;
        return;
      }

      back.classList.remove('hidden'); back.classList.add('flex');
      form.classList.remove('hidden'); form.classList.add('flex');
      document.getElementById('chat-title').textContent = otherName(t);
      document.getElementById('chat-subtitle').textContent = `Re: ${t.resumeHeadline}`;
      t.lastRead[myRole()] = Date.now();
      saveChat();
      renderChatBadge();
      const msgs = threadMsgs(t.id);
      body.innerHTML = msgs.length ? msgs.map(m => {
        const mine = m.from === myRole();
        return `<div class="flex ${mine ? 'justify-end' : 'justify-start'}"><div class="max-w-[80%] px-3.5 py-2 rounded-2xl text-sm whitespace-pre-wrap break-words ${mine ? 'bg-cwBlue text-white rounded-br-md' : 'bg-white border border-slate-200 text-slate-700 rounded-bl-md'}">${esc(m.text)}<div class="text-[10px] mt-1 ${mine ? 'text-blue-100' : 'text-slate-400'}">${fmtTime(m.ts)}</div></div></div>`;
      }).join('') : '<div class="p-6 text-center text-xs text-slate-500">Say hello and describe the role you have in mind.</div>';
      body.scrollTop = body.scrollHeight;
    }

    function startChatWithResume(resumeId) {
      if (!isEmployer()) { openAuthModal('login', 'employer'); return; }
      const r = resumes.find(x => x.id === resumeId);
      if (!r) return;
      if (!hasPurchased(r)) { openPayModal(resumeId); return; }
      const id = `T-${r.id}-${currentUser.id}`;
      if (!chat.threads.some(t => t.id === id)) {
        chat.threads.push({ id, resumeId: r.id, resumeHeadline: r.headline, seekerId: r.ownerId, seekerName: r.ownerName, employerId: currentUser.id, company: currentUser.company, contactName: currentUser.contactName, lastRead: { seeker: 0, employer: Date.now() } });
        saveChat();
      }
      openChat(id);
      document.getElementById('chat-input').focus();
    }

    function sendChatMessage(e) {
      e.preventDefault();
      const input = document.getElementById('chat-input');
      const text = input.value.trim();
      if (!text || !activeThreadId) return;
      chat.messages.push({ id: `M-${Date.now()}`, threadId: activeThreadId, from: myRole(), text, ts: Date.now() });
      saveChat();
      input.value = '';
      renderChat();
    }

    // Keep other open tabs in sync (same browser only; real-time across devices needs a backend)
    window.addEventListener('storage', ev => {
      if (ev.key !== STORAGE_KEYS.CHATS) return;
      chat = loadFromStorage(STORAGE_KEYS.CHATS, defaultChat);
      renderChatBadge();
      if (activeThreadId || !document.getElementById('chat-drawer').classList.contains('hidden')) renderChat();
    });


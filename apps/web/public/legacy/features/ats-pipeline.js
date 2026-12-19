    // =====================================================================
    // ATS PIPELINE
    // =====================================================================
    const atsStages = ["Applied", "Skill Screened", "Interview", "Hired"];

    // Live stage tracker shown in the Candidate Portal (same stages as the employer pipeline)
    const STAGE_SHORT = { 'Applied': 'Applied', 'Skill Screened': 'Screened', 'Interview': 'Interview', 'Hired': 'Hired' };
    function pipelineStepper(stage) {
      const idx = Math.max(0, atsStages.indexOf(stage));
      return `<div class="flex items-start" role="img" aria-label="Stage: ${esc(atsStages[idx])}">${atsStages.map((st, i) => {
        const done = i < idx || (i === idx && st === 'Hired'), cur = i === idx && st !== 'Hired';
        const dot = done ? 'bg-emerald-500 text-white' : cur ? 'bg-cwBlue text-white ring-4 ring-blue-100' : 'bg-slate-200 text-slate-400';
        const lbl = done || cur ? 'text-cwNavy font-bold' : 'text-slate-400 font-semibold';
        const icon = done ? '<i class="fa-solid fa-check"></i>' : i + 1;
        return `<div class="flex flex-col items-center w-14 shrink-0"><span class="w-6 h-6 rounded-full text-[10px] font-extrabold flex items-center justify-center ${dot}">${icon}</span><span class="mt-1 text-[10px] leading-tight ${lbl}">${STAGE_SHORT[st]}</span></div>`
          + (i < atsStages.length - 1 ? `<div class="flex-1 h-0.5 mt-[11px] rounded ${i < idx ? 'bg-emerald-400' : 'bg-slate-200'}"></div>` : '');
      }).join('')}</div>`;
    }

    function resumePipelineHtml(r) {
      const entries = atsCandidates.filter(c => c.resumeId === r.id);
      if (!entries.length) {
        return r.published
          ? '<div class="text-[11px] text-slate-500 bg-slate-50 border border-dashed border-slate-300 rounded-xl p-2.5"><i class="fa-solid fa-satellite-dish text-cwBlue"></i> Live recruitment pipeline: no employer has selected this resume yet.</div>'
          : '<div class="text-[11px] text-slate-500 bg-slate-50 border border-dashed border-slate-300 rounded-xl p-2.5"><i class="fa-solid fa-eye-slash"></i> Once Admin approves publishing, this resume enters the live recruitment pipeline.</div>';
      }
      return `<div class="space-y-2.5"><div class="text-[11px] font-extrabold uppercase tracking-wider text-cwBlue"><i class="fa-solid fa-satellite-dish"></i> Live recruitment pipeline</div>${entries.map(c => `
        <div class="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="font-bold text-cwNavy truncate">${companyIcon(c.company, c.employerId, '', 'w-6 h-6')} ${esc(c.company || 'Employer')}</span>
            <span class="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-extrabold ${c.stage === 'Hired' ? 'text-emerald-700' : 'text-cwBlue'}">${c.stage === 'Hired' ? 'Hired' : esc(c.stage)}</span>
          </div>
          ${pipelineStepper(c.stage)}
        </div>`).join('')}</div>`;
    }

    // ---- Pipeline permissions ----
    // Job Seekers / Freelancers: view-only, and only their own resume / applications.
    // Employers: can advance stages (their own selections, plus unassigned demo entries).
    // Guests and other non-employers: no candidate cards; render a sign-in prompt.
    function isOwnCandidate(c) {
      if (!isSeeker()) return false;
      const myResumeIds = resumes.filter(r => r.ownerId === currentUser.id).map(r => r.id);
      return (c.resumeId && myResumeIds.includes(c.resumeId)) || c.ownerId === currentUser.id ||
        (c.appId && myApplications.some(a => a.id === c.appId));
    }
    const visiblePipeline = () => isSeeker() ? atsCandidates.filter(isOwnCandidate) : isEmployer() ? atsCandidates : [];
    const canAdvanceCandidate = c => isEmployer() && (!c.employerId || c.employerId === currentUser.id);

    function renderAtsPipeline() {
      const grid = document.getElementById('ats-pipeline-grid');
      if (!grid) return;
      const hint = document.getElementById('ats-hint');

      // Only signed-in employers and seekers (their own applications) may see the pipeline.
      if (!isSeeker() && !isEmployer()) {
        const guest = !currentUser;
        if (hint) hint.innerHTML = guest
          ? '<i class="fa-solid fa-lock"></i> Sign in as an employer to view the hiring pipeline.'
          : '<i class="fa-solid fa-lock"></i> Only Employer HR accounts can view the hiring pipeline.';
        grid.innerHTML = `<div class="col-span-full p-8 sm:p-10 text-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 space-y-3">
            <div class="w-12 h-12 rounded-2xl bg-white border border-slate-200 text-cwBlue flex items-center justify-center mx-auto text-lg"><i class="fa-solid fa-lock"></i></div>
            <h4 class="font-display font-extrabold text-lg text-cwNavy">${guest ? 'Sign in as an employer to view the hiring pipeline' : 'Only Employer HR accounts can view the hiring pipeline'}</h4>
            <p class="text-sm text-slate-500 max-w-lg mx-auto">${guest ? 'Candidate stages and applicant details are private to Employer HR accounts. Sign in with your employer account to review and advance candidates.' : 'Candidate stages and applicant details are private to Employer HR accounts. Log in with an employer account to manage the hiring pipeline.'}</p>
            ${guest ? '<button type="button" onclick="openAuthModal(\'login\', \'employer\')" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cwBlue hover:bg-cwBlueDark text-white text-sm font-bold transition"><i class="fa-solid fa-right-to-bracket"></i> Employer Sign In</button>' : ''}
          </div>`;
        return;
      }

      const visible = visiblePipeline();
      if (hint) hint.innerHTML = isSeeker()
        ? '<i class="fa-solid fa-eye"></i> View only. You can see the stage of your own resume. Employers update the stage.'
        : 'Click the arrow button on any candidate card to advance their stage';

      grid.innerHTML = atsStages.map((stage, stageIdx) => {
        const candidatesInStage = visible.filter(c => c.stage === stage);
        const headerAccent =
          stage === 'Applied'
            ? 'border-t-slate-400'
            : stage === 'Skill Screened'
            ? 'border-t-cwBlue'
            : stage === 'Interview'
            ? 'border-t-amber-500'
            : 'border-t-emerald-500';

        return `
          <div class="bg-slate-50 rounded-2xl p-4 border border-slate-200 border-t-4 ${headerAccent} flex flex-col gap-3">
            <div class="flex items-center justify-between">
              <h4 class="font-display font-bold text-sm text-cwNavy">${stage}</h4>
              <span class="w-6 h-6 rounded-full bg-white border border-slate-200 text-xs font-extrabold text-slate-700 flex items-center justify-center">
                ${candidatesInStage.length}
              </span>
            </div>

            <div class="space-y-2.5 min-h-[140px]">
              ${candidatesInStage.map(c => `
                <div class="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs hover:border-cwBlue/50 transition">
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <div class="font-bold text-xs text-cwNavy">${c.name}</div>
                      <div class="text-[11px] text-slate-500 mt-0.5">${c.role}</div>
                    </div>
                    <span class="px-2 py-0.5 rounded-md bg-cwBlueLight text-cwBlue text-[10px] font-extrabold">
                      ${c.score}%
                    </span>
                  </div>
                  <div class="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span class="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">${c.tag}</span>
                    ${
                      stageIdx < atsStages.length - 1 && canAdvanceCandidate(c)
                        ? `<button onclick="advanceCandidateStage('${c.id}')" class="text-[11px] font-bold text-cwBlue hover:text-cwRed flex items-center gap-1 transition" title="Advance to ${atsStages[stageIdx + 1]}">
                            <span>Next</span>
                            <i class="fa-solid fa-chevron-right text-[9px]"></i>
                          </button>`
                        : stageIdx === atsStages.length - 1
                          ? `<span class="text-[10px] font-bold text-emerald-600"><i class="fa-solid fa-check-circle"></i> Onboarded</span>`
                          : `<span class="text-[10px] font-semibold text-slate-400"><i class="fa-solid fa-eye"></i> View only</span>`
                    }
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        `;
      }).join('');
      if (isSeeker() && !visible.length) grid.insertAdjacentHTML('afterbegin',
        '<div class="col-span-full p-6 text-center rounded-2xl border border-dashed border-slate-300 text-sm text-slate-500">Your resume is not in the pipeline yet. Publish a resume on the Talent Board or apply for a job, and its live stage will show here.</div>');
    }

    function advanceCandidateStage(candidateId) {
      const candidate = atsCandidates.find(c => c.id === candidateId);
      if (!candidate) return;
      if (!canAdvanceCandidate(candidate)) { showToast(isSeeker() ? 'Job Seekers can view their status but cannot change it. Only employers update the stage.' : 'Log in as an employer to update candidate stages'); return; }
      const currentIdx = atsStages.indexOf(candidate.stage);
      if (currentIdx < atsStages.length - 1) {
        candidate.stage = atsStages[currentIdx + 1];
        syncHireFromPipeline(candidate);
        const linkedApp = candidate.appId && myApplications.find(a => a.id === candidate.appId);
        if (linkedApp) { linkedApp.stage = candidate.stage; }
        saveToStorage(STORAGE_KEYS.ATS, atsCandidates);
        renderAtsPipeline();
        updateApplicationsUI();
        showToast(`${candidate.name} moved to "${candidate.stage}" stage`);
      }
    }


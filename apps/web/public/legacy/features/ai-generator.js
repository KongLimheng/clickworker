    // =====================================================================
    // AI JOB DESCRIPTION GENERATOR
    // =====================================================================
    // To use a real AI model, set AI_ENDPOINT to your own backend route that calls
    // Claude (keep the API key on the server). It receives the JSON below and must
    // return { "text": "..." }. If empty or failing, a built-in template is used.
    // Also receives { task: 'parse_resume', text } for resume imports (returns { resume: {...} })
    // and { task: 'generate_summary', ...resume fields } for resume summaries (returns { text }).
    const AI_ENDPOINT = '';

    const JD_TEMPLATES = {
      'Engineering & CAD': { duties: ['Prepare and review technical drawings and specifications', 'Coordinate with site teams and clients on design changes', 'Check work against Cambodian standards and project requirements'], reqs: ['Degree or diploma in engineering, architecture or a related field', 'Hands-on experience with AutoCAD or similar tools', 'Attention to detail and clear technical communication'] },
      'Marketing & Sales': { duties: ['Plan and run marketing and sales campaigns across digital channels', 'Build relationships with clients and follow up on leads', 'Track results and report weekly on targets'], reqs: ['Experience in sales, marketing or customer service', 'Strong communication and negotiation skills', 'Comfortable with social media and basic reporting tools'] },
      'Admin & Hospitality': { duties: ['Welcome guests and handle calls, emails and scheduling', 'Maintain accurate records and digital files', 'Support daily office or front-desk operations'], reqs: ['Friendly, professional and well organized', 'Good computer skills (Word, Excel, email)', 'Ability to work with a team and handle multiple tasks'] },
      'Sports & Lifestyle': { duties: ['Design and lead personalized or group sessions', 'Guide members on safe technique and healthy habits', 'Track member progress and keep the facility welcoming'], reqs: ['Relevant coaching certification or proven experience', 'Motivating, patient and reliable', 'Able to work flexible morning or evening sessions'] }
    };

    Object.keys(SECTOR_JD).forEach(k => { if (!JD_TEMPLATES[k]) JD_TEMPLATES[k] = SECTOR_JD[k]; });

    function buildTemplateJD(d) {
      const t = JD_TEMPLATES[d.category] || JD_TEMPLATES['Admin & Hospitality'];
      const li = a => a.map(x => `- ${x}`).join('\n');
      return `${d.company} is hiring a ${d.title} (${d.type}) in ${d.location}.\n\n` +
        `Responsibilities:\n${li(t.duties)}\n\nRequirements:\n${li(t.reqs)}\n- Khmer required; English is an advantage\n\n` +
        `What we offer:\n- ${d.salary ? 'Salary: ' + d.salary : 'Competitive salary based on experience'}\n- Training and career growth\n- Friendly, supportive team\n\n` +
        `How to apply: submit your application online through the #ClickWorker job board.`;
    }

    // Job text: blank line = new paragraph, **bold**, "- " bullets, "## " or a short line ending in ":" = heading
    function formatJobText(text) {
      const bold = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      let html = '', para = [], items = [];
      const flush = () => {
        if (para.length) html += `<p>${para.map(bold).join('<br>')}</p>`;
        if (items.length) html += `<ul>${items.map(i => `<li>${bold(i)}</li>`).join('')}</ul>`;
        para = []; items = [];
      };
      String(text || '').split(/\r?\n/).forEach(raw => {
        const line = raw.trim(), bullet = line.match(/^(?:[-•]|\*(?!\*)|\d+[.)])\s+(.*)/);
        const head = !bullet && (line.match(/^#{1,3}\s+(.*)/) || (line.length < 60 && line.match(/^(.*[:：])$/)));
        if (!line) flush();
        else if (head) { flush(); html += `<h5>${bold(head[1])}</h5>`; }
        else if (bullet) { if (para.length) flush(); items.push(bullet[1]); }
        else { if (items.length) flush(); para.push(line); }
      });
      flush();
      return html;
    }
    function formatDesc(kind) {
      const t = document.getElementById('new-job-desc'), a = t.selectionStart, b = t.selectionEnd, sel = t.value.slice(a, b);
      const lead = a && t.value[a - 1] !== '\n' ? '\n' : '';
      const out = kind === 'bold' ? `**${sel || 'bold text'}**`
        : kind === 'head' ? `${lead}## ${sel || 'Heading'}\n`
        : lead + (sel || 'List item').split('\n').map(l => '- ' + l).join('\n');
      t.setRangeText(out, a, b, 'end');
      t.focus();
    }

    async function generateJobDescription() {
      const val = id => document.getElementById(id).value.trim();
      const d = {
        title: val('new-job-title'), company: val('new-job-company') || 'Clickworker Co., Ltd.',
        category: val('new-job-category'), type: val('new-job-type'), salary: val('new-job-salary'),
        location: val('new-job-location') || 'Phnom Penh', notes: val('new-job-desc')
      };
      if (!d.title) { showToast('Enter a job title first so the AI knows what to write'); document.getElementById('new-job-title').focus(); return; }

      const btn = document.getElementById('ai-desc-btn');
      const label = btn.querySelector('span');
      btn.disabled = true;
      label.textContent = 'Generating...';
      let text = '', usedAi = false;
      try {
        if (AI_ENDPOINT) {
          const res = await fetch(AI_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task: 'job_description', ...d }) });
          if (!res.ok) throw new Error('AI request failed');
          text = ((await res.json()).text || '').trim();
          usedAi = !!text;
        }
      } catch (err) { /* fall back to the template below */ }
      if (!text) text = buildTemplateJD(d);

      document.getElementById('new-job-desc').value = text;
      btn.disabled = false;
      label.textContent = 'Regenerate';
      showToast(usedAi ? 'AI draft ready. Review and edit before publishing.' : 'Draft ready from the built-in template. Connect AI_ENDPOINT for custom AI drafts.');
    }


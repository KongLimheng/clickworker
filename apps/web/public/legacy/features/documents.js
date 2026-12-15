    // ---- Invoice for an unlocked resume: drawn on a canvas (so Khmer text renders) and saved as an A4 PDF ----
    async function downloadInvoice(purchaseId) {
      const p = purchases.find(x => x.id === purchaseId);
      if (!p || !currentUser || (p.employerId !== currentUser.id && currentUser.role !== 'admin')) { showToast('Invoice not available'); return; }
      const r = resumes.find(x => x.id === p.resumeId) || {}, emp = users.find(u => u.id === p.employerId) || currentUser;
      try { await document.fonts.ready; } catch (e) {}
      const W = 794, H = 1123, S = 2, M = 48, c = document.createElement('canvas'); c.width = W * S; c.height = H * S;
      const g = c.getContext('2d'); g.scale(S, S);
      const FF = '"Inter","Noto Sans Khmer","Khmer OS",system-ui,-apple-system,"Segoe UI",sans-serif';
      const usd = n => '$' + (+n || 0).toFixed(2), day = t => new Date(t || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
      const text = (t, x, y, o = {}) => { g.font = `${o.w || 400} ${o.sz || 12}px ${FF}`; g.fillStyle = o.col || '#0f172a'; g.textAlign = o.al || 'left'; g.textBaseline = 'alphabetic'; g.fillText(String(t), x, y); };
      const wrap = (t, maxW, w = 400, sz = 12) => { g.font = `${w} ${sz}px ${FF}`; const lines = []; let cur = '';
        String(t || '').split(/\s+/).filter(Boolean).forEach(word => {
          const tryLine = cur ? cur + ' ' + word : word;
          if (g.measureText(tryLine).width <= maxW) { cur = tryLine; return; }
          if (cur) lines.push(cur); cur = '';
          if (g.measureText(word).width <= maxW) { cur = word; return; }
          Array.from(word).forEach(ch => { if (g.measureText(cur + ch).width > maxW) { lines.push(cur); cur = ch; } else cur += ch; });
        });
        if (cur) lines.push(cur); return lines; };
      const para = (t, x, y, maxW, o = {}) => { const lh = (o.sz || 12) * 1.45; wrap(t, maxW, o.w, o.sz).forEach((ln, i) => text(ln, x, y + i * lh, o)); return y + Math.max(1, wrap(t, maxW, o.w, o.sz).length) * lh; };
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
      // header
      const logo = document.getElementById('nav-logo');
      if (logo && logo.complete && logo.naturalWidth) { const lh = 54, lw = lh * logo.naturalWidth / logo.naturalHeight; try { g.drawImage(logo, M, 40, lw, lh); } catch (e) {} }
      text('INVOICE', W - M, 74, { w: 800, sz: 30, col: '#0b1f3a', al: 'right' });
      const no = 'INV-' + (p.ref ? String(p.ref).replace(/^CW-/, '') : String(p.id).replace(/\D/g, '').slice(-6));
      text('No. ' + no, W - M, 98, { w: 600, sz: 12, col: '#475569', al: 'right' });
      g.fillStyle = '#e2e8f0'; g.fillRect(M, 118, W - 2 * M, 1.5);
      // meta
      const status = p.status === 'Refunded' ? 'REFUNDED' : p.free ? 'FREE UNLOCK' : 'PAID', scol = p.status === 'Refunded' ? '#b91c1c' : p.free ? '#1d4ed8' : '#15803d', sbg = p.status === 'Refunded' ? '#fee2e2' : p.free ? '#dbeafe' : '#dcfce7';
      text('Invoice date', M, 150, { w: 700, sz: 10, col: '#64748b' }); text(day(p.createdAt), M, 168, { w: 600, sz: 13 });
      text('Status', 250, 150, { w: 700, sz: 10, col: '#64748b' });
      g.font = `800 11px ${FF}`; const sw = g.measureText(status).width + 20; g.fillStyle = sbg; g.beginPath(); g.roundRect(250, 155, sw, 22, 11); g.fill(); text(status, 260, 170, { w: 800, sz: 11, col: scol });
      // parties
      const colW = (W - 2 * M - 30) / 2;
      text('FROM', M, 218, { w: 800, sz: 10, col: '#64748b' });
      text('ClickWorker', M, 240, { w: 800, sz: 14 }); text('Smart Recruitment · Cloud ATS', M, 258, { sz: 12, col: '#475569' }); text('Phnom Penh, Cambodia', M, 276, { sz: 12, col: '#475569' });
      const bx = M + colW + 30; text('BILLED TO', bx, 218, { w: 800, sz: 10, col: '#64748b' });
      let by = para(emp.company || emp.name || 'Employer', bx, 240, colW, { w: 800, sz: 14 });
      [emp.contactName ? emp.contactName + (emp.contactTitle ? ', ' + emp.contactTitle : '') : '', emp.address, emp.email, emp.phone].filter(Boolean).forEach(line => { by = para(line, bx, by + 1, colW, { sz: 12, col: '#475569' }); });
      // line items
      let y = Math.max(by, 300) + 24;
      g.fillStyle = '#0b1f3a'; g.beginPath(); g.roundRect(M, y, W - 2 * M, 32, 8); g.fill();
      const cQty = W - M - 230, cUnit = W - M - 140, cAmt = W - M - 14;
      text('Description', M + 14, y + 21, { w: 700, sz: 11, col: '#fff' }); text('Qty', cQty, y + 21, { w: 700, sz: 11, col: '#fff', al: 'right' }); text('Unit price', cUnit, y + 21, { w: 700, sz: 11, col: '#fff', al: 'right' }); text('Amount', cAmt, y + 21, { w: 700, sz: 11, col: '#fff', al: 'right' });
      y += 32 + 22; const descW = cQty - M - 70;
      let ey = para('Resume unlock: ' + (r.headline || p.resumeId), M + 14, y, descW, { w: 700, sz: 13 });
      ey = para([r.applicantName || r.ownerName, r.category].filter(Boolean).join(' · '), M + 14, ey + 2, descW, { sz: 11, col: '#64748b' });
      if (p.free) ey = para('New-employer free unlock (list price ' + usd(p.listPrice) + ')', M + 14, ey + 2, descW, { sz: 11, col: '#64748b' });
      const unit = p.free ? 0 : p.amount;
      text('1', cQty, y, { sz: 13, al: 'right' }); text(usd(unit), cUnit, y, { sz: 13, al: 'right' }); text(usd(unit), cAmt, y, { w: 700, sz: 13, al: 'right' });
      y = ey + 14; g.fillStyle = '#e2e8f0'; g.fillRect(M, y, W - 2 * M, 1.5);
      // totals
      y += 30; text('Subtotal', cUnit, y, { sz: 12, col: '#475569', al: 'right' }); text(usd(unit), cAmt, y, { sz: 12, al: 'right' });
      y += 26; g.fillStyle = '#f1f5f9'; g.beginPath(); g.roundRect(cUnit - 140, y - 20, cAmt - cUnit + 154, 34, 8); g.fill();
      text(p.status === 'Refunded' ? 'Total (refunded)' : 'Total paid', cUnit, y + 2, { w: 800, sz: 13, al: 'right' }); text(usd(unit), cAmt, y + 2, { w: 800, sz: 15, col: '#0b1f3a', al: 'right' });
      // payment details
      y += 52; text('PAYMENT DETAILS', M, y, { w: 800, sz: 10, col: '#64748b' });
      g.strokeStyle = '#e2e8f0'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(M, y + 10, W - 2 * M, 96, 10); g.stroke();
      const det = [['Payment method', p.free ? 'Free unlock' : 'KHQR'], ['Reference', p.ref || '—'], ['Transaction ID', p.txnId || (p.free ? 'Free unlock' : '—')], ['Paid on', day(p.createdAt)]];
      det.forEach((d, i) => { const dx = M + 18 + (i % 2) * ((W - 2 * M) / 2), dy = y + 36 + Math.floor(i / 2) * 40; text(d[0], dx, dy, { w: 700, sz: 10, col: '#64748b' }); text(d[1], dx, dy + 16, { w: 600, sz: 13 }); });
      // footer
      g.fillStyle = '#e2e8f0'; g.fillRect(M, H - 110, W - 2 * M, 1.5);
      text('Thank you for hiring with ClickWorker.', W / 2, H - 78, { w: 700, sz: 12, col: '#0b1f3a', al: 'middle' === 'x' ? 'left' : 'center' });
      text('This invoice was generated by the system and is valid without a signature.', W / 2, H - 58, { sz: 10, col: '#64748b', al: 'center' });
      // canvas -> JPEG -> single-page PDF
      const b64 = c.toDataURL('image/jpeg', 0.92).split(',')[1], bin = atob(b64), jpg = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) jpg[i] = bin.charCodeAt(i);
      const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
      const push = d => { const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); len += b.length; };
      const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n${body}\nendobj\n`); };
      push('%PDF-1.4\n');
      obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
      obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>');
      const cs = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q'; obj(4, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
      offs[5] = len; push(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); push(jpg); push('\nendstream\nendobj\n');
      const xref = len; push('xref\n0 6\n0000000000 65535 f \n'); for (let i = 1; i <= 5; i++) push(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
      push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(parts, { type: 'application/pdf' })); a.download = `Invoice-${no}.pdf`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); showToast('Invoice downloaded (PDF)');
    }

    // ---- Payout documents: invoice PDF for a paid payout + admin transaction record (image / PDF) ----
    function canvasToPdfBlob(c) {
      const b64 = c.toDataURL('image/jpeg', 0.92).split(',')[1], bin = atob(b64), jpg = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) jpg[i] = bin.charCodeAt(i);
      const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
      const push = d => { const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); len += b.length; };
      const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n${body}\nendobj\n`); };
      push('%PDF-1.4\n');
      obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
      obj(3, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>');
      const cs = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q'; obj(4, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
      offs[5] = len; push(`5 0 obj\n<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); push(jpg); push('\nendstream\nendobj\n');
      const xref = len; push('xref\n0 6\n0000000000 65535 f \n'); for (let i = 1; i <= 5; i++) push(String(offs[i]).padStart(10, '0') + ' 00000 n \n');
      push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
      return new Blob(parts, { type: 'application/pdf' });
    }
    function saveBlobAs(blob, name) {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }

    async function downloadPayoutInvoice(prId) {
      const p = payoutRequests.find(x => x.id === prId);
      if (!p || !currentUser || (p.userId !== currentUser.id && currentUser.role !== 'admin')) { showToast('Invoice not available'); return; }
      if (p.status !== 'Paid') { showToast('An invoice is available once the payment is marked as Paid'); return; }
      const u = users.find(x => x.id === p.userId) || {};
      try { await document.fonts.ready; } catch (e) {}
      const W = 794, H = 1123, S = 2, M = 48, c = document.createElement('canvas'); c.width = W * S; c.height = H * S;
      const g = c.getContext('2d'); g.scale(S, S);
      const FF = '"Inter","Noto Sans Khmer","Khmer OS",system-ui,-apple-system,"Segoe UI",sans-serif';
      const usd = n => '$' + (+n || 0).toFixed(2), day = t => new Date(t || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
      const text = (t, x, y, o = {}) => { g.font = `${o.w || 400} ${o.sz || 12}px ${FF}`; g.fillStyle = o.col || '#0f172a'; g.textAlign = o.al || 'left'; g.textBaseline = 'alphabetic'; g.fillText(String(t), x, y); };
      const wrap = (t, maxW, w = 400, sz = 12) => { g.font = `${w} ${sz}px ${FF}`; const lines = []; let cur = '';
        String(t || '').split(/\s+/).filter(Boolean).forEach(word => {
          const tryLine = cur ? cur + ' ' + word : word;
          if (g.measureText(tryLine).width <= maxW) { cur = tryLine; return; }
          if (cur) lines.push(cur); cur = '';
          if (g.measureText(word).width <= maxW) { cur = word; return; }
          Array.from(word).forEach(ch => { if (g.measureText(cur + ch).width > maxW) { lines.push(cur); cur = ch; } else cur += ch; });
        });
        if (cur) lines.push(cur); return lines; };
      const para = (t, x, y, maxW, o = {}) => { const lh = (o.sz || 12) * 1.45; const ls = wrap(t, maxW, o.w, o.sz); ls.forEach((ln, i) => text(ln, x, y + i * lh, o)); return y + Math.max(1, ls.length) * lh; };
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
      const logo = document.getElementById('nav-logo');
      if (logo && logo.complete && logo.naturalWidth) { const lh = 54, lw = lh * logo.naturalWidth / logo.naturalHeight; try { g.drawImage(logo, M, 40, lw, lh); } catch (e) {} }
      text('PAYMENT INVOICE', W - M, 74, { w: 800, sz: 26, col: '#0b1f3a', al: 'right' });
      const no = 'INV-PO-' + String(p.id).replace(/\D/g, '').slice(-8);
      text('No. ' + no, W - M, 98, { w: 600, sz: 12, col: '#475569', al: 'right' });
      g.fillStyle = '#e2e8f0'; g.fillRect(M, 118, W - 2 * M, 1.5);
      const paidAt = p.processedAt || p.createdAt;
      text('Invoice date', M, 150, { w: 700, sz: 10, col: '#64748b' }); text(day(paidAt), M, 168, { w: 600, sz: 13 });
      text('Status', 250, 150, { w: 700, sz: 10, col: '#64748b' });
      g.font = `800 11px ${FF}`; const sw = g.measureText('PAID').width + 20; g.fillStyle = '#dcfce7'; g.beginPath(); g.roundRect(250, 155, sw, 22, 11); g.fill(); text('PAID', 260, 170, { w: 800, sz: 11, col: '#15803d' });
      const colW = (W - 2 * M - 30) / 2;
      text('PAID TO (JOB SEEKER)', M, 218, { w: 800, sz: 10, col: '#64748b' });
      let py = para(p.userName || u.name || 'Job Seeker', M, 240, colW, { w: 800, sz: 14 });
      [u.email, u.phone].filter(Boolean).forEach(line => { py = para(line, M, py + 1, colW, { sz: 12, col: '#475569' }); });
      const bx = M + colW + 30; text('PAID BY', bx, 218, { w: 800, sz: 10, col: '#64748b' });
      text('ClickWorker', bx, 240, { w: 800, sz: 14 }); text('Smart Recruitment · Cloud ATS', bx, 258, { sz: 12, col: '#475569' }); text('Phnom Penh, Cambodia', bx, 276, { sz: 12, col: '#475569' });
      let y = Math.max(py, 300) + 24;
      g.fillStyle = '#0b1f3a'; g.beginPath(); g.roundRect(M, y, W - 2 * M, 32, 8); g.fill();
      const cQty = W - M - 150, cAmt = W - M - 14;
      text('Description', M + 14, y + 21, { w: 700, sz: 11, col: '#fff' }); text('Qty', cQty, y + 21, { w: 700, sz: 11, col: '#fff', al: 'right' }); text('Amount', cAmt, y + 21, { w: 700, sz: 11, col: '#fff', al: 'right' });
      y += 32 + 22; const descW = cQty - M - 70;
      let ey = para('Resume rewards & resume-sales earnings payout', M + 14, y, descW, { w: 700, sz: 13 });
      ey = para(`${p.resumes != null ? p.resumes + ' published resume' + (p.resumes === 1 ? '' : 's') + ' · ' : ''}Requested ${day(p.createdAt)}`, M + 14, ey + 2, descW, { sz: 11, col: '#64748b' });
      text('1', cQty, y, { sz: 13, al: 'right' }); text(usd(p.amount), cAmt, y, { w: 700, sz: 13, al: 'right' });
      y = ey + 14; g.fillStyle = '#e2e8f0'; g.fillRect(M, y, W - 2 * M, 1.5);
      y += 30; text('Subtotal', cQty, y, { sz: 12, col: '#475569', al: 'right' }); text(usd(p.amount), cAmt, y, { sz: 12, al: 'right' });
      y += 26; g.fillStyle = '#f1f5f9'; g.beginPath(); g.roundRect(cQty - 130, y - 20, cAmt - cQty + 144, 34, 8); g.fill();
      text('Total paid', cQty, y + 2, { w: 800, sz: 13, al: 'right' }); text(usd(p.amount), cAmt, y + 2, { w: 800, sz: 15, col: '#0b1f3a', al: 'right' });
      y += 52; text('PAYMENT DETAILS', M, y, { w: 800, sz: 10, col: '#64748b' });
      g.strokeStyle = '#e2e8f0'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(M, y + 10, W - 2 * M, 136, 10); g.stroke();
      const det = [['Payment method', 'Bank transfer'], ['Bank', p.bankName || '—'], ['Account name', p.accountName || '—'], ['Account number', p.accountNumber || '—'], ['Paid on', day(paidAt)], ['Transaction record', p.receipt ? p.receipt.name : '—']];
      det.forEach((d, i) => { const dx = M + 18 + (i % 2) * ((W - 2 * M) / 2), dy = y + 36 + Math.floor(i / 2) * 40; text(d[0], dx, dy, { w: 700, sz: 10, col: '#64748b' }); text(d[1], dx, dy + 16, { w: 600, sz: 13 }); });
      g.fillStyle = '#e2e8f0'; g.fillRect(M, H - 110, W - 2 * M, 1.5);
      text('Thank you for being part of ClickWorker.', W / 2, H - 78, { w: 700, sz: 12, col: '#0b1f3a', al: 'center' });
      text('This invoice was generated by the system and is valid without a signature.', W / 2, H - 58, { sz: 10, col: '#64748b', al: 'center' });
      saveBlobAs(canvasToPdfBlob(c), `Payment-Invoice-${no}.pdf`); showToast('Payment invoice downloaded (PDF)');
    }

    // Admin: attach the bank transaction record (image or PDF) to a payout; the Job Seeker can download it too.
    async function savePayoutReceipt(prId, file) {
      const p = payoutRequests.find(x => x.id === prId); if (!p || !file) return false;
      if (!(currentUser && currentUser.role === 'admin')) { showToast('Only Admin can upload transaction records'); return false; }
      const okType = /^image\//.test(file.type) || file.type === 'application/pdf' || /\.(pdf|png|jpe?g|webp|gif)$/i.test(file.name);
      if (!okType) { showToast('Please choose an image (PNG, JPG) or a PDF file'); return false; }
      if (file.size > 10 * 1024 * 1024) { showToast('The file is larger than 10 MB'); return false; }
      try {
        if (p.receipt && p.receipt.fid) { try { await idbDel(p.receipt.fid); } catch (e) {} }
        const fid = `PRR-${prId}-${Date.now()}`;
        await idbPut(fid, file);
        p.receipt = { fid, name: file.name, type: file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : 'image/*'), size: file.size, uploadedAt: Date.now() };
        return true;
      } catch (e) { console.error(e); showToast('Could not save the file in this browser'); return false; }
    }
    async function removePayoutReceipt(prId) {
      const p = payoutRequests.find(x => x.id === prId); if (!p || !p.receipt) return;
      try { await idbDel(p.receipt.fid); } catch (e) {}
      delete p.receipt;
    }
    async function downloadPayoutReceipt(prId) {
      const p = payoutRequests.find(x => x.id === prId);
      if (!p || !p.receipt || !currentUser || (p.userId !== currentUser.id && currentUser.role !== 'admin')) { showToast('Transaction record not available'); return; }
      let blob = null; try { blob = await idbGet(p.receipt.fid); } catch (e) {}
      if (!blob) { showToast('This file is not available in this browser'); return; }
      saveBlobAs(blob, p.receipt.name);
    }


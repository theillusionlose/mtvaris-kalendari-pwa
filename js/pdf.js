// Pure offline A4 PDF generator (Georgian UTF-8 rendered onto high-DPI Canvas -> JPEG PDF 1.4 stream)

const PAGE_W_PX = 1190;
const PAGE_H_PX = 1684;
const MARGIN_PX = 72;
const CONTENT_W_PX = PAGE_W_PX - MARGIN_PX * 2;
const PDF_PT_W = 595;
const PDF_PT_H = 842;

function wrapLines(ctx, text, maxWidth) {
  const out = [];
  const pushBreaking = (token) => {
    if (ctx.measureText(token).width <= maxWidth) return token;
    let part = '';
    for (const ch of token) {
      if (part && ctx.measureText(part + ch).width > maxWidth) {
        out.push(part);
        part = ch;
      } else {
        part += ch;
      }
    }
    return part;
  };
  for (const para of String(text || '').split('\n')) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(''); continue; }
    let cur = pushBreaking(words[0]);
    for (let i = 1; i < words.length; i++) {
      const candidate = `${cur} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) cur = candidate;
      else { out.push(cur); cur = pushBreaking(words[i]); }
    }
    out.push(cur);
  }
  return out;
}

async function svgMarkupToImage(svgMarkup) {
  if (!svgMarkup) return null;
  const fixedSvg = svgMarkup.includes('xmlns=') ? svgMarkup : svgMarkup.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  const blob = new Blob([fixedSvg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
      img.src = url;
    });
    return img;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function dataUrlToBytes(dataUrl) {
  const b64 = dataUrl.split(',')[1];
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function buildPdfFromJpegPages(pagesBytes) {
  const enc = new TextEncoder();
  const chunks = [];
  let offset = 0;
  const offsets = [0];

  const pushBytes = (u8) => { chunks.push(u8); offset += u8.length; };
  const pushStr = (s) => pushBytes(enc.encode(s));

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  const n = pagesBytes.length;
  // Object IDs: 1=Catalog, 2=Pages, per page i (0..n-1): imgObj=3+i*3, contentObj=4+i*3, pageObj=5+i*3
  const pageIds = Array.from({ length: n }, (_, i) => 5 + i * 3);

  const startObj = (id) => {
    offsets[id] = offset;
    pushStr(`${id} 0 obj\n`);
  };

  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  startObj(2);
  pushStr(`<< /Type /Pages /Count ${n} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>\nendobj\n`);

  for (let i = 0; i < n; i++) {
    const jpg = pagesBytes[i];
    const imgId = 3 + i * 3;
    const cntId = 4 + i * 3;
    const pgId = 5 + i * 3;

    startObj(imgId);
    pushStr(`<< /Type /XObject /Subtype /Image /Width ${PAGE_W_PX} /Height ${PAGE_H_PX} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
    pushBytes(jpg);
    pushStr('\nendstream\nendobj\n');

    const drawCmd = `q ${PDF_PT_W} 0 0 ${PDF_PT_H} 0 0 cm /Im0 Do Q\n`;
    startObj(cntId);
    pushStr(`<< /Length ${drawCmd.length} >>\nstream\n${drawCmd}endstream\nendobj\n`);

    startObj(pgId);
    pushStr(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_PT_W} ${PDF_PT_H}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${cntId} 0 R >>\nendobj\n`);
  }

  const xrefPos = offset;
  const totalObjs = 3 + n * 3;
  pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
  for (let id = 1; id < totalObjs; id++) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  return new Blob(chunks, { type: 'application/pdf' });
}

// Exported helper for automated testing of binary PDF wrapper
export { buildPdfFromJpegPages };

export async function generatePdfBlob(spec) {
  const fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const pages = [];
  let canvas = document.createElement('canvas');
  canvas.width = PAGE_W_PX;
  canvas.height = PAGE_H_PX;
  let ctx = canvas.getContext('2d');
  let pageNum = 1;

  const paintBg = () => {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W_PX, PAGE_H_PX);
  };
  const drawFooter = () => {
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(MARGIN_PX, PAGE_H_PX - 68);
    ctx.lineTo(PAGE_W_PX - MARGIN_PX, PAGE_H_PX - 68);
    ctx.stroke();
    ctx.fillStyle = '#64748B';
    ctx.font = `17px ${fontFamily}`;
    const fLines = wrapLines(ctx, spec.footer || '', CONTENT_W_PX - 90);
    ctx.fillText(fLines[0] || '', MARGIN_PX, PAGE_H_PX - 38);
    ctx.textAlign = 'right';
    ctx.fillText(`გვ. ${pageNum}`, PAGE_W_PX - MARGIN_PX, PAGE_H_PX - 38);
    ctx.textAlign = 'left';
  };
  const nextPage = () => {
    drawFooter();
    pages.push(dataUrlToBytes(canvas.toDataURL('image/jpeg', 0.9)));
    pageNum++;
    canvas = document.createElement('canvas');
    canvas.width = PAGE_W_PX;
    canvas.height = PAGE_H_PX;
    ctx = canvas.getContext('2d');
    paintBg();
    return MARGIN_PX;
  };

  paintBg();
  ctx.font = `bold 34px ${fontFamily}`;
  const tLines = wrapLines(ctx, spec.title, CONTENT_W_PX - 40);
  ctx.font = `21px ${fontFamily}`;
  const sLines = wrapLines(ctx, spec.subtitle, CONTENT_W_PX - 40);
  const headerH = 38 + tLines.length * 44 + sLines.length * 30 + 26;

  ctx.fillStyle = '#131B31';
  ctx.fillRect(0, 0, PAGE_W_PX, headerH);
  let y = 58;
  ctx.fillStyle = '#F2CE82';
  ctx.font = `bold 34px ${fontFamily}`;
  for (const ln of tLines) { ctx.fillText(ln, MARGIN_PX + 10, y); y += 44; }
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `21px ${fontFamily}`;
  for (const ln of sLines) { ctx.fillText(ln, MARGIN_PX + 10, y); y += 30; }
  y = headerH + 34;

  if (spec.svgMarkup) {
    const img = await svgMarkupToImage(spec.svgMarkup);
    if (img) {
      const aspect = (img.height || 1) / (img.width || 1);
      const drawW = aspect < 0.85 ? 820 : 540;
      const drawH = Math.round(drawW * aspect);
      if (y + drawH > PAGE_H_PX - 96) y = nextPage();
      const left = Math.round((PAGE_W_PX - drawW) / 2);
      ctx.fillStyle = '#090E1C';
      ctx.fillRect(left - 8, y - 8, drawW + 16, drawH + 16);
      ctx.drawImage(img, left, y, drawW, drawH);
      y += drawH + 32;
    }
  }

  for (const sec of (spec.sections || [])) {
    if (!sec.heading && !sec.body) continue;
    ctx.font = `bold 25px ${fontFamily}`;
    const hLines = sec.heading ? wrapLines(ctx, sec.heading, CONTENT_W_PX) : [];
    ctx.font = `21px ${fontFamily}`;
    const bLines = sec.body ? wrapLines(ctx, sec.body, CONTENT_W_PX) : [];

    if (y + (hLines.length * 34 + 60) > PAGE_H_PX - 90) y = nextPage();

    if (hLines.length) {
      ctx.fillStyle = '#131B31';
      ctx.font = `bold 25px ${fontFamily}`;
      for (const ln of hLines) {
        if (y + 34 > PAGE_H_PX - 90) {
          y = nextPage();
          ctx.fillStyle = '#131B31';
          ctx.font = `bold 25px ${fontFamily}`;
        }
        ctx.fillText(ln, MARGIN_PX, y);
        y += 34;
      }
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(MARGIN_PX, y - 16);
      ctx.lineTo(PAGE_W_PX - MARGIN_PX, y - 16);
      ctx.stroke();
      y += 10;
    }

    if (bLines.length) {
      ctx.fillStyle = '#1E293B';
      ctx.font = `21px ${fontFamily}`;
      for (const ln of bLines) {
        if (y + 30 > PAGE_H_PX - 90) {
          y = nextPage();
          ctx.fillStyle = '#1E293B';
          ctx.font = `21px ${fontFamily}`;
        }
        ctx.fillText(ln, MARGIN_PX, y);
        y += 30;
      }
      y += 18;
    }
  }

  drawFooter();
  pages.push(dataUrlToBytes(canvas.toDataURL('image/jpeg', 0.9)));
  return buildPdfFromJpegPages(pages);
}

export function openPdfExportModal(openModal, closeModal, buildSpec) {
  openModal(`
    <div class="gold bold" style="font-size:17px;margin-bottom:8px">PDF ექსპორტი და გაგზავნა</div>
    <div class="muted" style="font-size:12.5px;margin-bottom:14px">აირჩიე გადმოწერა ან იგივე PDF ფაილის გაგზავნა</div>
    <button class="btn-primary" id="pdf-dl" style="margin-bottom:8px">📥 PDF-ის გადმოწერა</button>
    <button class="btn-outline" id="pdf-sh" style="margin-bottom:8px">📤 PDF-ის გაგზავნა</button>
    <div id="pdf-status" class="muted" style="font-size:12px;margin:4px 0 8px"></div>
    <button class="btn-outline" id="m-close" style="border-color:var(--border);color:var(--muted)">დახურვა</button>
  `);
  document.getElementById('m-close').onclick = closeModal;
  const stEl = document.getElementById('pdf-status');

  const getPdf = async () => {
    stEl.textContent = 'PDF იქმნება...';
    const spec = buildSpec();
    const safeName = (spec.fileName || 'report').replace(/[^A-Za-z0-9._-]/g, '_');
    const fname = safeName.endsWith('.pdf') ? safeName : `${safeName}.pdf`;
    const blob = await generatePdfBlob(spec);
    return { blob, fname, title: spec.title };
  };

  document.getElementById('pdf-dl').onclick = async () => {
    try {
      const { blob, fname } = await getPdf();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      stEl.style.color = 'var(--green)';
      stEl.textContent = `გადმოწერილია: ${fname}`;
    } catch {
      stEl.style.color = 'var(--coral)';
      stEl.textContent = 'PDF შექმნის შეცდომა.';
    }
  };

  document.getElementById('pdf-sh').onclick = async () => {
    try {
      const { blob, fname, title } = await getPdf();
      const file = new File([blob], fname, { type: 'application/pdf' });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({ files: [file], title });
        stEl.style.color = 'var(--green)';
        stEl.textContent = 'ფაილი გაზიარდა!';
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fname;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        stEl.style.color = 'var(--gold)';
        stEl.textContent = 'ბრაუზერს პირდაპირი ფაილის გაზიარება არ აქვს — PDF გადმოწერილია და შეგიძლიათ გააგზავნოთ.';
      }
    } catch (e) {
      if (e?.name !== 'AbortError') {
        stEl.style.color = 'var(--coral)';
        stEl.textContent = 'გაგზავნა ვერ შესრულდა.';
      }
    }
  };
}

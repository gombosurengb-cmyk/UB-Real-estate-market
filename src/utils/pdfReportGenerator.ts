import { MarketListing, OfficeTower } from '../data/officeMarketData';
import { DailyMarketSnapshot } from '../components/DailyAutoSyncPanel';

/**
 * Encodes an array of HTMLCanvasElements into a valid multi-page A4 Landscape PDF-1.4 binary Blob.
 * Uses DCTDecode (JPEG) streams so it works in all PDF viewers with full Cyrillic support and zero external dependencies.
 */
function canvasesToPdfBlob(canvases: HTMLCanvasElement[]): Blob {
  const pageWidthPt = 841.89; // A4 Landscape width in points
  const pageHeightPt = 595.28; // A4 Landscape height in points

  const jpegBytesList: Uint8Array[] = canvases.map((canvas) => {
    const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
    const base64 = dataUrl.split(',')[1] || '';
    const binaryStr = atob(base64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    return bytes;
  });

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let currentOffset = 0;

  const pushStr = (str: string) => {
    const bytes = encoder.encode(str);
    chunks.push(bytes);
    currentOffset += bytes.length;
  };

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    currentOffset += bytes.length;
  };

  // Object ID allocation:
  // 1: Catalog
  // 2: Pages
  // For each page i (0..N-1):
  //   pageObjId = 3 + i * 3
  //   contentObjId = 4 + i * 3
  //   imageObjId = 5 + i * 3
  const numPages = canvases.length;
  const totalObjects = 2 + numPages * 3;
  const offsets: number[] = new Array(totalObjects + 1).fill(0);

  // PDF Header (with high-bit comment to mark binary PDF)
  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // 1: Catalog
  offsets[1] = currentOffset;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  const kidsRef = canvases.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  offsets[2] = currentOffset;
  pushStr(
    `2 0 obj\n<< /Type /Pages /Kids [ ${kidsRef} ] /Count ${numPages} >>\nendobj\n`
  );

  // Pages, Contents, and Image XObjects
  for (let i = 0; i < numPages; i++) {
    const pageObjId = 3 + i * 3;
    const contentObjId = 4 + i * 3;
    const imageObjId = 5 + i * 3;
    const canvas = canvases[i];
    const jpegBytes = jpegBytesList[i];

    // Page object
    offsets[pageObjId] = currentOffset;
    pushStr(
      `${pageObjId} 0 obj\n` +
        `<< /Type /Page /Parent 2 0 R /MediaBox [ 0 0 ${pageWidthPt} ${pageHeightPt} ] ` +
        `/Resources << /XObject << /Im${i} ${imageObjId} 0 R >> >> ` +
        `/Contents ${contentObjId} 0 R >>\n` +
        `endobj\n`
    );

    // Content stream object
    const contentStream = `q\n${pageWidthPt} 0 0 ${pageHeightPt} 0 0 cm\n/Im${i} Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);
    offsets[contentObjId] = currentOffset;
    pushStr(`${contentObjId} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('\nendstream\nendobj\n');

    // Image XObject
    offsets[imageObjId] = currentOffset;
    pushStr(
      `${imageObjId} 0 obj\n` +
        `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\n` +
        `stream\n`
    );
    pushBytes(jpegBytes);
    pushStr('\nendstream\nendobj\n');
  }

  // Xref table
  const xrefOffset = currentOffset;
  pushStr(`xref\n0 ${totalObjects + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjects; id++) {
    const padded = String(offsets[id]).padStart(10, '0');
    pushStr(`${padded} 00000 n \n`);
  }

  // Trailer
  pushStr(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  );

  return new Blob(chunks as unknown as BlobPart[], { type: 'application/pdf' });
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3
): number {
  const words = text.split(' ');
  let line = '';
  let linesDrawn = 0;

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      linesDrawn++;
      if (linesDrawn >= maxLines) {
        ctx.fillText(line.trim() + '...', x, y);
        return y + lineHeight;
      }
      ctx.fillText(line.trim(), x, y);
      line = words[n] + ' ';
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line.trim()) {
    ctx.fillText(line.trim(), x, y);
    y += lineHeight;
  }
  return y;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fillStyle: string,
  strokeStyle?: string
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

/**
 * Generates and downloads a 2-page high-resolution A4 Landscape PDF report
 * for the Ulaanbaatar Office Market Intelligence survey.
 */
export function downloadOfficeMarketPdfReport(params: {
  towers: OfficeTower[];
  listings: MarketListing[];
  lastSyncTime: string;
  districtFilter: string;
}) {
  const { towers, listings, lastSyncTime, districtFilter } = params;
  const W = 1754; // 150 DPI A4 Landscape width
  const H = 1240; // 150 DPI A4 Landscape height
  const pad = 48;

  // Compute summary metrics
  const downtownTowers = towers.filter(
    (t) => t.district === 'Сүхбаатар дүүрэг' || t.district === 'Чингэлтэй дүүрэг'
  );
  const dtCount = downtownTowers.length || 1;
  const downtownAvgSaleMln =
    downtownTowers.reduce((s, t) => s + t.comparisonPriceMlnMnt, 0) / dtCount;
  const downtownMinMln =
    downtownTowers.reduce((s, t) => s + t.salePriceMinMlnMnt, 0) / dtCount;
  const downtownMaxMln =
    downtownTowers.reduce((s, t) => s + t.salePriceMaxMlnMnt, 0) / dtCount;
  const downtownAvgLease = Math.round(
    downtownTowers.reduce((s, t) => s + t.leaseAvgPriceMnt, 0) / dtCount
  );

  const officeSaleListings = listings.filter(
    (l) =>
      l.transactionType === 'Худалдах' &&
      (l.spaceType || 'Оффисын талбай') === 'Оффисын талбай'
  );
  const serviceSaleListings = listings.filter(
    (l) => l.transactionType === 'Худалдах' && l.spaceType === 'Үйлчилгээний талбай'
  );
  const pureOfficeAvgMln =
    officeSaleListings.length > 0
      ? officeSaleListings.reduce((s, l) => s + l.pricePerSqmMnt, 0) /
        officeSaleListings.length /
        1_000_000
      : downtownAvgSaleMln;
  const serviceAvgMln =
    serviceSaleListings.length > 0
      ? serviceSaleListings.reduce((s, l) => s + l.pricePerSqmMnt, 0) /
        serviceSaleListings.length /
        1_000_000
      : 17.33;

  // =========================================================================
  // PAGE 1: EXECUTIVE SUMMARY & OFFICE TOWERS COMPARISON TABLE (SALE & LEASE)
  // =========================================================================
  const canvas1 = document.createElement('canvas');
  canvas1.width = W;
  canvas1.height = H;
  const ctx1 = canvas1.getContext('2d')!;

  // White background
  ctx1.fillStyle = '#F8FAFC';
  ctx1.fillRect(0, 0, W, H);

  // Dark Navy Executive Header Banner
  drawRoundedRect(ctx1, pad, 36, W - pad * 2, 185, 18, '#0F172A');

  ctx1.fillStyle = '#94A3B8';
  ctx1.font = '600 15px "Public Sans", sans-serif';
  ctx1.fillText(
    `УЛААНБААТАР ХОТЫН ОФФИСЫН ЗАХ ЗЭЭЛИЙН СУДАЛГАА · ШҮҮЛТҮҮР: ${districtFilter.toUpperCase()} · ШИНЭЧЛЭГДСЭН: ${lastSyncTime}`,
    pad + 28,
    72
  );

  ctx1.fillStyle = '#FFFFFF';
  ctx1.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx1.fillText(
    'Оффисын Талбайн Худалдах болон Түрээслэх Үнийн Харьцуулалтын Тайлан (PDF)',
    pad + 28,
    112
  );

  // 4 KPI Summary Pills inside Header
  const kpiWidth = (W - pad * 2 - 56 - 36) / 4;
  const kpiY = 132;
  const kpiCards = [
    {
      label: 'ХОТЫН ТӨВИЙН ДУНДАЖ ХУДАЛДАХ ҮНЭ',
      value: `${downtownAvgSaleMln.toFixed(2)} сая ₮/м²`,
      sub: `Дундаж интервал: ${downtownMinMln.toFixed(1)} – ${downtownMaxMln.toFixed(1)} сая ₮/м²`,
      accent: '#FBBF24',
    },
    {
      label: 'MINISTER TOWER (ХАРЬЦУУЛАЛТЫН ЖИШИГ)',
      value: '15.20 сая ₮/м²',
      sub: 'Интервал: 14.5–15.9 сая ₮ | Үндсэн: 15.9 сая | TDB 1.3%-1.4%',
      accent: '#38BDF8',
    },
    {
      label: 'ЦЭВЭР «ОФФИСЫН ТАЛБАЙ» ЗАРЫН ДУНДАЖ',
      value: `${pureOfficeAvgMln.toFixed(2)} сая ₮/м²`,
      sub: `Идэвхтэй оффисын заруудын дундаж (${officeSaleListings.length} зар)`,
      accent: '#34D399',
    },
    {
      label: '«ҮЙЛЧИЛГЭЭНИЙ ТАЛБАЙ» ЗАРЫН ДУНДАЖ',
      value: `${serviceAvgMln.toFixed(2)} сая ₮/м²`,
      sub: `1–3 давхар болон террастай үйлчилгээ (${serviceSaleListings.length} зар)`,
      accent: '#F59E0B',
    },
  ];

  kpiCards.forEach((kpi, idx) => {
    const kx = pad + 28 + idx * (kpiWidth + 12);
    drawRoundedRect(ctx1, kx, kpiY, kpiWidth, 74, 10, '#1E293B', '#334155');
    ctx1.fillStyle = '#94A3B8';
    ctx1.font = '600 11px "Public Sans", sans-serif';
    ctx1.fillText(kpi.label, kx + 14, kpiY + 22);

    ctx1.fillStyle = kpi.accent;
    ctx1.font = '700 20px "JetBrains Mono", monospace';
    ctx1.fillText(kpi.value, kx + 14, kpiY + 47);

    ctx1.fillStyle = '#CBD5E1';
    ctx1.font = '500 11px "Public Sans", sans-serif';
    ctx1.fillText(kpi.sub, kx + 14, kpiY + 65);
  });

  // Section Title: Comparison Table
  let y = 252;
  ctx1.fillStyle = '#0F172A';
  ctx1.font = '700 19px "Plus Jakarta Sans", sans-serif';
  ctx1.fillText(
    '01. Оффисын Төслүүдийн Худалдах & Түрээслэх Үнэ, Дүүргэлт ба Төлбөрийн Нөхцөлийн Харьцуулалт',
    pad,
    y
  );

  y += 16;
  const tableW = W - pad * 2;
  const cols = [
    { title: 'Төслийн нэр & Дүүрэг', w: 230 },
    { title: 'Харьцуулах үнэ', w: 135 },
    { title: 'Худалдах интервал', w: 155 },
    { title: 'Үндсэн үнэ', w: 120 },
    { title: 'Түрээс (1 м²)', w: 165 },
    { title: 'Дүүргэлт %', w: 115 },
    { title: 'Үлдэгдэл (Худ/Түр)', w: 165 },
    { title: 'Төлбөрийн нөхцөл & Зээл', w: 425 },
    { title: 'Утас & Зар', w: tableW - 1510 },
  ];

  // Table Header
  drawRoundedRect(ctx1, pad, y, tableW, 42, 8, '#1E293B');
  let cx = pad + 14;
  ctx1.fillStyle = '#F8FAFC';
  ctx1.font = '700 13px "Public Sans", sans-serif';
  cols.forEach((col) => {
    ctx1.fillText(col.title, cx, y + 26);
    cx += col.w;
  });
  y += 46;

  // Table Rows
  const rowH = 92;
  towers.slice(0, 9).forEach((tower, idx) => {
    const isMinister = tower.id === 'minister-tower';
    const rowBg = isMinister ? '#FFFBEB' : idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    const rowBorder = isMinister ? '#FCD34D' : '#E2E8F0';
    drawRoundedRect(ctx1, pad, y, tableW, rowH, 8, rowBg, rowBorder);

    let rx = pad + 14;
    const textY = y + 26;

    // Col 1: Tower Name & District
    ctx1.fillStyle = '#0F172A';
    ctx1.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx1.fillText(tower.name, rx, textY);
    ctx1.fillStyle = '#475569';
    ctx1.font = '500 12px "Public Sans", sans-serif';
    ctx1.fillText(`${tower.district} · ${tower.khoroo}`, rx, textY + 20);
    ctx1.fillStyle = '#64748B';
    ctx1.font = '500 11px "Public Sans", sans-serif';
    ctx1.fillText(`Зэрэглэл: ${tower.grade} (${tower.completionYear})`, rx, textY + 38);
    rx += cols[0].w;

    // Col 2: Comparison Price
    ctx1.fillStyle = isMinister ? '#B45309' : '#0F172A';
    ctx1.font = '700 16px "JetBrains Mono", monospace';
    ctx1.fillText(`${tower.comparisonPriceMlnMnt.toFixed(1)} сая ₮`, rx, textY + 6);
    ctx1.fillStyle = '#64748B';
    ctx1.font = '500 11px "Public Sans", sans-serif';
    ctx1.fillText('1 м.кв жишиг', rx, textY + 26);
    rx += cols[1].w;

    // Col 3: Sale Price Interval
    ctx1.fillStyle = '#1D4ED8';
    ctx1.font = '700 15px "JetBrains Mono", monospace';
    ctx1.fillText(
      `${tower.salePriceMinMlnMnt.toFixed(1)} – ${tower.salePriceMaxMlnMnt.toFixed(1)} сая`,
      rx,
      textY + 6
    );
    ctx1.fillStyle = '#64748B';
    ctx1.font = '500 11px "Public Sans", sans-serif';
    ctx1.fillText('Худалдах интервал', rx, textY + 26);
    rx += cols[2].w;

    // Col 4: Base Asking Price
    ctx1.fillStyle = '#334155';
    ctx1.font = '600 14px "JetBrains Mono", monospace';
    ctx1.fillText(`${tower.baseAskingPriceMlnMnt.toFixed(1)} сая-аас`, rx, textY + 6);
    rx += cols[3].w;

    // Col 5: Lease Price
    ctx1.fillStyle = '#047857';
    ctx1.font = '700 14px "JetBrains Mono", monospace';
    ctx1.fillText(`${tower.leaseAvgPriceMnt.toLocaleString()} ₮/м²`, rx, textY + 4);
    ctx1.fillStyle = '#475569';
    ctx1.font = '500 11px "JetBrains Mono", monospace';
    ctx1.fillText(
      `${tower.leasePriceMinMnt.toLocaleString()}–${tower.leasePriceMaxMnt.toLocaleString()} ₮`,
      rx,
      textY + 24
    );
    ctx1.fillStyle = '#64748B';
    ctx1.font = '500 11px "Public Sans", sans-serif';
    ctx1.fillText(
      `Менежмент: ${tower.paymentTerms.managementFeeMntPerSqm.toLocaleString()} ₮`,
      rx,
      textY + 42
    );
    rx += cols[4].w;

    // Col 6: Occupancy %
    ctx1.fillStyle = '#0F172A';
    ctx1.font = '700 14px "JetBrains Mono", monospace';
    ctx1.fillText(
      `${tower.inventory.occupancyRateMinPct}%–${tower.inventory.occupancyRateMaxPct}%`,
      rx,
      textY + 6
    );
    ctx1.fillStyle = '#64748B';
    ctx1.font = '500 11px "Public Sans", sans-serif';
    ctx1.fillText(`Дундаж: ${tower.inventory.occupancyRateAvgPct}%`, rx, textY + 26);
    rx += cols[5].w;

    // Col 7: Remaining Sale & Lease Area
    ctx1.fillStyle = '#1E40AF';
    ctx1.font = '700 13px "JetBrains Mono", monospace';
    ctx1.fillText(
      `Худ: ${tower.inventory.remainingSaleAreaSqm.toLocaleString()} м²`,
      rx,
      textY + 4
    );
    ctx1.fillStyle = '#065F46';
    ctx1.fillText(
      `Түр: ${tower.inventory.remainingLeaseAreaSqm.toLocaleString()} м²`,
      rx,
      textY + 24
    );
    ctx1.fillStyle = '#64748B';
    ctx1.font = '500 11px "Public Sans", sans-serif';
    ctx1.fillText(`${tower.inventory.remainingUnitsCount} нэгж сул`, rx, textY + 42);
    rx += cols[6].w;

    // Col 8: Payment Terms & Detailed Note
    ctx1.fillStyle = '#1E293B';
    ctx1.font = '500 12px "Public Sans", sans-serif';
    wrapText(ctx1, tower.detailedDescription, rx, textY - 2, cols[7].w - 16, 17, 3);
    ctx1.fillStyle = '#0F172A';
    ctx1.font = '600 11px "Public Sans", sans-serif';
    ctx1.fillText(
      `Зээл: ${tower.paymentTerms.bankInterestMonthly} · ${
        tower.paymentTerms.installmentAvailable ? 'Хуваан төлөлттэй' : 'Бэлэн/Банк'
      }`,
      rx,
      y + rowH - 12
    );
    rx += cols[7].w;

    // Col 9: Verified Phone & Exact Ad Code
    ctx1.fillStyle = '#0F172A';
    ctx1.font = '700 13px "JetBrains Mono", monospace';
    ctx1.fillText(tower.contacts[0]?.phone || '', rx, textY + 4);
    if (tower.contacts[1]?.phone) {
      ctx1.fillText(tower.contacts[1].phone, rx, textY + 22);
    }
    ctx1.fillStyle = '#2563EB';
    ctx1.font = '600 11px "JetBrains Mono", monospace';
    ctx1.fillText(
      `Зар ${tower.exactSaleAdCode || ''} / ${tower.exactLeaseAdCode || ''}`,
      rx,
      textY + 42
    );

    y += rowH + 6;
  });

  // Footer Page 1
  ctx1.fillStyle = '#64748B';
  ctx1.font = '500 12px "Public Sans", sans-serif';
  ctx1.fillText(
    'Эх сурвалж: UB Office Intel · Unegui.mn болон Төслүүдийн албан ёсны борлуулалтын алба · Хуудас 1 / 2',
    pad,
    H - 18
  );

  // =========================================================================
  // PAGE 2: VERIFIED LISTINGS TABLE (ОФФИСЫН ТАЛБАЙ vs ҮЙЛЧИЛГЭЭНИЙ ТАЛБАЙ)
  // =========================================================================
  const canvas2 = document.createElement('canvas');
  canvas2.width = W;
  canvas2.height = H;
  const ctx2 = canvas2.getContext('2d')!;

  ctx2.fillStyle = '#F8FAFC';
  ctx2.fillRect(0, 0, W, H);

  // Header Banner Page 2
  drawRoundedRect(ctx2, pad, 36, W - pad * 2, 108, 16, '#0F172A');
  ctx2.fillStyle = '#FBBF24';
  ctx2.font = '600 14px "Public Sans", sans-serif';
  ctx2.fillText(
    `ШАЛГАГДСАН ЗАРЫН ЖАГСААЛТ & УТАСНЫ ДУГААР · НИЙТ ОФФИС ДУНДАЖ ҮНЭ ХОТЫН ТӨВД: ${downtownAvgSaleMln.toFixed(2)} САЯ ₮/М²`,
    pad + 26,
    70
  );
  ctx2.fillStyle = '#FFFFFF';
  ctx2.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx2.fillText(
    '02. Идэвхтэй Зарын Сан («Оффисын талбай» болон «Үйлчилгээний талбай» тусдаа өнгөөр ялгасан)',
    pad + 26,
    106
  );

  // Legend badges on Page 2 header right
  drawRoundedRect(ctx2, W - pad - 420, 62, 185, 44, 8, '#0284C7');
  ctx2.fillStyle = '#FFFFFF';
  ctx2.font = '700 13px "Public Sans", sans-serif';
  ctx2.fillText('Оффисын талбай', W - pad - 395, 89);

  drawRoundedRect(ctx2, W - pad - 220, 62, 195, 44, 8, '#D97706');
  ctx2.fillStyle = '#FFFFFF';
  ctx2.font = '700 13px "Public Sans", sans-serif';
  ctx2.fillText('Үйлчилгээний талбай', W - pad - 198, 89);

  let y2 = 168;
  const lCols = [
    { title: 'Төсөл & Дүүрэг', w: 195 },
    { title: 'Талбайн төрөл', w: 175 },
    { title: 'Ангилал', w: 105 },
    { title: 'Зарын гарчиг & Unegui.mn код', w: 430 },
    { title: 'Талбай', w: 105 },
    { title: '1 м.кв үнэ', w: 145 },
    { title: 'Нийт үнэ', w: 155 },
    { title: 'Төлбөрийн нөхцөл', w: 215 },
    { title: 'Баталгаажсан утас', w: tableW - 1525 },
  ];

  drawRoundedRect(ctx2, pad, y2, tableW, 40, 8, '#1E293B');
  let lcx = pad + 14;
  ctx2.fillStyle = '#F8FAFC';
  ctx2.font = '700 13px "Public Sans", sans-serif';
  lCols.forEach((col) => {
    ctx2.fillText(col.title, lcx, y2 + 25);
    lcx += col.w;
  });
  y2 += 46;

  const lRowH = 58;
  listings.slice(0, 16).forEach((item, idx) => {
    const spaceType = item.spaceType || 'Оффисын талбай';
    const isService = spaceType === 'Үйлчилгээний талбай';
    const rowBg = isService ? '#FFFBEB' : idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    const rowStroke = isService ? '#F59E0B' : '#E2E8F0';

    drawRoundedRect(ctx2, pad, y2, tableW, lRowH, 6, rowBg, rowStroke);

    let lx = pad + 14;
    const ty = y2 + 23;

    // Col 1: Tower
    ctx2.fillStyle = '#0F172A';
    ctx2.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx2.fillText(item.towerName, lx, ty);
    ctx2.fillStyle = '#64748B';
    ctx2.font = '500 11px "Public Sans", sans-serif';
    ctx2.fillText(`${item.district} · ${item.floor}`, lx, ty + 19);
    lx += lCols[0].w;

    // Col 2: Space Type Badge (Distinct Color!)
    if (isService) {
      drawRoundedRect(ctx2, lx, y2 + 12, 152, 32, 6, '#D97706');
      ctx2.fillStyle = '#FFFFFF';
      ctx2.font = '700 12px "Public Sans", sans-serif';
      ctx2.fillText('Үйлчилгээний талбай', lx + 10, y2 + 32);
    } else {
      drawRoundedRect(ctx2, lx, y2 + 12, 138, 32, 6, '#E0F2FE', '#7DD3FC');
      ctx2.fillStyle = '#0369A1';
      ctx2.font = '700 12px "Public Sans", sans-serif';
      ctx2.fillText('Оффисын талбай', lx + 12, y2 + 32);
    }
    lx += lCols[1].w;

    // Col 3: Transaction Type
    ctx2.fillStyle = item.transactionType === 'Худалдах' ? '#1D4ED8' : '#047857';
    ctx2.font = '700 13px "Public Sans", sans-serif';
    ctx2.fillText(item.transactionType, lx, ty + 8);
    lx += lCols[2].w;

    // Col 4: Title & Unegui ID
    ctx2.fillStyle = '#0F172A';
    ctx2.font = '600 12px "Public Sans", sans-serif';
    wrapText(ctx2, item.title, lx, ty, lCols[3].w - 14, 16, 2);
    lx += lCols[3].w;

    // Col 5: Area
    ctx2.fillStyle = '#0F172A';
    ctx2.font = '700 13px "JetBrains Mono", monospace';
    ctx2.fillText(`${item.areaSqm} м²`, lx, ty + 8);
    lx += lCols[4].w;

    // Col 6: Price per sqm
    ctx2.fillStyle = '#0F172A';
    ctx2.font = '700 13px "JetBrains Mono", monospace';
    ctx2.fillText(
      item.transactionType === 'Худалдах'
        ? `${(item.pricePerSqmMnt / 1_000_000).toFixed(2)} сая ₮`
        : `${item.pricePerSqmMnt.toLocaleString()} ₮`,
      lx,
      ty + 8
    );
    lx += lCols[5].w;

    // Col 7: Total price
    ctx2.fillStyle = '#334155';
    ctx2.font = '600 12px "JetBrains Mono", monospace';
    ctx2.fillText(
      item.transactionType === 'Худалдах'
        ? `${(item.totalPriceMnt / 1_000_000).toFixed(1)} сая ₮`
        : `${(item.totalPriceMnt / 1_000_000).toFixed(2)} сая/сар`,
      lx,
      ty + 8
    );
    lx += lCols[6].w;

    // Col 8: Payment condition short
    ctx2.fillStyle = '#475569';
    ctx2.font = '500 11px "Public Sans", sans-serif';
    wrapText(ctx2, item.paymentConditionSummary, lx, ty, lCols[7].w - 12, 15, 2);
    lx += lCols[7].w;

    // Col 9: Phone
    ctx2.fillStyle = '#0F172A';
    ctx2.font = '700 13px "JetBrains Mono", monospace';
    ctx2.fillText(item.contactPhone, lx, ty + 4);
    ctx2.fillStyle = '#059669';
    ctx2.font = '600 10px "Public Sans", sans-serif';
    ctx2.fillText(`Зар #${item.uneguiAdId}`, lx, ty + 21);

    y2 += lRowH + 4;
  });

  // Footer Page 2
  ctx2.fillStyle = '#64748B';
  ctx2.font = '500 12px "Public Sans", sans-serif';
  ctx2.fillText(
    'Эх сурвалж: UB Office Intel · Unegui.mn дээрх баталгаажсан зарууд болон утасны дугаарын тулгалт · Хуудас 2 / 2',
    pad,
    H - 18
  );

  const pdfBlob = canvasesToPdfBlob([canvas1, canvas2]);
  triggerBlobDownload(
    pdfBlob,
    `UB_Office_Market_Survey_${new Date().toISOString().slice(0, 10)}.pdf`
  );
}

/**
 * Generates and downloads a 1-page A4 Landscape PDF report for a specific daily snapshot date.
 */
export function downloadDailySnapshotPdfReport(snapshot: DailyMarketSnapshot) {
  const W = 1754;
  const H = 1240;
  const pad = 48;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, W, H);

  drawRoundedRect(ctx, pad, 36, W - pad * 2, 130, 16, '#0F172A');
  ctx.fillStyle = '#38BDF8';
  ctx.font = '600 14px "Public Sans", sans-serif';
  ctx.fillText(
    `ӨДӨР БҮРИЙН ТҮҮХЭН АРХИВ (PDF) · ОГНОО: ${snapshot.date} · ШИНЭЧЛЭГДСЭН: ${snapshot.syncedAt}`,
    pad + 26,
    72
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `${snapshot.date} өдрийн Оффисын Худалдах & Түрээслэх Үнийн Архивын Тайлан`,
    pad + 26,
    110
  );
  ctx.fillStyle = '#FBBF24';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText(
    `Дундаж худалдах үнэ: ${snapshot.avgSalePriceMlnMnt.toFixed(2)} сая ₮/м²  |  Дундаж түрээс: ${snapshot.avgLeasePriceMnt.toLocaleString()} ₮/м²  |  Худалдах үлдэгдэл: ${snapshot.totalRemainingSaleSqm.toLocaleString()} м²`,
    pad + 26,
    142
  );

  let y = 196;
  const tableW = W - pad * 2;
  const cols = [
    { title: 'Төслийн нэр', w: 240 },
    { title: 'Өдрийн тэмдэглэл', w: 280 },
    { title: 'Харьцуулалтын үнэ', w: 180 },
    { title: 'Худалдах интервал (сая ₮/м²)', w: 240 },
    { title: 'Дундаж түрээс (₮/м²)', w: 190 },
    { title: 'Дүүргэлтийн хувь', w: 160 },
    { title: 'Худалдах үлдэгдэл', w: 170 },
    { title: 'Түрээслэх сул', w: tableW - 1460 },
  ];

  drawRoundedRect(ctx, pad, y, tableW, 42, 8, '#1E293B');
  let cx = pad + 16;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 13px "Public Sans", sans-serif';
  cols.forEach((c) => {
    ctx.fillText(c.title, cx, y + 26);
    cx += c.w;
  });
  y += 48;

  const rowH = 68;
  snapshot.towerMetrics.forEach((tm, idx) => {
    const isMinister = tm.towerId === 'minister-tower';
    drawRoundedRect(
      ctx,
      pad,
      y,
      tableW,
      rowH,
      8,
      isMinister ? '#FFFBEB' : idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC',
      isMinister ? '#FCD34D' : '#E2E8F0'
    );

    let rx = pad + 16;
    const ty = y + 40;

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tm.towerName, rx, ty);
    rx += cols[0].w;

    ctx.fillStyle = '#475569';
    ctx.font = '500 12px "Public Sans", sans-serif';
    const noteText =
      tm.dailyChangeNote.length > 34
        ? `${tm.dailyChangeNote.slice(0, 32)}...`
        : tm.dailyChangeNote;
    ctx.fillText(noteText, rx, ty);
    rx += cols[1].w;

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.fillText(`${tm.comparisonPriceMlnMnt.toFixed(1)} сая ₮/м²`, rx, ty);
    rx += cols[2].w;

    ctx.fillStyle = '#1D4ED8';
    ctx.fillText(
      `${tm.salePriceMinMlnMnt.toFixed(1)} – ${tm.salePriceMaxMlnMnt.toFixed(1)} сая ₮`,
      rx,
      ty
    );
    rx += cols[3].w;

    ctx.fillStyle = '#047857';
    ctx.fillText(`${tm.leaseAvgPriceMnt.toLocaleString()} ₮/м²`, rx, ty);
    rx += cols[4].w;

    ctx.fillStyle = '#0F172A';
    ctx.fillText(`${tm.occupancyAvgPct}%`, rx, ty);
    rx += cols[5].w;

    ctx.fillStyle = '#1E40AF';
    ctx.fillText(`${tm.remainingSaleAreaSqm.toLocaleString()} м²`, rx, ty);
    rx += cols[6].w;

    ctx.fillStyle = '#065F46';
    ctx.fillText(`${tm.remainingLeaseAreaSqm.toLocaleString()} м²`, rx, ty);

    y += rowH + 6;
  });

  // Summary note box at bottom
  y += 14;
  drawRoundedRect(ctx, pad, y, tableW, 110, 12, '#EFF6FF', '#BFDBFE');
  ctx.fillStyle = '#1E3A8A';
  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${snapshot.date} өдрийн зах зээлийн тойм дүгнэлт:`, pad + 20, y + 30);
  ctx.fillStyle = '#1E293B';
  ctx.font = '500 13px "Public Sans", sans-serif';
  wrapText(
    ctx,
    snapshot.summaryText.replace(/\n+/g, ' '),
    pad + 20,
    y + 56,
    tableW - 40,
    22,
    2
  );

  const pdfBlob = canvasesToPdfBlob([canvas]);
  triggerBlobDownload(pdfBlob, `UB_Office_Daily_Archive_${snapshot.date}.pdf`);
}

export interface GenericPdfRow {
  location: string;
  category: string;
  title: string;
  price: string;
  payment: string;
  phone: string;
}

export function downloadGenericSectorPdfReport(params: {
  reportTitle: string;
  subtitle: string;
  filePrefix: string;
  rows: GenericPdfRow[];
}) {
  const { reportTitle, subtitle, filePrefix, rows } = params;
  const W = 1754;
  const H = 1240;
  const pad = 48;
  const tableW = W - pad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, W, H);

  drawRoundedRect(ctx, pad, 36, tableW, 120, 16, '#0F172A');
  ctx.fillStyle = '#FBBF24';
  ctx.font = '600 14px "Public Sans", sans-serif';
  ctx.fillText(subtitle.toUpperCase(), pad + 26, 72);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(reportTitle, pad + 26, 112);

  let y = 184;
  const cols = [
    { title: 'Дүүрэг & Хороо', w: 230 },
    { title: 'Ангилал & Төрөл', w: 185 },
    { title: 'Зарын гарчиг & Мэдээлэл', w: 465 },
    { title: 'Үнэ / Үнэлгээ', w: 210 },
    { title: 'Төлбөрийн нөхцөл', w: 350 },
    { title: 'Баталгаажсан утас', w: tableW - 1440 },
  ];

  drawRoundedRect(ctx, pad, y, tableW, 42, 8, '#1E293B');
  let cx = pad + 14;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 13px "Public Sans", sans-serif';
  cols.forEach((c) => {
    ctx.fillText(c.title, cx, y + 26);
    cx += c.w;
  });
  y += 48;

  const rowH = 60;
  rows.slice(0, 15).forEach((row, idx) => {
    drawRoundedRect(
      ctx,
      pad,
      y,
      tableW,
      rowH,
      6,
      idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC',
      '#E2E8F0'
    );

    let rx = pad + 14;
    const ty = y + 24;

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 13px "Public Sans", sans-serif';
    wrapText(ctx, row.location, rx, ty, cols[0].w - 14, 17, 2);
    rx += cols[0].w;

    ctx.fillStyle = '#1D4ED8';
    ctx.font = '700 12px "Public Sans", sans-serif';
    wrapText(ctx, row.category, rx, ty, cols[1].w - 14, 17, 2);
    rx += cols[1].w;

    ctx.fillStyle = '#0F172A';
    ctx.font = '600 12px "Public Sans", sans-serif';
    wrapText(ctx, row.title, rx, ty, cols[2].w - 14, 17, 2);
    rx += cols[2].w;

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    wrapText(ctx, row.price, rx, ty, cols[3].w - 14, 17, 2);
    rx += cols[3].w;

    ctx.fillStyle = '#334155';
    ctx.font = '500 12px "Public Sans", sans-serif';
    wrapText(ctx, row.payment, rx, ty, cols[4].w - 14, 17, 2);
    rx += cols[4].w;

    ctx.fillStyle = '#047857';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(row.phone, rx, ty + 8);

    y += rowH + 6;
  });

  ctx.fillStyle = '#64748B';
  ctx.font = '500 12px "Public Sans", sans-serif';
  ctx.fillText(
    `Нийт: ${rows.length} зар · Огноо: ${new Date().toISOString().slice(0, 10)}`,
    pad,
    H - 18
  );

  const pdfBlob = canvasesToPdfBlob([canvas]);
  triggerBlobDownload(pdfBlob, `${filePrefix}_${new Date().toISOString().slice(0, 10)}.pdf`);
}


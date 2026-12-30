import { formatInr, getMethodLabel } from './payment';
import { POSTER_SRC, type ConfirmedTicket, type PaymentMethod } from './types';

export interface PrintablePassData {
  referenceId: string;
  movieTitle: string;
  subtitle?: string;
  posterUrl?: string;
  certification?: string;
  language?: string;
  format?: string;
  theaterName: string;
  theaterAddress?: string;
  screenLabel?: string;
  soundLabel?: string;
  showDateLabel: string;
  showTimeLabel: string;
  seatIds: string[];
  seatTierSummary?: string;
  totalAmountInr: number;
  paymentMethod: PaymentMethod;
  paymentDetail: string;
}

export function ticketToPassData(ticket: ConfirmedTicket): PrintablePassData {
  return {
    referenceId: ticket.referenceId,
    movieTitle: ticket.movieTitle,
    posterUrl: POSTER_SRC[ticket.posterKey] ?? POSTER_SRC.deccan_epic,
    certification: ticket.certification,
    language: ticket.language,
    format: ticket.format,
    theaterName: ticket.theaterName,
    theaterAddress: ticket.theaterAddress,
    screenLabel: ticket.screenLabel,
    soundLabel: ticket.soundLabel,
    showDateLabel: ticket.showDateLabel,
    showTimeLabel: ticket.showTimeLabel,
    seatIds: ticket.seatIds,
    seatTierSummary: ticket.seatTierSummary,
    totalAmountInr: ticket.totalAmountInr,
    paymentMethod: ticket.paymentMethod,
    paymentDetail: ticket.paymentDetail,
  };
}

export function getPassFilename(referenceId: string): string {
  const safe = referenceId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `MoviePay-${safe || 'ticket'}.png`;
}

export function getBarcodePattern(seed: string, count = 44): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const widths: number[] = [];
  for (let i = 0; i < count; i++) {
    hash = Math.imul(hash ^ (hash >>> 13), 2246822507) >>> 0;
    widths.push(hash % 3 === 0 ? 4 : hash % 2 === 0 ? 2 : 1);
  }
  return widths;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

export async function downloadTicketPassPng(pass: PrintablePassData): Promise<void> {
  const width = 920;
  const height = 560;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Outer light backdrop
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, 0, width, height);

  // Main ticket card
  const cardX = 32;
  const cardY = 28;
  const cardW = width - 64;
  const cardH = height - 56;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.fill();
  ctx.restore();

  // Clip inner card
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.clip();

  // Header strip
  ctx.fillStyle = '#0B0E13';
  ctx.fillRect(cardX, cardY, cardW, 78);

  // Brand icon + title
  const logoImg = await loadImage('/icons/app-icon.png');
  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, cardX + 26, cardY + 17, 44, 44, 10);
    ctx.clip();
    ctx.drawImage(logoImg, cardX + 26, cardY + 17, 44, 44);
    ctx.restore();
  }

  ctx.font = '800 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('Movie', cardX + 84, cardY + 42);
  const movieW = ctx.measureText('Movie ').width;
  ctx.fillStyle = '#FBBF24';
  ctx.fillText('Pay', cardX + 84 + movieW, cardY + 42);

  ctx.font = '500 12px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('CONFIRMED MOVIE TICKET PASS', cardX + 84, cardY + 60);

  // Green Confirmed badge
  ctx.fillStyle = '#059669';
  drawRoundedRect(ctx, cardX + cardW - 186, cardY + 23, 158, 32, 8);
  ctx.fill();
  ctx.font = '700 12px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText('✓ CONFIRMED PASS', cardX + cardW - 107, cardY + 43);
  ctx.textAlign = 'left';

  // Poster thumbnail (left column)
  const posterX = cardX + 30;
  const posterY = cardY + 106;
  const posterW = 152;
  const posterH = 228;

  if (pass.posterUrl) {
    const posterImg = await loadImage(pass.posterUrl);
    if (posterImg) {
      ctx.save();
      drawRoundedRect(ctx, posterX, posterY, posterW, posterH, 14);
      ctx.clip();
      // Cover-crop poster
      const imgAspect = posterImg.width / posterImg.height;
      const boxAspect = posterW / posterH;
      let sx = 0;
      let sy = 0;
      let sw = posterImg.width;
      let sh = posterImg.height;
      if (imgAspect > boxAspect) {
        sw = posterImg.height * boxAspect;
        sx = (posterImg.width - sw) / 2;
      } else {
        sh = posterImg.width / boxAspect;
        sy = (posterImg.height - sh) / 2;
      }
      ctx.drawImage(posterImg, sx, sy, sw, sh, posterX, posterY, posterW, posterH);
      ctx.restore();
    } else {
      ctx.fillStyle = '#E2E8F0';
      drawRoundedRect(ctx, posterX, posterY, posterW, posterH, 14);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#0B0E13';
    drawRoundedRect(ctx, posterX, posterY, posterW, posterH, 14);
    ctx.fill();
    ctx.fillStyle = '#FBBF24';
    ctx.font = '800 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MP', posterX + posterW / 2, posterY + posterH / 2 + 8);
    ctx.textAlign = 'left';
  }

  // Right details column
  const infoX = posterX + posterW + 32;
  const infoW = cardX + cardW - infoX - 30;

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 28px "Plus Jakarta Sans", system-ui, sans-serif';
  const titleLines = wrapText(ctx, pass.movieTitle, infoW, 2);
  let y = posterY + 26;
  for (const line of titleLines) {
    ctx.fillText(line, infoX, y);
    y += 32;
  }

  const metaParts = [pass.language, pass.format, pass.certification].filter(Boolean);
  if (metaParts.length > 0) {
    ctx.font = '600 13px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = '#E11D48';
    ctx.fillText(metaParts.join('  •  '), infoX, y + 2);
    y += 28;
  } else {
    y += 10;
  }

  // Theater + Screen No.
  ctx.font = '700 16px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = '#0F172A';
  const theaterLines = wrapText(ctx, pass.theaterName, infoW, 1);
  ctx.fillText(theaterLines[0] ?? '', infoX, y + 10);
  y += 28;

  if (pass.screenLabel) {
    const screenText = pass.soundLabel
      ? `${pass.screenLabel.toUpperCase()}  •  ${pass.soundLabel}`
      : pass.screenLabel.toUpperCase();
    ctx.font = '700 12px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = '#0F766E';
    ctx.fillText(screenText, infoX, y);
    y += 18;
  }

  if (pass.theaterAddress) {
    ctx.font = '400 12px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = '#64748B';
    const addrLines = wrapText(ctx, pass.theaterAddress, infoW, 1);
    for (const line of addrLines) {
      ctx.fillText(line, infoX, y);
      y += 16;
    }
  }

  // Key metadata boxes
  const gridY = posterY + posterH - 68;
  const colW = infoW / 2;

  ctx.fillStyle = '#64748B';
  ctx.font = '600 11px "DM Sans", system-ui, sans-serif';
  ctx.fillText('SHOW DATE & TIME', infoX, gridY);
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 16px "DM Sans", system-ui, sans-serif';
  ctx.fillText(`${pass.showDateLabel} · ${pass.showTimeLabel}`, infoX, gridY + 22);

  ctx.fillStyle = '#64748B';
  ctx.font = '600 11px "DM Sans", system-ui, sans-serif';
  ctx.fillText(pass.seatIds.length > 0 ? `SEATS (${pass.seatIds.length})` : 'ADMISSION', infoX + colW + 10, gridY);
  ctx.fillStyle = '#E11D48';
  ctx.font = '700 16px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillText(
    pass.seatIds.length > 0 ? pass.seatIds.join(', ') : 'Box Office Counter',
    infoX + colW + 10,
    gridY + 22,
  );
  if (pass.seatTierSummary) {
    ctx.fillStyle = '#475569';
    ctx.font = '500 11px "DM Sans", system-ui, sans-serif';
    const tierLines = wrapText(ctx, pass.seatTierSummary, colW - 12, 1);
    ctx.fillText(tierLines[0] ?? '', infoX + colW + 10, gridY + 38);
  }

  // Dashed tear line
  const tearY = cardY + cardH - 126;
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + 22, tearY);
  ctx.lineTo(cardX + cardW - 22, tearY);
  ctx.stroke();
  ctx.restore();

  // Bottom stub
  const stubY = tearY + 34;

  ctx.fillStyle = '#64748B';
  ctx.font = '600 11px "DM Sans", system-ui, sans-serif';
  ctx.fillText('BOOKING ID', cardX + 32, stubY);
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 18px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillText(pass.referenceId, cardX + 32, stubY + 24);

  ctx.fillStyle = '#64748B';
  ctx.font = '600 11px "DM Sans", system-ui, sans-serif';
  ctx.fillText('PAID VIA', cardX + 235, stubY);
  ctx.fillStyle = '#0F172A';
  ctx.font = '600 15px "DM Sans", system-ui, sans-serif';
  ctx.fillText(
    `${getMethodLabel(pass.paymentMethod)} · ${pass.paymentDetail}`,
    cardX + 235,
    stubY + 24,
  );

  ctx.fillStyle = '#64748B';
  ctx.font = '600 11px "DM Sans", system-ui, sans-serif';
  ctx.fillText('AMOUNT PAID', cardX + 490, stubY);
  ctx.fillStyle = '#059669';
  ctx.font = '800 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(formatInr(pass.totalAmountInr), cardX + 490, stubY + 26);

  // Decorative barcode on right side
  const pattern = getBarcodePattern(pass.referenceId, 42);
  let barX = cardX + cardW - 186;
  const barY = tearY + 24;
  ctx.fillStyle = '#0F172A';
  for (let i = 0; i < pattern.length; i++) {
    const bw = pattern[i];
    if (i % 2 === 0 && barX + bw < cardX + cardW - 26) {
      ctx.fillRect(barX, barY, bw, 56);
    }
    barX += bw + 1.5;
  }
  ctx.font = '500 10px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillStyle = '#64748B';
  ctx.textAlign = 'center';
  ctx.fillText('SHOW AT ENTRANCE', cardX + cardW - 106, barY + 72);
  ctx.textAlign = 'left';

  ctx.restore();

  // Notches on tear line
  ctx.fillStyle = '#F1F5F9';
  ctx.beginPath();
  ctx.arc(cardX, tearY, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cardX + cardW, tearY, 14, 0, Math.PI * 2);
  ctx.fill();

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = getPassFilename(pass.referenceId);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

import { jsPDF } from 'jspdf';
import logoPng from '../assets/logo.png';
import idBack from '../assets/ID_Back.png';
import { resolveFileUrl } from './fileUrl';
import { loadImage, imageToDataURL } from './imageUtils';

/**
 * Converts a black-line / white-fill transparent PNG (logo.png) into
 * crisp pure-white line-art on a fully transparent background so it renders
 * cleanly over the red ribbon at full print resolution.
 */
function logoToWhiteLineArtDataURL(img) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a === 0) continue;
    // Perceived luminance (0 = black line, 255 = white fill)
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const lineAlpha = Math.round(a * (1 - lum / 255));
    data[i] = 255;
    data[i + 1] = 255;
    data[i + 2] = 255;
    data[i + 3] = lineAlpha;
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}

/**
 * Downloads a two-page PDF ID card for the given member.
 * Page 1: crisp vector front layout (cream top + red ribbon with white line-art logo
 *         + English title, bottom red band with member details + QR code).
 * Page 2: back template (ID_Back.png) as-is.
 */
export async function downloadMemberIdCard(member) {
  if (!member) throw new Error('No member provided');

  const qrPath = member.qr_code || member.qrCode;
  if (!qrPath) throw new Error('Member has no QR code');

  const qrSrc = resolveFileUrl(qrPath);

  const [logoImg, backImg, qrImg] = await Promise.all([
    loadImage(logoPng),
    loadImage(idBack),
    loadImage(qrSrc),
  ]);

  const whiteLogoDataURL = logoToWhiteLineArtDataURL(logoImg);
  const backDataURL = imageToDataURL(backImg);
  const qrDataURL = imageToDataURL(qrImg);

  // Match ID_Back.png aspect ratio (160 mm × 107.3 mm)
  const PAGE_W = 160;
  const PAGE_H = Math.round((backImg.naturalHeight / backImg.naturalWidth) * PAGE_W * 10) / 10;
  const HALF_H = PAGE_H * 0.5;

  const pdf = new jsPDF({
    orientation: PAGE_W >= PAGE_H ? 'landscape' : 'portrait',
    unit: 'mm',
    format: [PAGE_W, PAGE_H],
  });

  // ── Page 1: Vector Front ───────────────────────────────────────────────────
  // Top half: warm cream (#fdfbe4)
  pdf.setFillColor(253, 251, 228);
  pdf.rect(0, 0, PAGE_W, HALF_H, 'F');

  // Left red ribbon (#cc1414)
  const ribbonX = 11;
  const ribbonW = 33;
  const ribbonH = HALF_H - 5.5;
  pdf.setFillColor(204, 20, 20);
  pdf.rect(ribbonX, 0, ribbonW, ribbonH, 'F');

  // High-res white line-art logo centered near bottom of ribbon
  const logoMaxW = ribbonW - 4.4;
  const logoH = Math.min(30, logoMaxW * (logoImg.naturalHeight / logoImg.naturalWidth));
  const logoW = logoH * (logoImg.naturalWidth / logoImg.naturalHeight);
  const logoX = ribbonX + (ribbonW - logoW) / 2;
  const logoY = ribbonH - 3.2 - logoH;
  pdf.addImage(whiteLogoDataURL, 'PNG', logoX, logoY, logoW, logoH, undefined, 'FAST');

  // English organization heading (#cc1414) in ALL CAPS aligned beside the ribbon
  const titleX = ribbonX + ribbonW + 6;
  const titleMaxW = PAGE_W - titleX - 6;
  const titleBaseY = ribbonH - 2;
  pdf.setTextColor(204, 20, 20);
  pdf.setFont('helvetica', 'bold');

  pdf.setFontSize(13);
  pdf.text('RAJAPALAYAM.', titleX, titleBaseY);

  // Fit main fund title on a single line cleanly
  let mainSize = 14.5;
  pdf.setFontSize(mainSize);
  const mainTitle = "RAJU'S MAHUMAI COMMON FUND";
  while (mainSize > 10 && pdf.getTextWidth(mainTitle) > titleMaxW) {
    mainSize -= 0.5;
    pdf.setFontSize(mainSize);
  }
  pdf.text(mainTitle, titleX, titleBaseY - 7.2);

  pdf.setFontSize(15);
  pdf.text('PALAYAPALAYAM', titleX, titleBaseY - 14.6);

  // Bottom half: solid red band (#d62323)
  pdf.setFillColor(214, 35, 35);
  pdf.rect(0, HALF_H, PAGE_W, PAGE_H - HALF_H, 'F');

  // White rounded QR code box on right with 3.5 mm bottom & right margins (1 mm top)
  const qrBoxTopMargin = 1;
  const qrBoxEdgeMargin = 3.5;
  const qrBoxSize = (PAGE_H - HALF_H) - qrBoxTopMargin - qrBoxEdgeMargin;
  const qrPad = 1;
  const qrBoxX = PAGE_W - qrBoxEdgeMargin - qrBoxSize;
  const qrBoxY = HALF_H + qrBoxTopMargin;
  pdf.setFillColor(255, 255, 255);
  pdf.roundedRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 2, 2, 'F');
  pdf.addImage(
    qrDataURL,
    'PNG',
    qrBoxX + qrPad,
    qrBoxY + qrPad,
    qrBoxSize - qrPad * 2,
    qrBoxSize - qrPad * 2,
    undefined,
    'FAST'
  );

  // Member Name + Member ID on left (white vector text)
  const memberName = member.name || member.memberName || '';
  const memberId = String(member.member_id || member.memberId || '');
  const fontSize = 12;
  const lineGap = 8;
  const ptToMm = 0.352;
  const lineH = fontSize * ptToMm;
  const blockH = lineH + lineGap + lineH;
  const line1Y = HALF_H + ((PAGE_H - HALF_H) - blockH) / 2 + lineH;
  const line2Y = line1Y + lineGap;
  const textX = 8;
  const maxTextW = qrBoxX - textX - 6;

  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(fontSize);

  pdf.setFont('helvetica', 'bold');
  pdf.text('Member ID : ', textX, line1Y);
  const labelIdW = pdf.getTextWidth('Member ID : ');
  pdf.text(memberId, textX + labelIdW, line1Y, { maxWidth: maxTextW - labelIdW });

  pdf.text('Member Name : ', textX, line2Y);
  const labelNameW = pdf.getTextWidth('Member Name : ');
  pdf.text(memberName, textX + labelNameW, line2Y, { maxWidth: maxTextW - labelNameW });

  // ── Page 2: Back (Existing ID_Back.png) ────────────────────────────────────
  pdf.addPage([PAGE_W, PAGE_H], PAGE_W >= PAGE_H ? 'landscape' : 'portrait');
  pdf.addImage(backDataURL, 'PNG', 0, 0, PAGE_W, PAGE_H, undefined, 'FAST');

  const safeName = memberName.replace(/[^a-zA-Z0-9 _-]/g, '').trim().replace(/\s+/g, '_');
  pdf.save(`${safeName || 'Member'}_ID_Card.pdf`);
}

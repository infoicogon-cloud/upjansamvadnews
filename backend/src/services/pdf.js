import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readImageForPdf } from '../utils/storage.js';
import { env } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO = fs.readFileSync(path.join(__dirname, '../../assets/logo.png'));

const RED = '#BB0000';
const DEEP_RED = '#8E0000';
const GOLD = '#FDC800';
const AMBER = '#EE9300';
const INK = '#1C1C1C';
const BLUE = '#1D4E9E';
const GREY = '#5B5B5B';

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

function toBuffer(doc) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

const verifyUrl = (reporterId) => `${env.SITE_URL}/verify/${encodeURIComponent(reporterId || '')}`;

/** Builds the snapshot stored with each issued document so any version can be re-rendered later. */
export function buildSnapshot(user, settings, extra = {}) {
  const r = user.reporter || {};
  return {
    name: user.name,
    fatherName: r.fatherName,
    address: r.address,
    district: r.district,
    area: r.area,
    designation: r.designation || 'Reporter',
    reporterId: r.reporterId,
    mobile: r.showMobileOnCard === false ? '' : user.mobile,
    photo: r.photo,
    joiningDate: r.joiningDate || r.approvedAt || new Date(),
    validUpto: r.validUpto,
    org: {
      name: settings.siteName,
      regNo: settings.regNo,
      address: settings.address,
      phone: settings.phone,
      email: settings.email,
      website: env.SITE_URL.replace(/^https?:\/\//, ''),
      social: settings.social?.toObject ? settings.social.toObject() : settings.social,
      footerLine: settings.idCard?.footerLine,
    },
    signatory: {
      name: settings.letter?.signatoryName || settings.idCard?.signatoryName,
      designation: settings.letter?.signatoryDesignation || settings.idCard?.signatoryDesignation,
      cardName: settings.idCard?.signatoryName,
      cardDesignation: settings.idCard?.signatoryDesignation,
      signatureImage: settings.idCard?.signatureImage,
      stampImage: settings.idCard?.stampImage,
      letterSignatureImage: settings.letter?.signatureImage || settings.idCard?.signatureImage,
      letterStampImage: settings.letter?.stampImage || settings.idCard?.stampImage,
    },
    letter: { subject: settings.letter?.subject, body: settings.letter?.body, terms: settings.letter?.terms },
    issuedOn: new Date(),
    ...extra,
  };
}

// ---------------------------------------------------------------------------------------------- ID CARD
export async function renderIdCard(s) {
  const W = 153; // 54 mm
  const H = 243; // 85.6 mm  (CR80 portrait)
  const doc = new PDFDocument({ size: [W, H], margin: 0, info: { Title: `ID Card - ${s.name}`, Author: s.org?.name } });
  const [photo, sign, stamp] = await Promise.all([readImageForPdf(s.photo), readImageForPdf(s.signatory?.signatureImage), readImageForPdf(s.signatory?.stampImage)]);
  const qr = await QRCode.toBuffer(verifyUrl(s.reporterId), { margin: 0, width: 220, color: { dark: INK, light: '#FFFFFF' } });

  // ---------------- FRONT
  doc.rect(0, 0, W, H).fill('#FFFFFF');
  // MEDIA header with blue edges
  doc.rect(0, 0, W, 4).fill(BLUE);
  doc.polygon([0, 4], [16, 4], [0, 30]).fill(BLUE);
  doc.polygon([W, 4], [W - 16, 4], [W, 30]).fill(BLUE);
  doc.fillColor(RED).font('Helvetica-Bold').fontSize(23).text('MEDIA', 0, 7, { width: W, align: 'center', characterSpacing: 2 });
  // Reg / card number strip
  doc.rect(0, 33, W, 12).fill(GOLD);
  doc.fillColor(DEEP_RED).font('Helvetica-Bold').fontSize(5.6)
    .text(`Reg. No.: ${s.org?.regNo || ''}`, 5, 36.5, { width: W / 2, lineBreak: false })
    .text(`I-Card No.: ${s.cardNo || ''}`, W / 2, 36.5, { width: W / 2 - 5, align: 'right', lineBreak: false });
  // Red band with logo
  doc.rect(0, 45, W, 50).fill(RED);
  doc.image(LOGO, (W - 122) / 2, 46, { width: 122 });
  doc.rect(0, 95, W, 2).fill(AMBER);
  // Photo
  const pw = 66; const ph = 78; const px = (W - pw) / 2; const py = 103;
  doc.rect(px - 2, py - 2, pw + 4, ph + 4).fill('#E9E9E9');
  if (photo) doc.image(photo, px, py, { cover: [pw, ph], align: 'center', valign: 'center' });
  else doc.rect(px, py, pw, ph).fill('#CCCCCC');
  if (stamp) doc.image(stamp, px + pw - 14, py + ph - 26, { fit: [34, 34] });
  if (sign) doc.image(sign, px + pw - 8, py + ph - 16, { fit: [30, 14] });
  // Name / designation
  doc.fillColor(RED).font('Helvetica-Bold').fontSize(s.name?.length > 20 ? 9 : 10.5).text(String(s.name || '').toUpperCase(), 4, 187, { width: W - 8, align: 'center', lineBreak: false, ellipsis: true });
  doc.fillColor(BLUE).font('Helvetica-Bold').fontSize(8.5).text(s.designation || 'Reporter', 4, 200, { width: W - 8, align: 'center', lineBreak: false });
  doc.fillColor(GREY).font('Helvetica').fontSize(5.8).text(`ID: ${s.reporterId || '-'}   |   ${s.district || ''}`, 4, 211, { width: W - 8, align: 'center', lineBreak: false });
  // Footer
  doc.rect(0, 220, W, 23).fill(RED);
  doc.rect(0, 220, W, 1.5).fill(GOLD);
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(6.6).text(s.org?.footerLine || '24x7 Hindi News Channel', 0, 224.5, { width: W, align: 'center', lineBreak: false });
  doc.font('Helvetica').fontSize(6).text(`Telephone No.: ${s.org?.phone || ''}`, 0, 233, { width: W, align: 'center', lineBreak: false });

  // ---------------- BACK
  doc.addPage({ size: [W, H], margin: 0 });
  doc.rect(0, 0, W, H).fill('#FFFFFF');
  doc.rect(0, 0, W, 4).fill(RED);
  doc.rect(0, 4, W, 1.5).fill(GOLD);
  const L = 10; let y = 13; const tw = W - 2 * L;
  doc.fillColor(RED).font('Helvetica-Bold').fontSize(9).text(String(s.name || '').toUpperCase(), L, y, { width: tw });
  y = doc.y + 1;
  doc.font('Helvetica').fontSize(6.8);
  const line = (label, value) => {
    if (!value) return;
    doc.fillColor(RED).font('Helvetica-Bold').text(`${label} `, L, y, { continued: true, width: tw }).font('Helvetica').fillColor('#B02020').text(String(value), { width: tw });
    y = doc.y + 1.2;
  };
  if (s.fatherName) { doc.fillColor('#B02020').text(`S/o ${s.fatherName}`, L, y, { width: tw }); y = doc.y + 1.2; }
  line('Add.-', s.address);
  line('Distt.', `${s.district || ''}${s.area ? ` (${s.area})` : ''}`);
  if (s.mobile) line('Mob.', s.mobile);
  line('Reporter ID:', s.reporterId);
  line('Joining:', fmtDate(s.joiningDate));
  line('Valid upto:', fmtDate(s.validUpto));

  // QR + signature
  const qy = 140;
  doc.image(qr, L, qy, { width: 46 });
  doc.fillColor(GREY).font('Helvetica').fontSize(4.6).text('Scan to verify', L, qy + 48, { width: 46, align: 'center' });
  const sx = 70; const sw = W - sx - L;
  if (stamp) doc.image(stamp, sx + 6, qy - 4, { fit: [46, 46] });
  if (sign) doc.image(sign, sx + 14, qy + 12, { fit: [50, 24] });
  doc.moveTo(sx, qy + 46).lineTo(sx + sw, qy + 46).lineWidth(0.5).strokeColor('#999999').stroke();
  doc.fillColor(INK).font('Helvetica-Bold').fontSize(5.6).text('Authorised Signatory', sx, qy + 48, { width: sw, align: 'center' });
  if (s.signatory?.cardName) doc.font('Helvetica').fontSize(5).text(`${s.signatory.cardName}${s.signatory.cardDesignation ? `, ${s.signatory.cardDesignation}` : ''}`, sx, qy + 55, { width: sw, align: 'center' });

  // Footer: head office
  doc.rect(0, 206, W, 37).fill('#FFF4D6');
  doc.rect(0, 206, W, 1).fill(AMBER);
  doc.fillColor(RED).font('Helvetica-Bold').fontSize(6.4).text(s.org?.address || '', 8, 211, { width: W - 16, align: 'center' });
  doc.fillColor(GREY).font('Helvetica').fontSize(4.8).text('If found, please return to the above address.', 8, 233, { width: W - 16, align: 'center', lineBreak: false });

  return toBuffer(doc);
}

// ---------------------------------------------------------------------------------------------- JOINING LETTER
function fill(template, s) {
  const map = {
    name: s.name, fatherName: s.fatherName || '', designation: s.designation, district: s.district || '', area: s.area || s.district || '',
    reporterId: s.reporterId || '', joiningDate: fmtDate(s.joiningDate), validUpto: fmtDate(s.validUpto), address: s.address || '', refNo: s.refNo || '',
    orgName: s.org?.name || '',
  };
  return String(template || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => map[k] ?? '');
}

export async function renderJoiningLetter(s) {
  const doc = new PDFDocument({ size: 'A4', margins: { top: 40, bottom: 20, left: 56, right: 56 }, info: { Title: `Joining Letter - ${s.name}`, Author: s.org?.name } });
  const W = doc.page.width; const H = doc.page.height;
  // Letters issued before the letter had its own signature only carry the ID card one
  const [sign, stamp] = await Promise.all([
    readImageForPdf(s.signatory?.letterSignatureImage || s.signatory?.signatureImage),
    readImageForPdf(s.signatory?.letterStampImage || s.signatory?.stampImage),
  ]);
  const qr = await QRCode.toBuffer(verifyUrl(s.reporterId), { margin: 0, width: 200 });

  // Letterhead: diagonal brand band echoing the logo
  doc.save();
  doc.polygon([0, 0], [W, 0], [W, 78], [W * 0.55, 108], [0, 92]).fill('#FFFFFF');
  doc.polygon([W * 0.38, 0], [W, 0], [W, 30], [W * 0.52, 30]).fill(RED);
  doc.polygon([W * 0.52, 30], [W, 30], [W, 36], [W * 0.535, 36]).fill(GOLD);
  doc.restore();
  doc.image(LOGO, 40, 26, { width: 190 });
  doc.fillColor(INK).font('Helvetica-Bold').fontSize(10).text(s.org?.footerLine || '24x7 Hindi News Channel', 250, 48, { width: W - 290, align: 'right' });
  doc.fillColor(GREY).font('Helvetica').fontSize(8.5).text(`Reg. No.: ${s.org?.regNo || ''}`, 250, 62, { width: W - 290, align: 'right' });
  if (s.org?.phone) doc.text(`Phone: ${s.org.phone}`, 250, 74, { width: W - 290, align: 'right' });
  // Curved divider (red + grey like a letterhead swoosh)
  doc.save();
  doc.moveTo(0, 112).bezierCurveTo(W * 0.3, 96, W * 0.65, 128, W, 104).lineWidth(3).strokeColor(RED).stroke();
  doc.moveTo(0, 118).bezierCurveTo(W * 0.3, 104, W * 0.65, 134, W, 112).lineWidth(1.2).strokeColor('#B9B9B9').stroke();
  doc.restore();

  // Ref & date
  let y = 138;
  doc.fillColor(RED).font('Helvetica-Bold').fontSize(10).text(`Ref. No.: ${s.refNo || ''}`, 56, y);
  doc.text(`Date: ${fmtDate(s.issuedOn)}`, 56, y, { width: W - 112, align: 'right' });
  y += 30;

  doc.fillColor(INK).font('Helvetica').fontSize(11).text('To,', 56, y);
  doc.font('Helvetica-Bold').text(s.name || '');
  doc.font('Helvetica');
  if (s.fatherName) doc.text(`S/o ${s.fatherName}`);
  if (s.address) doc.text(s.address, { width: 300 });
  if (s.district) doc.text(`Distt. ${s.district}, Uttar Pradesh`);
  doc.moveDown(1.2);

  doc.font('Helvetica-Bold').text('Subject: ', { continued: true }).font('Helvetica-Bold').text(s.letter?.subject || 'Appointment / Joining Letter', { underline: true });
  doc.moveDown(1);
  doc.font('Helvetica').text(`Dear ${s.name},`);
  doc.moveDown(0.6);
  for (const para of fill(s.letter?.body, s).split(/\n\s*\n/)) {
    doc.text(para.trim(), { align: 'justify', lineGap: 3 });
    doc.moveDown(0.6);
  }

  const terms = String(s.letter?.terms || '').split('\n').map((t) => fill(t, s).trim()).filter(Boolean);
  if (terms.length) {
    doc.moveDown(0.2).font('Helvetica-Bold').text('Terms & conditions');
    doc.moveDown(0.3).font('Helvetica').fontSize(10);
    terms.forEach((t, i) => doc.text(`${i + 1}. ${t}`, { indent: 0, align: 'left', lineGap: 2 }));
    doc.fontSize(11);
  }
  doc.moveDown(0.8);
  doc.text('We welcome you to the UP Jansamvad News family and wish you a successful journey with us.', { lineGap: 3 });

  // Signature block
  y = Math.max(doc.y + 14, 590);
  doc.font('Helvetica-Bold').fontSize(11).fillColor(INK).text(`For ${s.org?.name || 'UP Jansamvad News'}`, 56, y);
  if (stamp) doc.image(stamp, 120, y + 12, { fit: [80, 80] });
  if (sign) doc.image(sign, 66, y + 24, { fit: [110, 46] });
  doc.font('Helvetica-Bold').text(s.signatory?.name || 'Authorised Signatory', 56, y + 82);
  doc.font('Helvetica').fontSize(10).text(s.signatory?.designation || 'Authorised Signatory');

  // Verification QR
  doc.image(qr, W - 56 - 64, y + 10, { width: 64 });
  doc.fontSize(7.5).fillColor(GREY).text(`Verify: ${s.reporterId || ''}`, W - 56 - 90, y + 78, { width: 90, align: 'right' });

  // Footer band (drawn without page margins so it never spills onto a new page)
  doc.page.margins.bottom = 0;
  const fy = H - 64;
  doc.rect(0, fy, W, 3).fill(GOLD);
  doc.rect(0, fy + 3, W, 61).fill(RED);
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(9.5).text(s.org?.address || '', 30, fy + 12, { width: W - 60, align: 'center' });
  const contact = [s.org?.phone && `Phone: ${s.org.phone}`, s.org?.email && `Email: ${s.org.email}`, s.org?.website && `Web: ${s.org.website}`].filter(Boolean).join('     ');
  doc.font('Helvetica').fontSize(8.5).text(contact, 30, fy + 28, { width: W - 60, align: 'center' });
  const soc = s.org?.social || {};
  const handles = [soc.facebook && 'facebook.com/upjansamvad.news', soc.x && 'x.com/UpJansamvadnews', soc.youtube && 'youtube.com/@upjansamvadnews', soc.instagram && 'instagram.com/upjansamvadnews'].filter(Boolean).join('   |   ');
  doc.fontSize(7.5).text(handles, 30, fy + 43, { width: W - 60, align: 'center', lineBreak: false });

  return toBuffer(doc);
}

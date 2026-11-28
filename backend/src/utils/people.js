import { getSettings } from '../models/Settings.js';
import { nextSeq } from '../models/misc.js';

export function normMobile(m) {
  if (!m) return undefined;
  let d = String(m).replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d || undefined;
}

export async function generateReporterId() {
  const s = await getSettings();
  const n = await nextSeq('reporterId');
  return `${s.idCard?.cardPrefix || 'UPJ'}-${new Date().getFullYear()}-${String(n).padStart(4, '0')}`;
}

/** Public-facing author info (never exposes email/mobile). */
export const authorPublic = (u) =>
  u && {
    _id: u._id,
    name: u.name,
    photo: u.reporter?.photo || u.avatar,
    designation: u.reporter?.designation,
    district: u.reporter?.district,
  };

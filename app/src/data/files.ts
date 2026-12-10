import { deleteObject, getBlob, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../firebase';
import { t } from '@keyring/shared';

const TYPES: Record<string, string> = {
  pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
export const MAX = 25 * 1024 * 1024;
export const ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,.doc,.docx,.xls,.xlsx';
/** Type from the extension: browsers often report HEIC and Office files as empty or generic. */
export const typeOf = (f: File) => TYPES[f.name.split('.').pop()?.toLowerCase() ?? ''] ?? '';
/** Why a file can't be uploaded, or '' when it can. Storage rules check the same limits. */
export const fileProblem = (fs: File[]) => {
  const big = fs.filter(f => f.size > MAX).length, bad = fs.filter(f => !typeOf(f)).length;
  if (big) return big === 1 ? t('One file is over 25 MB') : t('{big} files are over 25 MB', { big });
  if (bad) return t('Use PDF, photos (JPG, PNG, WebP, HEIC), Word or Excel files');
  return '';
};
export const upload = async (path: string, f: File) => {
  const contentType = typeOf(f);
  await uploadBytes(ref(storage, path), f, { contentType, contentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(f.name)}` });
  return { size: f.size, contentType };
};
export const blob = (path: string) => getBlob(ref(storage, path));
export const remove = (path: string) => deleteObject(ref(storage, path)).catch(e => { if (e.code !== 'storage/object-not-found') throw e; });

/** Your profile photo, at the one path the Storage rules let you write. */
export async function uploadAvatar(uid: string, f: File) {
  const type = typeOf(f);
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(type)) throw new Error(t('Use a PNG, JPG or WebP photo'));
  if (f.size > 5 * 1024 * 1024) throw new Error(t('The photo is over 5 MB'));
  const path = `users/${uid}/avatar`;
  await uploadBytes(ref(storage, path), f, { contentType: type });
  return path;
}

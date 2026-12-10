import { useState } from 'react';
import type { Property } from '@keyring/shared';
import { addDocument } from '../data/write';
import { fileProblem } from '../data/files';
import { DForm } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { DatePicker } from '../ui/DatePicker';
import { FileField } from '../ui/FileField';
import { toast } from '../ui/Toast';
import { t } from '@keyring/shared';

// i18n-skip-next: stored values stay English; shown through t()
export const DOC_CATS = ['Deed', 'Lease', 'Insurance', 'Tax', 'Invoice', 'Certificate', 'Permit', 'Contract', 'Photo', 'Other'];

export function UploadForm({ props, initial }: { props: Property[]; initial?: string }) {
  const [pid, setPid] = useState(initial ?? props[0]?.id), [cat, setCat] = useState(t('Invoice')), [expires, setExpires] = useState(''), [n, setN] = useState(0);
  const p = props.find(x => x.id === pid) ?? props[0];
  return (
    <DForm title={t('Upload documents')} submit={n > 1 ? t('Upload {n} files', { n }) : n === 1 ? t('Upload file') : t('Upload')} onSubmit={async (_, form) => {
      const files = [...(form.querySelector<HTMLInputElement>('[name=files]')!.files ?? [])];
      if (!files.length) return t('Choose at least one file');
      const bad = fileProblem(files);
      if (bad) return bad;
      for (const f of files) await addDocument(p, f, { cat, expires: expires || null });
      toast(t('{length} {v1} uploaded to {code}', { length: files.length, v1: files.length === 1 ? 'file' : 'files', code: p.code }));
    }}>
      <label className="full">{t('Property')}<Dropdown label={t('Property')} value={p.id} onChange={setPid} options={props.map(x => ({ v: x.id, l: `${x.code} ${x.name}` }))} /></label>
      <label>{t('Category')}<Dropdown label={t('Category')} value={cat} onChange={setCat} options={DOC_CATS.map(c => ({ v: c, l: t(c) }))} /></label>
      <label>{t('Expires')}<DatePicker label={t('Expires')} value={expires} onChange={setExpires} optional /></label>
      <FileField name="files" required multiple onFiles={fs => setN(fs.length)} />
    </DForm>
  );
}

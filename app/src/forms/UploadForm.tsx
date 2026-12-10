import { useState } from 'react';
import type { Property } from '@keyring/shared';
import { addDocument } from '../data/write';
import { fileProblem } from '../data/files';
import { DForm } from '../ui/Dialog';
import { Dropdown } from '../ui/Dropdown';
import { DatePicker } from '../ui/DatePicker';
import { FileField } from '../ui/FileField';
import { toast } from '../ui/Toast';

export const DOC_CATS = ['Deed', 'Lease', 'Insurance', 'Tax', 'Invoice', 'Certificate', 'Permit', 'Contract', 'Photo', 'Other'];

export function UploadForm({ props, initial }: { props: Property[]; initial?: string }) {
  const [pid, setPid] = useState(initial ?? props[0]?.id), [cat, setCat] = useState('Invoice'), [expires, setExpires] = useState(''), [n, setN] = useState(0);
  const p = props.find(x => x.id === pid) ?? props[0];
  return (
    <DForm title="Upload documents" submit={n > 1 ? `Upload ${n} files` : n === 1 ? 'Upload file' : 'Upload'} onSubmit={async (_, form) => {
      const files = [...(form.querySelector<HTMLInputElement>('[name=files]')!.files ?? [])];
      if (!files.length) return 'Choose at least one file';
      const bad = fileProblem(files);
      if (bad) return bad;
      for (const f of files) await addDocument(p, f, { cat, expires: expires || null });
      toast(`${files.length} ${files.length === 1 ? 'file' : 'files'} uploaded to ${p.code}`);
    }}>
      <label className="full">Property<Dropdown label="Property" value={p.id} onChange={setPid} options={props.map(x => ({ v: x.id, l: `${x.code} ${x.name}` }))} /></label>
      <label>Category<Dropdown label="Category" value={cat} onChange={setCat} options={DOC_CATS.map(c => ({ v: c, l: c }))} /></label>
      <label>Expires<DatePicker label="Expires" value={expires} onChange={setExpires} optional /></label>
      <FileField name="files" required multiple onFiles={fs => setN(fs.length)} />
    </DForm>
  );
}

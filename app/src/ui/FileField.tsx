import { useState } from 'react';
import { Upload } from 'lucide-react';
import { ACCEPT } from '../data/files';
import { t } from '@keyring/shared';

/** The prototype's drop-or-choose file box. Dropping onto it fills the input. */
export function FileField({ name, multiple, required, label = t('Choose files or drop them here'), onFiles }: { name: string; multiple?: boolean; required?: boolean; label?: string; onFiles?: (fs: File[]) => void }) {
  const [names, setNames] = useState(''), [on, setOn] = useState(false);
  const picked = (fl: FileList | null) => { const fs = [...(fl ?? [])]; setNames(fs.map(f => f.name).join(', ')); onFiles?.(fs); };
  return (
    <label className={`file full${on ? ' on' : ''}`} onDragOver={e => { e.preventDefault(); setOn(true); }} onDragLeave={() => setOn(false)}
      onDrop={e => {
        e.preventDefault(); setOn(false);
        const input = e.currentTarget.querySelector('input')!;
        input.files = e.dataTransfer.files;
        picked(input.files);
      }}>
      <input className="vh" type="file" name={name} required={required} multiple={multiple} accept={ACCEPT} onChange={e => picked(e.target.files)} />
      <Upload /><span>{names || label}</span><small>{t('PDF, photos, Word or Excel, up to 25 MB each')}</small>
    </label>
  );
}

import { useState } from 'react';
import { Upload } from 'lucide-react';
import { ACCEPT } from '../data/files';

/** The prototype's drop-or-choose file box. Dropping onto it fills the input. */
export function FileField({ name, multiple, label = 'Choose files or drop them here' }: { name: string; multiple?: boolean; label?: string }) {
  const [names, setNames] = useState(''), [on, setOn] = useState(false);
  return (
    <label className={`file full${on ? ' on' : ''}`} onDragOver={e => { e.preventDefault(); setOn(true); }} onDragLeave={() => setOn(false)}
      onDrop={e => {
        e.preventDefault(); setOn(false);
        const input = e.currentTarget.querySelector('input')!;
        input.files = e.dataTransfer.files;
        setNames([...input.files].map(f => f.name).join(', '));
      }}>
      <input className="vh" type="file" name={name} multiple={multiple} accept={ACCEPT} onChange={e => setNames([...(e.target.files ?? [])].map(f => f.name).join(', '))} />
      <Upload /><span>{names || label}</span><small>PDF, photos, Word or Excel, up to 25 MB each</small>
    </label>
  );
}

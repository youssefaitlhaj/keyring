import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, DoorOpen, FileClock, Landmark, TrendingDown, TriangleAlert, type LucideIcon } from 'lucide-react';

export const Stat = ({ k, v, d }: { k: ReactNode; v: ReactNode; d?: ReactNode }) =>
  <div className="card stat"><div className="k">{k}</div><div className="v">{v}</div><div className="d">{d}</div></div>;
export const Tag = ({ code }: { code: string }) => <Link className="tag" to={`/properties/${encodeURIComponent(code)}`}>{code}</Link>;
export const Empty = ({ children }: { children: ReactNode }) => <div className="card empty">{children}</div>;
export const initials = (n: string) => n.split(' ').map(w => w[0]).slice(0, 2).join('');
export const Avatar = ({ name, photo, cls = '' }: { name: string; photo?: string | null; cls?: string }) =>
  photo ? <img className={`av ${cls}`} src={photo} alt="" /> : <span className={`av ${cls}`}>{initials(name)}</span>;

/** Page title with optional subtitle and actions, as in the prototype. */
export const Head = ({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) => (
  <div className="ph"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div><div className="acts">{children}</div></div>
);

export const ATTN_ICONS: Record<string, LucideIcon> = {
  'triangle-alert': TriangleAlert, landmark: Landmark, 'door-open': DoorOpen, 'calendar-clock': CalendarClock, 'trending-down': TrendingDown, 'file-clock': FileClock,
};
export const pct = (n: number) => Math.round(n * 100) + '%';

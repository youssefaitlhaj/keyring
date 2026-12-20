import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { clearIndexedDbPersistence, collection, doc, limit, onSnapshot, orderBy, query, terminate, where, type DocumentData, type Query } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { defaultCats, type Booking, type Category, type Doc, type Fx, type Level, type Portfolio, type PropType, type Property, type Role, type Tenant, type Tx } from '@keyring/shared';
import { getDownloadURL, ref } from 'firebase/storage';
import { auth, db, fns, storage } from '../firebase';
import { getTheme, setTheme } from '../theme';
import { applyLang } from '../lang';
import { seedCats, seedTypes } from './write';
import { t } from '@keyring/shared';

export type Member = { id: string; name: string; email: string; phone?: string; photoPath?: string | null; photoUrl?: string; roles: string[]; notif?: Record<string, boolean>; displayCurrency?: string; mustChangePassword?: boolean; theme?: 'light' | 'dark' | 'system'; lang?: 'en' | 'fr' };
export type Activity = { id: string; at?: { toDate(): Date }; uid: string | null; name: string; pf: string | null; propId: string | null; text: string };
export type Phase = 'loading' | 'signedOut' | 'joining' | 'noInvite' | 'settingUp' | 'ready';

type State = {
  phase: Phase; user: User | null; error: string;
  me: Member | null; levels: Record<string, Level>; admin: boolean;
  portfolios: Portfolio[]; props: Property[]; txs: Tx[]; bookings: Booking[]; docs: Doc[]; tenants: Tenant[];
  roles: Role[]; members: Member[]; activity: Activity[]; fx: Fx | null; types: PropType[]; typesSynced?: boolean; cats: Category[]; catsSynced?: boolean;
};
type Store = State & {
  level: (pf: string) => Level; live: (pf: string) => boolean; inScope: (pf: string) => boolean; curOf: (pf: string) => string; propCur: (p: Property) => string; pfName: (pf: string) => string; prop: (code: string) => Property | undefined; typeName: (id?: string) => string;
  scope: string; setScope: (pf: string) => void; displayCur: string; signOut: () => Promise<void>;
};
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;
export const useLevel = (pf: string) => useStore().level(pf);

const rows = <T,>(s: { docs: { id: string; data(): DocumentData }[] }) => s.docs.map(d => ({ id: d.id, ...d.data() }) as T);
const chunks = (a: string[]) => Array.from({ length: Math.ceil(a.length / 30) }, (_, i) => a.slice(i * 30, i * 30 + 30));

/** Several `in` queries (30 portfolios each) merged into one list, kept live. */
function listen<T>(make: (ids: string[]) => Query, ids: string[], set: (v: T[]) => void) {
  if (!ids.length) { set([]); return () => {}; }
  const parts: T[][] = chunks(ids).map(() => []);
  const unsubs = chunks(ids).map((c, i) => onSnapshot(make(c), s => { parts[i] = rows<T>(s); set(parts.flat()); }, e => console.warn('Listener stopped', e.code)));
  return () => unsubs.forEach(u => u());
}

const empty: State = { phase: 'loading', user: null, error: '', me: null, levels: {}, admin: false, portfolios: [], props: [], txs: [], bookings: [], docs: [], tenants: [], roles: [], members: [], activity: [], fx: null, types: [], cats: [] };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(empty), [scope, setScope] = useState('all');
  const patch = (p: Partial<State>) => setS(x => ({ ...x, ...p }));

  useEffect(() => onAuthStateChanged(auth, user => setS({ ...empty, user, phase: user ? 'joining' : 'signedOut' })), []);

  // Access record: present means member. Missing means claim the workspace (first person) or an invite.
  const uid = s.user?.uid;
  useEffect(() => {
    if (!uid) return;
    let tried = false;
    const name = sessionStorage.getItem('kr-name') ?? undefined;
    return onSnapshot(doc(db, 'access', uid), async a => {
      if (a.exists()) return patch({ levels: a.get('levels') ?? {}, admin: a.get('admin') === true, phase: 'ready' });
      if (tried) return;
      tried = true;
      try {
        await httpsCallable(fns, 'claimWorkspace')({ name });
        patch({ phase: 'settingUp' });
      } catch (e) {
        if ((e as { code?: string }).code !== 'functions/failed-precondition') return patch({ phase: 'noInvite', error: t('Could not reach the server. Check your connection and reload') });
        try {
          await httpsCallable(fns, 'claimInvite')({ name });
          patch({ phase: 'settingUp' });
        } catch (x) {
          patch({ phase: 'noInvite', error: (x as Error).message });
        }
      }
    }, () => patch({ phase: 'noInvite', error: t('Could not load your access') }));
  }, [uid]);

  const ready = s.phase === 'ready';
  const visible = useMemo(() => Object.entries(s.levels).filter(([, l]) => l >= 1).map(([pf]) => pf).sort(), [s.levels]);
  const key = visible.join(',');

  useEffect(() => {
    if (!ready || !uid) return;
    const u = [
      onSnapshot(doc(db, 'members', uid), m => patch({ me: m.exists() ? ({ id: m.id, ...m.data() } as Member) : null })),
      onSnapshot(doc(db, 'config', 'fx'), f => patch({ fx: f.exists() ? (f.data() as Fx) : null })),
      onSnapshot(collection(db, 'roles'), r => patch({ roles: rows<Role>(r) })),
      onSnapshot(collection(db, 'types'), r => patch({ types: rows<PropType>(r).sort((a, b) => a.order - b.order), typesSynced: !r.metadata.fromCache })),
      onSnapshot(collection(db, 'categories'), r => patch({ cats: rows<Category>(r), catsSynced: !r.metadata.fromCache })),
      onSnapshot(collection(db, 'members'), r => patch({ members: rows<Member>(r) })),
    ];
    return () => u.forEach(f => f());
  }, [ready, uid]);

  useEffect(() => {
    if (!ready) return;
    const ids = key ? key.split(',') : [], pfs: Record<string, Portfolio> = {};
    // Portfolios are read one by one: rules can't prove a list query by id.
    const u = ids.map(id => onSnapshot(doc(db, 'portfolios', id), d => {
      if (d.exists()) pfs[id] = { id, ...d.data() } as Portfolio; else delete pfs[id];
      patch({ portfolios: Object.values(pfs).sort((a, b) => a.name.localeCompare(b.name)) });
    }));
    const by = (c: string) => (i: string[]) => query(collection(db, c), where('pf', 'in', i));
    u.push(
      listen<Property>(by('properties'), ids, props => patch({ props: props.sort((a, b) => a.code.localeCompare(b.code)) })),
      listen<Tx>(by('transactions'), ids, txs => patch({ txs })),
      listen<Booking>(by('bookings'), ids, bookings => patch({ bookings })),
      listen<Doc>(by('documents'), ids, docs => patch({ docs })),
      listen<Tenant>(by('tenants'), ids, tenants => patch({ tenants: tenants.sort((a, b) => `${a.first} ${a.last}`.localeCompare(`${b.first} ${b.last}`)) })),
    );
    if (!ids.length) patch({ portfolios: [] });
    return () => u.forEach(f => f());
  }, [ready, key]);

  // Activity: the visible portfolios, plus changes to people and roles for admins.
  useEffect(() => {
    if (!ready) return;
    const ids = key ? key.split(',') : [];
    let pfRows: Activity[] = [], people: Activity[] = [];
    const put = () => patch({ activity: [...pfRows, ...people].sort((a, b) => (b.at?.toDate().getTime() ?? Infinity) - (a.at?.toDate().getTime() ?? Infinity)).slice(0, 300) });
    const u = [listen<Activity>(i => query(collection(db, 'activity'), where('pf', 'in', i), orderBy('at', 'desc'), limit(300)), ids, r => { pfRows = r; put(); })];
    if (s.admin) u.push(onSnapshot(query(collection(db, 'activity'), where('pf', '==', null), orderBy('at', 'desc'), limit(100)), r => { people = rows<Activity>(r); put(); }));
    return () => u.forEach(f => f());
  }, [ready, key, s.admin]);

  // Profile photos: resolve each member's photoPath to a download URL. The key includes updatedAt so a replaced photo refetches.
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const photoKey = (m: Member & { updatedAt?: { seconds: number } }) => (m.photoPath ? `${m.photoPath}@${m.updatedAt?.seconds ?? 0}` : '');
  useEffect(() => {
    for (const m of [...s.members, ...(s.me ? [s.me] : [])]) {
      const k = photoKey(m);
      if (k && !(k in photos)) {
        setPhotos(x => ({ ...x, [k]: '' }));
        getDownloadURL(ref(storage, m.photoPath!)).then(u => setPhotos(x => ({ ...x, [k]: u })), () => undefined);
      }
    }
  }, [s.members, s.me]); // eslint-disable-line react-hooks/exhaustive-deps
  const withPhoto = (m: Member) => ({ ...m, photoUrl: photos[photoKey(m)] || undefined });

  // Settings that follow the person: a choice made on another device applies here too.
  const myTheme = s.me?.theme, myLang = s.me?.lang;
  useEffect(() => { if (myTheme && myTheme !== getTheme()) setTheme(myTheme); }, [myTheme]);
  useEffect(() => { if (myLang) applyLang(myLang); }, [myLang]);
  // Workspaces made before property types existed have none, and the Type field is required: an admin's visit adds the
  // standard list. Only on the server's answer, never an empty offline copy, and with fixed ids so a second admin's write is the same.
  useEffect(() => { if (s.admin && s.typesSynced && !s.types.length) seedTypes().catch(() => undefined); }, [s.admin, s.typesSynced, s.types.length]);
  // The same for transaction categories, which used to be built in.
  useEffect(() => { if (s.admin && s.catsSynced && !s.cats.length) seedCats().catch(() => undefined); }, [s.admin, s.catsSynced, s.cats.length]);

  const value = useMemo<Store>(() => {
    const pfMap = Object.fromEntries(s.portfolios.map(p => [p.id, p]));
    const live = (pf: string) => !pfMap[pf]?.archived;
    const sc = scope !== 'all' && (s.levels[scope] ?? 0) >= 1 ? scope : 'all';
    return {
      ...s,
      // Until an admin's visit stores the standard categories, everyone picks from them as before.
      cats: s.cats.length ? s.cats : defaultCats(),
      me: s.me && withPhoto(s.me),
      members: s.members.map(withPhoto),
      // An archived portfolio is read-only for everyone (the rules agree), so its level stops at View.
      level: pf => Math.min(s.levels[pf] ?? 0, live(pf) ? 3 : 1) as Level,
      live,
      // "All portfolios" leaves archived ones out; picking one by name still shows it.
      inScope: pf => (sc === 'all' ? live(pf) : pf === sc),
      curOf: pf => pfMap[pf]?.currency ?? 'EUR',
      // A property may keep its money in its own currency; otherwise it uses its portfolio's.
      propCur: p => p.currency ?? pfMap[p.pf]?.currency ?? 'EUR',
      pfName: pf => pfMap[pf]?.name ?? '',
      typeName: id => s.types.find(t => t.id === id)?.name ?? t('No type'),
      prop: code => s.props.find(p => p.code === code),
      scope: sc,
      setScope,
      displayCur: s.me?.displayCurrency || 'EUR',
      // The offline copy may hold portfolios the next person on this browser must not see, so it goes too.
      // Another open tab keeps the database in use; clearing then fails and that tab's own sign-out clears it.
      signOut: async () => {
        // The next person on this browser must not get this person's alerts.
        // At most 3 s: offline, the record's deletion would wait for the server forever and sign-out would never happen.
        // Dropping the browser's push subscription needs no server, so even a record left behind can't reach this browser.
        const dev = localStorage.getItem('kr-device');
        if (dev) {
          const unsubscribe = navigator.serviceWorker?.getRegistration().then(r => r?.pushManager.getSubscription()).then(x => x?.unsubscribe()).catch(() => undefined);
          await Promise.race([Promise.all([unsubscribe, import('./push').then(m => m.disableAlerts(dev)).catch(() => undefined)]), new Promise(r => setTimeout(r, 3000))]);
          localStorage.removeItem('kr-device');
        }
        await signOut(auth);
        await terminate(db);
        await clearIndexedDbPersistence(db).catch(() => undefined);
        location.assign('/');
      },
    };
  }, [s, scope, photos]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

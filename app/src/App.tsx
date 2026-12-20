import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { Shell } from './ui/Shell';
import { DialogHost } from './ui/Dialog';
import { Toaster } from './ui/Toast';
import { Head } from './ui/bits';
import { StoreProvider, useStore } from './data/Store';
import { Gate } from './views/Gate';
import { t, attention, todayISO } from '@keyring/shared';
import { useScope } from './data/scope';

const Components = lazy(() => import('./views/Components'));
const Overview = lazy(() => import('./views/Overview'));
const Properties = lazy(() => import('./views/Properties'));
const Property = lazy(() => import('./views/Property'));
const PropertyEdit = lazy(() => import('./views/PropertyEdit'));
const Tenants = lazy(() => import('./views/Tenants'));
const Money = lazy(() => import('./views/Money'));
const Worth = lazy(() => import('./views/Worth'));
const CalendarView = lazy(() => import('./views/CalendarView'));
const Access = lazy(() => import('./views/Access'));
const Documents = lazy(() => import('./views/Documents'));
const Settings = lazy(() => import('./views/Settings'));
const More = lazy(() => import('./views/More'));
const Attention = lazy(() => import('./views/Attention'));

function Routed() {
  const { me, props, docs, roles, tenants, signOut } = useStore(), { pathname, hash } = useLocation(), how = useNavigationType(), sc = useScope();
  const alerts = attention(sc.props, sc.txs, sc.docs, todayISO(), () => sc.cur).length;
  // A new page opens at the top; Back and Forward (POP) keep the browser's own scroll position.
  useEffect(() => { if (how !== 'POP' && !hash) window.scrollTo(0, 0); }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  const sub = me?.roles.map(r => roles.find(x => x.id === r)?.name).filter(Boolean).join(', ');
  return (
    <Shell counts={{ '/properties': props.length, '/tenants': tenants.length, '/documents': docs.length }} me={me ? { name: me.name, photo: me.photoUrl, sub } : undefined} onSignOut={signOut} alerts={alerts}>
      <Suspense fallback={<p className="empty">{t('Loading')}</p>}>
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/properties" element={<Properties />} />
          <Route path="/properties/new" element={<PropertyEdit />} />
          <Route path="/properties/:code" element={<Property />} />
          <Route path="/properties/:code/edit" element={<PropertyEdit />} />
          <Route path="/tenants" element={<Tenants />} />
          <Route path="/money" element={<Money />} />
          <Route path="/worth" element={<Worth />} />
          <Route path="/calendar" element={<CalendarView />} />
          <Route path="/access" element={<Access />} />
          <Route path="/documents" element={<Documents />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/more" element={<More />} />
          <Route path="/attention" element={<Attention />} />
          <Route path="*" element={<div className="view"><Head title={t('Not found')} /></div>} />
        </Routes>
      </Suspense>
    </Shell>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <DialogHost>
          <Routes>
            {import.meta.env.DEV && <Route path="/ui" element={<Shell><Suspense fallback={null}><Components /></Suspense></Shell>} />}
            <Route path="*" element={<Gate><Routed /></Gate>} />
          </Routes>
          <Toaster />
        </DialogHost>
      </StoreProvider>
    </BrowserRouter>
  );
}

import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Shell } from './ui/Shell';
import { DialogHost } from './ui/Dialog';
import { Toaster } from './ui/Toast';
import { Head } from './ui/bits';

const Components = lazy(() => import('./views/Components'));

export default function App() {
  return (
    <BrowserRouter>
      <DialogHost>
        <Shell>
          <Suspense fallback={<p className="empty">Loading</p>}>
            <Routes>
              {import.meta.env.DEV && <Route path="/ui" element={<Components />} />}
              <Route path="*" element={<Head title="Overview" />} />
            </Routes>
          </Suspense>
        </Shell>
        <Toaster />
      </DialogHost>
    </BrowserRouter>
  );
}

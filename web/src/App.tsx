import React from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ShowroomProvider } from './components/ShowroomContext';

import { HomePage } from './pages/HomePage';
const CarsPage = React.lazy(() =>
  import('./pages/CarsPage').then((m) => ({ default: m.CarsPage }))
);
const CarDetailPage = React.lazy(() =>
  import('./pages/CarDetailPage').then((m) => ({ default: m.CarDetailPage }))
);
const SellCarPage = React.lazy(() =>
  import('./pages/SellCarPage').then((m) => ({ default: m.SellCarPage }))
);
const ContactPage = React.lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const NotFoundPage = React.lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

function ScrollToTop() {
  const { pathname } = useLocation();
  React.useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function PageFallback() {
  return (
    <div className="rc-container min-h-[85dvh] py-10 text-sm text-on-surface-variant">
      Loading page...
    </div>
  );
}

export function App() {
  return (
    <ShowroomProvider>
      <ScrollToTop />
      <Layout>
        <React.Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/cars" element={<CarsPage />} />
            <Route path="/cars/:id" element={<CarDetailPage />} />
            <Route path="/sell" element={<SellCarPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </React.Suspense>
      </Layout>
    </ShowroomProvider>
  );
}

export default App;

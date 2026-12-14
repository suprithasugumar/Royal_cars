import React from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import {
  AnimatePresence,
  LazyMotion,
  MotionConfig,
  m,
  useReducedMotion,
} from 'framer-motion';

const loadMotionFeatures = () =>
  import('framer-motion').then((mod) => mod.domMax);
import { CarPopupProvider } from './components/CarPopupContext';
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
    if (!pathname.startsWith('/cars/')) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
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

function AnimatedRoutes() {
  const location = useLocation();
  const reducedMotion = Boolean(useReducedMotion());

  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.div
        key={location.pathname}
        initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
        transition={{ duration: reducedMotion ? 0 : 0.18, ease: 'easeOut' }}
      >
        <Routes location={location}>
          <Route path="/" element={<HomePage />} />
          <Route path="/cars" element={<CarsPage />} />
          <Route path="/cars/:id" element={<CarDetailPage />} />
          <Route path="/sell" element={<SellCarPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </m.div>
    </AnimatePresence>
  );
}

export function App() {
  return (
    <LazyMotion features={loadMotionFeatures}>
      <MotionConfig reducedMotion="user">
        <ShowroomProvider>
          <CarPopupProvider>
            <ScrollToTop />
            <Layout>
              <React.Suspense fallback={<PageFallback />}>
                <AnimatedRoutes />
              </React.Suspense>
            </Layout>
          </CarPopupProvider>
        </ShowroomProvider>
      </MotionConfig>
    </LazyMotion>
  );
}

export default App;

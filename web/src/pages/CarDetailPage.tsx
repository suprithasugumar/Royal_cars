import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CarDetailModal } from '../components/CarDetailModal';

const LazyCarsPage = React.lazy(() =>
  import('./CarsPage').then((m) => ({ default: m.CarsPage }))
);

/**
 * Direct /cars/:id route (and browser refreshes on /cars/:id):
 * Renders Car Stock underneath once idle and opens the responsive 3D/details pop-up
 * immediately over it while preserving full <title>, meta tags, OG image, and Vehicle JSON-LD SEO.
 */
export const CarDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [mountBackgroundStock, setMountBackgroundStock] = React.useState(false);

  React.useEffect(() => {
    const t = window.setTimeout(() => setMountBackgroundStock(true), 4500);
    return () => window.clearTimeout(t);
  }, []);

  const handleClose = React.useCallback(() => {
    navigate('/cars');
  }, [navigate]);

  const handleSelectCar = React.useCallback(
    (nextId: string) => {
      navigate(`/cars/${encodeURIComponent(nextId)}`, { replace: true });
    },
    [navigate]
  );

  return (
    <>
      {mountBackgroundStock ? (
        <React.Suspense fallback={<div className="min-h-[100dvh] bg-background" />}>
          <LazyCarsPage suppressSeo />
        </React.Suspense>
      ) : (
        <div className="min-h-[100dvh] bg-background" aria-hidden="true" />
      )}
      <CarDetailModal
        carId={id ?? null}
        onClose={handleClose}
        onSelectCar={handleSelectCar}
        updateSeoMeta
      />
    </>
  );
};

import React from 'react';

interface CarPopupContextValue {
  activeCarId: string | null;
  carListIds: string[];
  openCarPopup: (carId: string, contextIds?: string[]) => void;
  switchCarInPopup: (carId: string) => void;
  closeCarPopup: () => void;
}

const CarPopupContext = React.createContext<CarPopupContextValue | null>(null);

export const CarPopupProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [activeCarId, setActiveCarId] = React.useState<string | null>(null);
  const [carListIds, setCarListIds] = React.useState<string[]>([]);
  const triggerElementRef = React.useRef<HTMLElement | null>(null);
  const pushedHistoryRef = React.useRef(false);
  const originUrlRef = React.useRef<string>('/');

  const restoreFocus = React.useCallback(() => {
    const trigger = triggerElementRef.current;
    triggerElementRef.current = null;
    if (trigger && typeof trigger.focus === 'function' && trigger.isConnected) {
      requestAnimationFrame(() => trigger.focus());
    }
  }, []);

  const openCarPopup = React.useCallback(
    (carId: string, contextIds?: string[]) => {
      if (!activeCarId) {
        triggerElementRef.current = document.activeElement as HTMLElement | null;
        originUrlRef.current = window.location.pathname + window.location.search;
        window.history.pushState(
          { rcPopup: true, carId, originUrl: originUrlRef.current },
          '',
          `/cars/${encodeURIComponent(carId)}`
        );
        pushedHistoryRef.current = true;
      } else {
        window.history.replaceState(
          { rcPopup: true, carId, originUrl: originUrlRef.current },
          '',
          `/cars/${encodeURIComponent(carId)}`
        );
      }

      if (contextIds && contextIds.length > 0) {
        setCarListIds(contextIds);
      } else {
        setCarListIds((prev) =>
          prev.includes(carId) ? prev : [...prev, carId]
        );
      }
      setActiveCarId(carId);
    },
    [activeCarId]
  );

  const switchCarInPopup = React.useCallback((carId: string) => {
    setActiveCarId(carId);
    setCarListIds((prev) => (prev.includes(carId) ? prev : [...prev, carId]));
    window.history.replaceState(
      { rcPopup: true, carId, originUrl: originUrlRef.current },
      '',
      `/cars/${encodeURIComponent(carId)}`
    );
  }, []);

  const closeCarPopup = React.useCallback(() => {
    if (!activeCarId) return;
    setActiveCarId(null);
    if (pushedHistoryRef.current) {
      pushedHistoryRef.current = false;
      window.history.back();
    } else if (window.location.pathname.startsWith('/cars/')) {
      window.history.replaceState(null, '', originUrlRef.current || '/cars');
    }
    restoreFocus();
  }, [activeCarId, restoreFocus]);

  React.useEffect(() => {
    const onPopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        setActiveCarId(null);
        restoreFocus();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [restoreFocus]);

  const value = React.useMemo(
    () => ({
      activeCarId,
      carListIds,
      openCarPopup,
      switchCarInPopup,
      closeCarPopup,
    }),
    [activeCarId, carListIds, openCarPopup, switchCarInPopup, closeCarPopup]
  );

  return (
    <CarPopupContext.Provider value={value}>
      {children}
    </CarPopupContext.Provider>
  );
};

export function useCarPopup() {
  const ctx = React.useContext(CarPopupContext);
  if (!ctx) {
    throw new Error('useCarPopup must be used inside CarPopupProvider');
  }
  return ctx;
}

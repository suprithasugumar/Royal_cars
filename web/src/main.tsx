import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { ToastProvider } from '@royal-cars/ui';
import App from './App';
import { fetchBrands, fetchCarById, fetchCars, fetchPublicSettings } from './lib/api';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30 * 1000,
    },
  },
});

// Kick off route-critical API fetches in parallel with lazy chunk loading
const routeCarMatch = window.location.pathname.match(/^\/cars\/([^/]+)$/);
void queryClient.prefetchQuery({
  queryKey: ['settings', 'public'],
  queryFn: fetchPublicSettings,
});
if (routeCarMatch?.[1]) {
  const preId = decodeURIComponent(routeCarMatch[1]);
  void import('./pages/CarDetailPage');
  void queryClient.prefetchQuery({
    queryKey: ['car', preId],
    queryFn: async () => {
      const res = await fetchCarById(preId);
      const lcpUrl =
        res.data?.spinFrames?.[0]?.urlSmall || res.data?.photos?.[0]?.url;
      if (lcpUrl && typeof document !== 'undefined') {
        const link = document.createElement('link');
        link.rel = 'preload';
        link.as = 'image';
        link.href = lcpUrl;
        link.setAttribute('fetchpriority', 'high');
        document.head.appendChild(link);
      }
      return res;
    },
  });
} else if (window.location.pathname === '/') {
  void queryClient.prefetchQuery({
    queryKey: ['cars', 'featured'],
    queryFn: () => fetchCars({ featured: true, status: 'AVAILABLE', limit: 8 }),
  });
  void queryClient.prefetchQuery({
    queryKey: ['brands'],
    queryFn: fetchBrands,
  });
} else if (window.location.pathname === '/cars') {
  void queryClient.prefetchQuery({
    queryKey: ['brands'],
    queryFn: fetchBrands,
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <App />
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);

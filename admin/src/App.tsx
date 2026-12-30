import React from 'react';
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  RouterProvider,
} from 'react-router-dom';
import { AdminLayout } from './components/AdminLayout';
import { AuthProvider, useAuth } from './components/AuthContext';

const LoginPage = React.lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const DashboardPage = React.lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const CarsInventoryPage = React.lazy(() =>
  import('./pages/CarsInventoryPage').then((m) => ({ default: m.CarsInventoryPage }))
);
const CarFormPage = React.lazy(() =>
  import('./pages/CarFormPage').then((m) => ({ default: m.CarFormPage }))
);
const EnquiriesPage = React.lazy(() =>
  import('./pages/EnquiriesPage').then((m) => ({ default: m.EnquiriesPage }))
);
const SettingsPage = React.lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const AccountPage = React.lazy(() =>
  import('./pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);

function RouteFallback() {
  return (
    <div className="rc-container-admin py-10 text-sm text-on-surface-variant">
      Loading view...
    </div>
  );
}

const ProtectedShell: React.FC = () => {
  const { staff, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-background text-sm text-on-surface-variant">
        Checking staff session...
      </div>
    );
  }

  if (!staff) {
    return <Navigate to="/login" replace />;
  }

  return (
    <AdminLayout>
      <React.Suspense fallback={<RouteFallback />}>
        <Outlet />
      </React.Suspense>
    </AdminLayout>
  );
};

const ManagerOnly: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { staff } = useAuth();
  if (!staff || staff.role !== 'MANAGER') {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
};

const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <React.Suspense fallback={<RouteFallback />}>
        <LoginPage />
      </React.Suspense>
    ),
  },
  {
    element: <ProtectedShell />,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '/cars', element: <CarsInventoryPage /> },
      { path: '/cars/new', element: <CarFormPage /> },
      { path: '/cars/:id/edit', element: <CarFormPage /> },
      { path: '/enquiries', element: <EnquiriesPage /> },
      { path: '/account', element: <AccountPage /> },
      {
        path: '/settings',
        element: (
          <ManagerOnly>
            <SettingsPage />
          </ManagerOnly>
        ),
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

export function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}

export default App;

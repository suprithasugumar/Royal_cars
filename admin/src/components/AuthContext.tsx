import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchCurrentStaff,
  loginStaff,
  logoutStaff,
  updateStaffEmail,
  updateStaffPassword,
} from '../lib/api';
import type { StaffUser } from '../lib/types';

interface AuthContextValue {
  staff: StaffUser | null;
  isLoading: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<StaffUser>;
  logout: () => Promise<void>;
  updateEmail: (newEmail: string, currentPassword: string) => Promise<StaffUser>;
  updatePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['auth-me'],
    queryFn: async () => {
      try {
        const res = await fetchCurrentStaff();
        return res.staff;
      } catch {
        return null;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const login = async (email: string, password: string, rememberMe = true) => {
    const res = await loginStaff(email, password, rememberMe);
    queryClient.setQueryData(['auth-me'], res.staff);
    return res.staff;
  };

  const logout = async () => {
    await logoutStaff().catch(() => undefined);
    queryClient.setQueryData(['auth-me'], null);
    queryClient.clear();
  };

  const updateEmail = async (newEmail: string, currentPassword: string) => {
    const res = await updateStaffEmail(newEmail, currentPassword);
    queryClient.setQueryData(['auth-me'], res.staff);
    return res.staff;
  };

  const updatePassword = async (currentPassword: string, newPassword: string) => {
    await updateStaffPassword(currentPassword, newPassword);
    await queryClient.invalidateQueries({ queryKey: ['auth-me'] });
  };

  return (
    <AuthContext.Provider
      value={{
        staff: data ?? null,
        isLoading,
        login,
        logout,
        updateEmail,
        updatePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

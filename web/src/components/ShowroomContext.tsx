import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchPublicSettings } from '../lib/api';
import { DEFAULT_SETTINGS } from '../lib/formatters';
import type { ShowroomSettings } from '../lib/types';

interface ShowroomContextValue {
  settings: ShowroomSettings;
  isLoadingSettings: boolean;
  whatsAppCarName: string | null;
  setWhatsAppCarName: (name: string | null) => void;
  hasBottomBar: boolean;
  setHasBottomBar: (has: boolean) => void;
}

const ShowroomContext = React.createContext<ShowroomContextValue | null>(null);

export const ShowroomProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [whatsAppCarName, setWhatsAppCarName] = React.useState<string | null>(null);
  const [hasBottomBar, setHasBottomBar] = React.useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['public-settings'],
    queryFn: fetchPublicSettings,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const settings = data ?? DEFAULT_SETTINGS;

  return (
    <ShowroomContext.Provider
      value={{
        settings,
        isLoadingSettings: isLoading,
        whatsAppCarName,
        setWhatsAppCarName,
        hasBottomBar,
        setHasBottomBar,
      }}
    >
      {children}
    </ShowroomContext.Provider>
  );
};

export function useShowroom() {
  const ctx = React.useContext(ShowroomContext);
  if (!ctx) {
    throw new Error('useShowroom must be used inside ShowroomProvider');
  }
  return ctx;
}

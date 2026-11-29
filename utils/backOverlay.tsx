import React, { createContext, useContext, useEffect, useRef } from 'react';

export interface BackOverlayRegistry {
  register: (key: string, onClose: () => void) => () => void;
}

export const BackOverlayContext = createContext<BackOverlayRegistry | null>(null);

export const BackOverlayProvider: React.FC<{
  registry: BackOverlayRegistry;
  children: React.ReactNode;
}> = ({ registry, children }) => (
  <BackOverlayContext.Provider value={registry}>{children}</BackOverlayContext.Provider>
);

export const useBackOverlay = (key: string, isOpen: boolean, onClose: () => void) => {
  const registry = useContext(BackOverlayContext);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!registry || !isOpen) return;
    return registry.register(key, () => onCloseRef.current());
  }, [registry, key, isOpen]);
};

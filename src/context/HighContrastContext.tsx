import React, { createContext, useContext, useState, useCallback, type ReactNode } from 'react';

type HighContrastContextType = {
  isHighContrast: boolean;
  toggleHighContrast: () => void;
};

const HighContrastContext = createContext<HighContrastContextType>({
  isHighContrast: false,
  toggleHighContrast: () => {},
});

export function useHighContrast() {
  return useContext(HighContrastContext);
}

type HighContrastProviderProps = {
  children: ReactNode;
};

export function HighContrastProvider({ children }: HighContrastProviderProps) {
  const [isHighContrast, setIsHighContrast] = useState(false);

  const toggleHighContrast = useCallback(() => {
    setIsHighContrast((prev) => !prev);
  }, []);

  return (
    <HighContrastContext.Provider value={{ isHighContrast, toggleHighContrast }}>
      {children}
    </HighContrastContext.Provider>
  );
}

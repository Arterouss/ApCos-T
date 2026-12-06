import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

const PortalContext = createContext(null);

const STORAGE_KEY = "apicos_portal_mode";

export function PortalProvider({ children }) {
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, "adult");
    } catch {
      // ignore storage errors
    }
  }, []);

  const togglePortalMode = useCallback(() => {}, []);

  const [isReaderOpen, setIsReaderOpen] = useState(false);

  return (
    <PortalContext.Provider
      value={{
        mode: "adult",
        togglePortalMode,
        isAdultMode: true,
        isGeneralMode: false,
        isReaderOpen,
        setIsReaderOpen,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
}

export function usePortalMode() {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error("usePortalMode must be used within a PortalProvider");
  }
  return ctx;
}

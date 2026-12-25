import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";

const VaultContext = createContext(null);

const UNLOCKED_SESSION_KEY = "apicos_vault_unlocked";
const AUTOLOCK_KEY = "apicos_vault_autolock_min";

function readAutoLockMinutes() {
  try {
    const val = parseInt(localStorage.getItem(AUTOLOCK_KEY) || "0", 10);
    return Number.isFinite(val) && val >= 0 ? val : 0;
  } catch {
    return 0;
  }
}

export function VaultProvider({ children }) {
  const [hasPin, setHasPin] = useState(null); // null while loading
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [isUnlocked, setIsUnlocked] = useState(() => {
    try {
      return sessionStorage.getItem(UNLOCKED_SESSION_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [isCamouflage, setIsCamouflage] = useState(false);
  const [autoLockMinutes, setAutoLockMinutesState] = useState(readAutoLockMinutes);

  const lastEscRef = useRef(0);
  const autoLockTimerRef = useRef(null);

  const setAutoLockMinutes = useCallback((mins) => {
    const parsed = Math.max(0, parseInt(mins, 10) || 0);
    setAutoLockMinutesState(parsed);
    try {
      localStorage.setItem(AUTOLOCK_KEY, String(parsed));
    } catch {
      // ignore
    }
  }, []);

  const refreshPinStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await axios.get("/api/personal/pin/status");
      if (res.data?.success) {
        const pinExists = Boolean(res.data.hasPin);
        setHasPin(pinExists);
        if (!pinExists) {
          setIsUnlocked(false);
          sessionStorage.removeItem(UNLOCKED_SESSION_KEY);
        }
      }
    } catch (err) {
      console.warn("[Vault] Gagal cek status PIN:", err.message);
      setHasPin(false);
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    refreshPinStatus();
  }, [refreshPinStatus]);

  const lockVault = useCallback(() => {
    setIsUnlocked(false);
    try {
      sessionStorage.removeItem(UNLOCKED_SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  const activateCamouflage = useCallback(() => {
    lockVault();
    setIsCamouflage(true);
  }, [lockVault]);

  const exitCamouflage = useCallback(() => {
    setIsCamouflage(false);
  }, []);

  // Auto-lock vault after configured period of inactivity
  useEffect(() => {
    if (!isUnlocked || autoLockMinutes <= 0) {
      if (autoLockTimerRef.current) clearTimeout(autoLockTimerRef.current);
      return;
    }

    const resetTimer = () => {
      if (autoLockTimerRef.current) clearTimeout(autoLockTimerRef.current);
      autoLockTimerRef.current = setTimeout(() => {
        lockVault();
      }, autoLockMinutes * 60 * 1000);
    };

    const events = ["mousemove", "keydown", "touchstart", "scroll"];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      if (autoLockTimerRef.current) clearTimeout(autoLockTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [isUnlocked, autoLockMinutes, lockVault]);

  // Double-tap Escape anywhere to instantly lock vault and activate Camouflage screen
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        const now = Date.now();
        if (now - lastEscRef.current < 380) {
          activateCamouflage();
          lastEscRef.current = 0;
        } else {
          lastEscRef.current = now;
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activateCamouflage]);

  const verifyPin = useCallback(async (pin) => {
    const res = await axios.post("/api/personal/pin/verify", { pin });
    if (res.data?.success && res.data?.valid) {
      setIsUnlocked(true);
      try {
        sessionStorage.setItem(UNLOCKED_SESSION_KEY, "1");
      } catch {
        // ignore
      }
      return { valid: true };
    }
    return { valid: false };
  }, []);

  const setOrChangePin = useCallback(async ({ currentPin = "", newPin = "" }) => {
    const res = await axios.post("/api/personal/pin/set", { currentPin, newPin });
    if (res.data?.success) {
      const nextHasPin = Boolean(res.data.hasPin);
      setHasPin(nextHasPin);
      if (nextHasPin) {
        setIsUnlocked(true);
        try {
          sessionStorage.setItem(UNLOCKED_SESSION_KEY, "1");
        } catch {
          // ignore
        }
      }
      return { success: true, hasPin: nextHasPin };
    }
    throw new Error(res.data?.error || "Gagal menyimpan PIN.");
  }, []);

  return (
    <VaultContext.Provider
      value={{
        hasPin,
        loadingStatus,
        isUnlocked,
        isCamouflage,
        autoLockMinutes,
        setAutoLockMinutes,
        verifyPin,
        setOrChangePin,
        lockVault,
        activateCamouflage,
        exitCamouflage,
        refreshPinStatus,
      }}
    >
      {children}
    </VaultContext.Provider>
  );
}

export function useVault() {
  const ctx = useContext(VaultContext);
  if (!ctx) {
    throw new Error("useVault must be used within a VaultProvider");
  }
  return ctx;
}

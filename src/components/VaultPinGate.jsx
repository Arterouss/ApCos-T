import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, ShieldCheck, Delete, EyeOff, KeyRound, Loader2, AlertCircle, X } from "lucide-react";
import { useVault } from "../context/VaultContext";

/**
 * Keypad + PIN Gate component that protects Personal Photo & Personal Video menus
 */
export default function VaultPinGate({ children, title = "Menu Pribadi" }) {
  const {
    hasPin,
    loadingStatus,
    isUnlocked,
    verifyPin,
    setOrChangePin,
    activateCamouflage,
  } = useVault();

  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [setupStep, setSetupStep] = useState("create"); // "create" | "confirm"
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isCreating = hasPin === false;

  const submitPin = useCallback(
    async (enteredPin) => {
      if (submitting) return;

      if (isCreating) {
        if (setupStep === "create") {
          if (enteredPin.length < 4 || enteredPin.length > 6) {
            setErrorMsg("PIN harus 4 sampai 6 angka.");
            return;
          }
          setConfirmPin(enteredPin);
          setPin("");
          setSetupStep("confirm");
          setErrorMsg("");
          return;
        }

        if (enteredPin !== confirmPin) {
          setErrorMsg("Konfirmasi PIN tidak cocok. Ulangi lagi.");
          setPin("");
          setConfirmPin("");
          setSetupStep("create");
          return;
        }

        setSubmitting(true);
        setErrorMsg("");
        try {
          await setOrChangePin({ newPin: enteredPin });
          setPin("");
          setConfirmPin("");
          setSetupStep("create");
        } catch (err) {
          setErrorMsg(err.response?.data?.error || err.message || "Gagal menyimpan PIN.");
          setPin("");
        } finally {
          setSubmitting(false);
        }
        return;
      }

      if (enteredPin.length < 4) {
        setErrorMsg("Masukkan minimal 4 angka PIN.");
        return;
      }

      setSubmitting(true);
      setErrorMsg("");
      try {
        const res = await verifyPin(enteredPin);
        if (!res.valid) {
          setErrorMsg("PIN salah. Coba lagi.");
          setPin("");
        }
      } catch (err) {
        setErrorMsg(err.response?.data?.error || "Gagal memverifikasi PIN.");
        setPin("");
      } finally {
        setSubmitting(false);
      }
    },
    [isCreating, setupStep, confirmPin, setOrChangePin, verifyPin, submitting]
  );

  const handleDigit = useCallback(
    (digit) => {
      if (submitting || isUnlocked) return;
      setErrorMsg("");
      setPin((prev) => {
        if (prev.length >= 6) return prev;
        return prev + digit;
      });
    },
    [submitting, isUnlocked]
  );

  const handleBackspace = useCallback(() => {
    if (submitting || isUnlocked) return;
    setErrorMsg("");
    setPin((prev) => prev.slice(0, -1));
  }, [submitting, isUnlocked]);

  // Support physical keyboard input while locked
  useEffect(() => {
    if (isUnlocked || loadingStatus) return;
    const onKeyDown = (e) => {
      if (e.key >= "0" && e.key <= "9") {
        handleDigit(e.key);
      } else if (e.key === "Backspace") {
        handleBackspace();
      } else if (e.key === "Enter" && pin.length >= 4) {
        submitPin(pin);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isUnlocked, loadingStatus, handleDigit, handleBackspace, submitPin, pin]);

  if (loadingStatus) {
    return (
      <div className="min-h-screen bg-surface flex flex-col items-center justify-center text-white gap-3">
        <Loader2 size={32} className="text-accent animate-spin" />
        <p className="text-xs text-gray-400 font-mono uppercase tracking-widest">
          Memeriksa Keamanan Vault...
        </p>
      </div>
    );
  }

  if (isUnlocked) {
    return <>{children}</>;
  }

  const maxDots = 6;
  const digits = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

  return (
    <div className="min-h-screen bg-surface text-white flex items-center justify-center p-4 pb-24 relative overflow-hidden">
      {/* Background Accent */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[55vw] h-[55vw] rounded-full bg-violet-500/[0.07] blur-[150px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50vw] h-[50vw] rounded-full bg-indigo-500/[0.07] blur-[150px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="relative z-10 w-full max-w-sm rounded-3xl p-6 sm:p-7 bg-surface-50/95 backdrop-blur-xl border border-white/[0.08] shadow-lift"
      >
        {/* Top Action: Stealth Button */}
        <div className="flex items-center justify-between mb-4">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
            <Lock size={11} />
            {title}
          </span>
          <button
            type="button"
            onClick={activateCamouflage}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white border border-white/10 transition-all cursor-pointer"
            title="Samarkan layar seketika (Esc 2x)"
          >
            <EyeOff size={11} />
            <span>Kamuflase</span>
          </button>
        </div>

        {/* Icon & Heading */}
        <div className="text-center mb-5">
          <div className="w-14 h-14 rounded-2xl mx-auto mb-3 flex items-center justify-center bg-gradient-to-br from-rose-500/20 to-cyan-500/20 border border-white/10 shadow-lg">
            {isCreating ? (
              <KeyRound size={26} className="text-cyan-400" />
            ) : (
              <ShieldCheck size={26} className="text-rose-400" />
            )}
          </div>

          <h2 className="text-lg font-extrabold text-white">
            {isCreating
              ? setupStep === "create"
                ? "Buat PIN Rahasia Baru"
                : "Konfirmasi PIN Anda"
              : "Masukkan PIN Vault"}
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            {isCreating
              ? setupStep === "create"
                ? "Buat PIN 4–6 angka agar menu pribadi hanya bisa diakses oleh Anda."
                : "Masukkan ulang PIN yang baru saja Anda buat."
              : "Akses foto & video pribadi dilindungi oleh PIN Anda."}
          </p>
        </div>

        {/* PIN Dots */}
        <div className="flex items-center justify-center gap-3 my-5">
          {Array.from({ length: maxDots }).map((_, idx) => {
            const filled = idx < pin.length;
            return (
              <div
                key={idx}
                className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                  filled
                    ? "bg-cyan-400 scale-110 shadow-[0_0_12px_rgba(0,229,255,0.7)]"
                    : idx < 4
                    ? "bg-white/15 border border-white/25"
                    : "bg-white/5 border border-white/10"
                }`}
              />
            );
          })}
        </div>

        {/* Error Box */}
        <AnimatePresence>
          {errorMsg && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mb-4 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-center gap-1.5 text-center"
            >
              <AlertCircle size={13} className="shrink-0" />
              <span>{errorMsg}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2.5 mb-4">
          {digits.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              disabled={submitting}
              className="h-12 rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] active:scale-95 border border-white/[0.07] text-lg font-bold text-white transition-all cursor-pointer"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setPin("");
              setErrorMsg("");
            }}
            disabled={submitting}
            className="h-12 rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] active:scale-95 border border-white/[0.06] text-xs font-semibold text-gray-400 hover:text-white transition-all cursor-pointer"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => handleDigit("0")}
            disabled={submitting}
            className="h-12 rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] active:scale-95 border border-white/[0.07] text-lg font-bold text-white transition-all cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            disabled={submitting}
            className="h-12 rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] active:scale-95 border border-white/[0.06] flex items-center justify-center text-gray-300 hover:text-white transition-all cursor-pointer"
            aria-label="Hapus angka"
          >
            <Delete size={18} />
          </button>
        </div>

        {/* Submit Button */}
        <button
          type="button"
          onClick={() => submitPin(pin)}
          disabled={pin.length < 4 || submitting}
          className="w-full py-3 rounded-2xl font-bold text-sm text-black bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 active:scale-98 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
        >
          {submitting ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              <span>Memproses...</span>
            </>
          ) : isCreating ? (
            <span>{setupStep === "create" ? "Lanjut Konfirmasi" : "Simpan PIN & Buka Vault"}</span>
          ) : (
            <span>Buka Vault</span>
          )}
        </button>
      </motion.div>
    </div>
  );
}

/**
 * Modal untuk mengubah PIN Vault dari dalam halaman Foto/Video Pribadi
 */
export function ChangePinModal({ isOpen, onClose, onSuccess }) {
  const { hasPin, setOrChangePin } = useVault();
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!/^\d{4,6}$/.test(newPin)) {
      setError("PIN baru harus 4–6 digit angka.");
      return;
    }
    if (newPin !== confirmPin) {
      setError("Konfirmasi PIN baru tidak cocok.");
      return;
    }

    setSaving(true);
    try {
      await setOrChangePin({ currentPin, newPin });
      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
      onSuccess?.("PIN Vault berhasil diperbarui.");
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Gagal memperbarui PIN.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-[rgb(0_0_0/0.6)] backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-3xl p-6 bg-surface-50 border border-white/[0.08] shadow-lift space-y-4 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound size={18} className="text-cyan-400" />
            <h3 className="text-sm font-bold">Ubah PIN Vault Pribadi</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {hasPin && (
            <div>
              <label className="text-xs text-gray-400 block mb-1">PIN Saat Ini</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ""))}
                placeholder="••••"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10 focus:border-cyan-500/50 text-sm tracking-widest outline-none"
              />
            </div>
          )}

          <div>
            <label className="text-xs text-gray-400 block mb-1">PIN Baru (4–6 angka)</label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
              placeholder="••••"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10 focus:border-cyan-500/50 text-sm tracking-widest outline-none"
            />
          </div>

          <div>
            <label className="text-xs text-gray-400 block mb-1">Konfirmasi PIN Baru</label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ""))}
              placeholder="••••"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10 focus:border-cyan-500/50 text-sm tracking-widest outline-none"
            />
          </div>

          {error && (
            <p className="text-xs text-rose-400 flex items-center gap-1.5">
              <AlertCircle size={13} />
              <span>{error}</span>
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-300 bg-white/5 hover:bg-white/10 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-bold text-black bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Menyimpan..." : "Simpan PIN"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

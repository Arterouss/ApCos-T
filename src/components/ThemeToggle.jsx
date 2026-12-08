import { motion, AnimatePresence } from "framer-motion";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

/**
 * Tombol ganti tema.
 * variant="icon"    → tombol bulat kecil (top bar HP)
 * variant="segment" → segmented control Gelap / Terang (sidebar)
 */
export default function ThemeToggle({ variant = "icon", className = "" }) {
  const { theme, setTheme, toggleTheme } = useTheme();
  const isLight = theme === "light";

  if (variant === "segment") {
    return (
      <div
        className={`relative grid grid-cols-2 p-1 rounded-xl bg-white/[0.04] border border-white/[0.07] ${className}`}
        role="radiogroup"
        aria-label="Pilih tema"
      >
        {[
          { key: "dark", label: "Gelap", Icon: Moon },
          { key: "light", label: "Terang", Icon: Sun },
        ].map(({ key, label, Icon }) => {
          const active = theme === key;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setTheme(key)}
              className={`relative z-10 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                active ? "text-white" : "text-gray-400 hover:text-white"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="theme-segment-pill"
                  className="absolute inset-0 rounded-lg bg-surface-50 shadow-soft border border-white/[0.08]"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}
              <Icon size={13} className="relative" />
              <span className="relative">{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`icon-btn overflow-hidden ${className}`}
      aria-label={isLight ? "Ganti ke tema gelap" : "Ganti ke tema terang"}
      title={isLight ? "Tema gelap" : "Tema terang"}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={{ y: 14, opacity: 0, rotate: -45 }}
          animate={{ y: 0, opacity: 1, rotate: 0 }}
          exit={{ y: -14, opacity: 0, rotate: 45 }}
          transition={{ duration: 0.2 }}
          className="flex"
        >
          {isLight ? <Moon size={18} /> : <Sun size={18} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

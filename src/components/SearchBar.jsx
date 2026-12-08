import React from "react";
import { motion } from "framer-motion";
import { Search, X } from "lucide-react";

const SearchBar = ({
  value,
  onChange,
  placeholder = "Cari judul, tag, atau kata kunci...",
  className = "",
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={`relative w-full ${className}`}
    >
      <div className="relative group">
        <div className="absolute inset-y-0 left-3.5 flex items-center pointer-events-none transition-colors duration-200 text-gray-500 group-focus-within:text-accent-soft">
          <Search size={18} />
        </div>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="glass-input w-full py-2.5 sm:py-3 pl-10 pr-10 text-sm sm:text-base text-white placeholder-gray-500 focus:outline-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="absolute inset-y-0 right-3 flex items-center text-gray-500 hover:text-white transition-colors cursor-pointer"
            aria-label="Hapus pencarian"
          >
            <X size={16} />
          </button>
        )}
      </div>
    </motion.div>
  );
};

export default SearchBar;

import React from "react";
import { BookOpen, CheckCircle2, FileCode2, ArrowLeft } from "lucide-react";
import { useVault } from "../context/VaultContext";

/**
 * Layar Kamuflase / Panic Mode (dipicu dari tombol Kamuflase atau tekan Esc 2x cepat).
 * Langsung mengunci vault dan menutupi layar dengan tampilan catatan kuliah netral.
 */
export default function CamouflageOverlay() {
  const { isCamouflage, exitCamouflage } = useVault();

  if (!isCamouflage) return null;

  return (
    <div className="fixed inset-0 z-[99999] bg-slate-50 text-slate-800 overflow-y-auto p-6 sm:p-10 font-sans">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
              <BookOpen size={20} />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                Rangkuman Kuliah — Pemrograman Web & Basis Data
              </h1>
              <p className="text-xs text-slate-500">
                Modul Pertemuan 8 • Arsitektur REST API & Sinkronisasi State
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={exitCamouflage}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Kembali</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-2">
            <div className="flex items-center gap-2 text-blue-600 font-semibold text-sm">
              <FileCode2 size={16} />
              <span>1. Konsep RESTful Endpoint</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Implementasi API stateless menggunakan metode HTTP standar (GET, POST, PUT, DELETE) dengan format pertukaran data JSON dan validasi skema pada layer controller.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-2">
            <div className="flex items-center gap-2 text-emerald-600 font-semibold text-sm">
              <CheckCircle2 size={16} />
              <span>2. Optimasi Performa Frontend</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Teknik code-splitting berbasis rute dengan React.lazy dan Suspense mampu menekan ukuran bundel awal sehingga waktu muat halaman meningkat signifikan.
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-slate-800">Daftar Tugas Mingguan</h2>
          <ul className="text-xs text-slate-600 space-y-2 list-disc pl-5">
            <li>Normalisasi tabel relasional dan pembuatan indeks pada koleksi dokumen.</li>
            <li>Implementasi hashing SHA-256 untuk autentikasi kredensial sisi server.</li>
            <li>Pengujian responsivitas tata letak pada viewport desktop dan seluler.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

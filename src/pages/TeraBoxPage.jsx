import React, { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import Hls from "hls.js";
import {
  Cloud,
  Play,
  Download,
  Folder,
  FileVideo,
  FileImage,
  File as FileIcon,
  Loader2,
  Link2,
  Lock,
  KeyRound,
  History,
  Trash2,
  ExternalLink,
  AlertTriangle,
  RotateCcw,
  RotateCw,
  ChevronRight,
  Settings2,
  Check,
  X,
} from "lucide-react";
import { CatalogHeader } from "../components/ui/CatalogKit";
import {
  resolveTeraBoxLink,
  fetchTeraBoxStreams,
  getSavedTeraBoxCookie,
  saveTeraBoxCookie,
  getTeraBoxHistory,
  addTeraBoxHistory,
  removeTeraBoxHistory,
} from "../services/teraboxService";
import { recordWatchHistory } from "../hooks/useWatchHistory";

export default function TeraBoxPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialUrl = searchParams.get("url") || "";

  const [shareInput, setShareInput] = useState(initialUrl);
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);

  const [cookieInput, setCookieInput] = useState(() => getSavedTeraBoxCookie());
  const [showSettings, setShowSettings] = useState(false);
  const [cookieSavedNotice, setCookieSavedNotice] = useState(false);

  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState(null);
  const [errorFlags, setErrorFlags] = useState({});
  const [shareMeta, setShareMeta] = useState(null);
  const [dirStack, setDirStack] = useState([]);

  const [activeFile, setActiveFile] = useState(null);
  const [streams, setStreams] = useState([]);
  const [selectedStreamIdx, setSelectedStreamIdx] = useState(0);
  const [streamLoading, setStreamLoading] = useState(false);
  const [videoError, setVideoError] = useState(null);

  const [history, setHistory] = useState(() => getTeraBoxHistory());

  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const autoLoadedRef = useRef(false);

  const playFile = useCallback(
    async (file, metaSnapshot) => {
      const meta = metaSnapshot || shareMeta;
      if (!file || file.isDir) return;

      setActiveFile(file);
      setStreams([]);
      setSelectedStreamIdx(0);
      setVideoError(null);
      setStreamLoading(true);

      try {
        const res = await fetchTeraBoxStreams(
          {
            host: meta?.host,
            fs_id: file.fs_id,
            filename: file.name,
            uk: meta?.uk,
            shareid: meta?.shareid,
            sign: meta?.sign,
            timestamp: meta?.timestamp,
            jsToken: meta?.jsToken,
            randsk: meta?.randsk,
            dlink: file.dlink,
            directStreamUrl: file.directStreamUrl,
          },
          cookieInput
        );
        const list = res?.streams || [];
        setStreams(list);
        if (list.length === 0) {
          setVideoError(
            res?.needsCookie
              ? "Stream memerlukan cookie akun TeraBox (ndus). Buka Pengaturan Cookie di atas atau buka link langsung."
              : "TeraBox tidak mengembalikan stream yang dapat diputar untuk file ini."
          );
        }
      } catch (err) {
        setVideoError(
          err.response?.data?.error || err.message || "Gagal menyiapkan pemutar video."
        );
      } finally {
        setStreamLoading(false);
      }
    },
    [shareMeta, cookieInput]
  );

  const handleResolve = useCallback(
    async (overrideUrl, dir = "", stackUpdate = null) => {
      const targetUrl = String(overrideUrl ?? shareInput).trim();
      if (!targetUrl) {
        setResolveError("Tempel link share TeraBox terlebih dahulu.");
        return;
      }

      setResolving(true);
      setResolveError(null);
      setErrorFlags({});
      setNeedsPassword(false);

      try {
        const data = await resolveTeraBoxLink({
          url: targetUrl,
          pwd: password,
          dir,
          cookie: cookieInput,
        });

        setShareMeta(data);
        if (stackUpdate !== null) {
          setDirStack(stackUpdate);
        } else if (!dir) {
          setDirStack([]);
        }

        const updatedHist = addTeraBoxHistory({
          url: data.canonicalUrl || targetUrl,
          title: data.title || data.files?.[0]?.name || targetUrl,
          count: data.files?.length || 0,
        });
        setHistory(updatedHist);
        recordWatchHistory({
          id: `terabox-${data.canonicalUrl || targetUrl}`,
          link: `/terabox?url=${encodeURIComponent(data.canonicalUrl || targetUrl)}`,
          title: data.title || data.files?.[0]?.name || "TeraBox Share",
          cover_url: data.files?.find((f) => f.thumb)?.thumb || null,
          type: "TeraBox",
          source: "TeraBox",
        });

        if (!dir) {
          setSearchParams({ url: targetUrl }, { replace: true });
        }

        // Auto-select first video when resolving root or folder
        const firstVideo = (data.files || []).find((f) => f.isVideo);
        if (firstVideo) {
          playFile(firstVideo, data);
        } else if (!dir) {
          setActiveFile(null);
          setStreams([]);
        }
      } catch (err) {
        const payload = err.response?.data || {};
        setResolveError(payload.error || err.message || "Gagal membuka link TeraBox.");
        setErrorFlags({
          blocked: Boolean(payload.blocked),
          needsCookie: Boolean(payload.needsCookie),
        });
        if (payload.needsPassword) {
          setNeedsPassword(true);
        }
      } finally {
        setResolving(false);
      }
    },
    [shareInput, password, cookieInput, setSearchParams, playFile]
  );

  useEffect(() => {
    if (initialUrl && !autoLoadedRef.current) {
      autoLoadedRef.current = true;
      handleResolve(initialUrl);
    }
  }, [initialUrl, handleResolve]);

  // Attach HLS or native MP4 stream to <video>
  const currentStream = streams[selectedStreamIdx] || null;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !currentStream?.url) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const handleVideoErr = () => {
      setVideoError("Pemutar gagal memuat stream video. Coba ganti kualitas atau unduh langsung.");
    };

    if (currentStream.type === "hls" && Hls.isSupported()) {
      const savedCookie = cookieInput.trim();
      const hls = new Hls({
        xhrSetup: savedCookie
          ? (xhr, xhrUrl) => {
              xhr.open("GET", xhrUrl, true);
              xhr.setRequestHeader("x-terabox-cookie", savedCookie);
            }
          : undefined,
        enableWorker: false,
        lowLatencyMode: false,
        backBufferLength: 90,
      });

      hls.loadSource(currentStream.url);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setVideoError(null);
        video.play().catch(() => {});
      });

      hls.on(Hls.Events.ERROR, (_, d) => {
        if (d.fatal) {
          if (d.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else if (d.type === Hls.ErrorTypes.NETWORK_ERROR) {
            setVideoError("Stream HLS terputus. Coba pilih Direct MP4 atau perbarui cookie.");
            hls.destroy();
          } else {
            setVideoError("Gagal memutar stream HLS.");
            hls.destroy();
          }
        }
      });

      hlsRef.current = hls;
    } else {
      video.src = currentStream.url;
      video.addEventListener("error", handleVideoErr);
      video.play().catch(() => {});
    }

    return () => {
      video.removeEventListener("error", handleVideoErr);
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [currentStream]);

  const seekBy = (delta) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, Math.min(el.duration || Infinity, (el.currentTime || 0) + delta));
  };

  const handleOpenFolder = (folder) => {
    const nextStack = [...dirStack, { name: folder.name, path: folder.path }];
    handleResolve(shareMeta?.canonicalUrl || shareInput, folder.path, nextStack);
  };

  const handleBreadcrumb = (index) => {
    if (index < 0) {
      handleResolve(shareMeta?.canonicalUrl || shareInput, "", []);
      return;
    }
    const target = dirStack[index];
    handleResolve(shareMeta?.canonicalUrl || shareInput, target.path, dirStack.slice(0, index + 1));
  };

  const handleSaveCookie = (e) => {
    e.preventDefault();
    saveTeraBoxCookie(cookieInput);
    setCookieSavedNotice(true);
    setTimeout(() => setCookieSavedNotice(false), 2500);
  };

  const files = shareMeta?.files || [];
  const mp4Fallback = streams.find((s) => s.downloadUrl);

  return (
    <div className="min-h-screen text-white pb-24 pt-5 md:pt-7 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <CatalogHeader
          badge="TeraBox Watch Player"
          icon={Cloud}
          title="TeraBox Watch"
          subtitle="Tempel link share TeraBox (terabox.com, 1024terabox, teraboxapp, 4funbox) untuk memutar video atau melihat daftar file langsung."
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleResolve();
            }}
            className="space-y-3"
          >
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Link2
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
                />
                <input
                  type="text"
                  value={shareInput}
                  onChange={(e) => setShareInput(e.target.value)}
                  placeholder="https://1024terabox.com/s/1... atau https://terabox.com/s/..."
                  className="w-full h-11 pl-10 pr-9 rounded-2xl bg-surface-200 border border-white/[0.08] text-sm text-white placeholder-gray-500 focus:outline-none focus:border-accent/50"
                />
                {shareInput && (
                  <button
                    type="button"
                    aria-label="Hapus link"
                    onClick={() => {
                      setShareInput("");
                      setSearchParams({}, { replace: true });
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-white cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={resolving}
                className="btn-primary h-11 px-6 rounded-2xl text-sm shrink-0 disabled:opacity-60"
              >
                {resolving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Memuat...</span>
                  </>
                ) : (
                  <>
                    <Play size={15} className="fill-current" />
                    <span>Buka &amp; Putar</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowSettings((v) => !v)}
                className={`h-11 px-4 rounded-2xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all shrink-0 cursor-pointer ${
                  showSettings || cookieInput
                    ? "bg-accent/15 border-accent/40 text-accent-soft"
                    : "bg-surface-200 border-white/[0.08] text-gray-300 hover:text-white"
                }`}
              >
                <Settings2 size={15} />
                <span>{cookieInput ? "Cookie Aktif" : "Cookie ndus"}</span>
              </button>
            </div>

            {needsPassword && (
              <div className="flex flex-col sm:flex-row gap-2 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25">
                <div className="relative flex-1">
                  <KeyRound
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-400"
                  />
                  <input
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password / kode ekstraksi (4 karakter)..."
                    className="w-full h-9 pl-9 pr-3 rounded-xl bg-black/40 border border-amber-500/30 text-xs text-white placeholder-gray-400 focus:outline-none"
                  />
                </div>
                <button type="submit" className="btn-primary h-9 px-4 text-xs">
                  Verifikasi Password
                </button>
              </div>
            )}
          </form>

          {/* Optional ndus Cookie Drawer */}
          {showSettings && (
            <form
              onSubmit={handleSaveCookie}
              className="mt-3 p-4 rounded-2xl bg-surface-200/80 border border-white/[0.08] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Lock size={13} className="text-accent-soft" />
                  Cookie Akun TeraBox (ndus) — Opsional
                </span>
                <span className="text-[11px] text-gray-400">
                  Disimpan lokal di browser kamu (atau atur <code className="text-gray-200">TERABOX_COOKIE</code> di .env server)
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  value={cookieInput}
                  onChange={(e) => setCookieInput(e.target.value)}
                  placeholder="Tempel nilai cookie ndus=... (dari DevTools saat login terabox.com)"
                  className="flex-1 h-9 px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-accent/50"
                />
                <button
                  type="submit"
                  className="px-4 h-9 rounded-xl bg-accent text-white text-xs font-bold hover:opacity-90 cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  {cookieSavedNotice ? <Check size={14} /> : null}
                  <span>{cookieSavedNotice ? "Tersimpan" : "Simpan Cookie"}</span>
                </button>
                {cookieInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setCookieInput("");
                      saveTeraBoxCookie("");
                    }}
                    className="px-3 h-9 rounded-xl bg-white/5 hover:bg-rose-500/20 text-gray-300 hover:text-rose-300 text-xs font-semibold cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </form>
          )}
        </CatalogHeader>

        {/* Error Alert */}
        {resolveError && (
          <div className="rounded-3xl bg-rose-950/30 border border-rose-500/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle size={20} className="text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white">Gagal Memuat Link TeraBox</h3>
                <p className="text-xs text-gray-300 leading-relaxed">{resolveError}</p>
                {errorFlags.blocked ? (
                  <p className="text-[11px] text-amber-300 leading-relaxed">
                    Catatan: IP server Vercel sering diblokir verifikasi slider TeraBox. Kamu bisa membuka link asli di browser, menjalankan server di perangkat lokal (`npm start`), atau memasang API resolver pihak ketiga di `TERABOX_RESOLVER_URL` (.env / Vercel).
                  </p>
                ) : errorFlags.needsCookie ? (
                  <p className="text-[11px] text-amber-300">
                    Tip: Klik tombol <strong>Cookie ndus</strong> di atas untuk memasukkan cookie akun TeraBox kamu agar akses stream lebih lancar.
                  </p>
                ) : null}
              </div>
            </div>

            {shareInput && (
              <a
                href={shareMeta?.canonicalUrl || (shareInput.startsWith("http") ? shareInput : `https://1024terabox.com/s/${shareInput}`)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-ghost text-xs shrink-0 border border-white/15"
              >
                <span>Buka Link Asli</span>
                <ExternalLink size={13} />
              </a>
            )}
          </div>
        )}

        {/* Active Video Player */}
        {activeFile && (
          <div className="theme-dark rounded-3xl overflow-hidden bg-[#0a0a0f] ring-1 ring-white/[0.08] shadow-lift">
            <div className="relative aspect-video bg-black flex items-center justify-center">
              {streamLoading ? (
                <div className="flex flex-col items-center gap-2.5 text-gray-300">
                  <Loader2 size={32} className="text-accent animate-spin" />
                  <span className="text-xs">Menyiapkan stream TeraBox...</span>
                </div>
              ) : currentStream?.url && !videoError ? (
                <video
                  ref={videoRef}
                  key={currentStream.url}
                  poster={activeFile.thumb || undefined}
                  controls
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="p-6 text-center max-w-md space-y-3">
                  <FileVideo size={36} className="text-rose-400 mx-auto" />
                  <p className="text-xs sm:text-sm text-gray-200">
                    {videoError || "Stream tidak tersedia."}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {streams.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setVideoError(null);
                          setSelectedStreamIdx((prev) => (prev + 1) % streams.length);
                        }}
                        className="btn-primary text-xs py-2 px-4"
                      >
                        Coba Kualitas Lain
                      </button>
                    )}
                    {shareMeta?.canonicalUrl && (
                      <a
                        href={shareMeta.canonicalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-ghost text-xs border border-white/15"
                      >
                        <span>Buka di TeraBox</span>
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Player Controls & Quality Bar */}
            <div className="px-4 py-3 bg-[#101018] border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-white truncate">{activeFile.name}</p>
                <p className="text-[11px] text-gray-400">{activeFile.sizeLabel}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {currentStream?.url && !videoError && (
                  <>
                    <button
                      type="button"
                      onClick={() => seekBy(-10)}
                      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-gray-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
                      title="Mundur 10 detik"
                    >
                      <RotateCcw size={12} /> 10s
                    </button>
                    <button
                      type="button"
                      onClick={() => seekBy(10)}
                      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-gray-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
                      title="Maju 10 detik"
                    >
                      10s <RotateCw size={12} />
                    </button>
                  </>
                )}

                {streams.map((s, idx) => (
                  <button
                    key={`${s.quality}-${idx}`}
                    type="button"
                    onClick={() => {
                      setVideoError(null);
                      setSelectedStreamIdx(idx);
                    }}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                      idx === selectedStreamIdx
                        ? "bg-violet-600 text-white"
                        : "bg-white/10 text-gray-300 hover:text-white"
                    }`}
                  >
                    {s.quality}
                  </button>
                ))}

                {mp4Fallback?.downloadUrl && (
                  <a
                    href={mp4Fallback.downloadUrl}
                    download={activeFile.name}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/80 hover:bg-emerald-600 text-white font-semibold"
                  >
                    <Download size={12} /> Unduh
                  </a>
                )}
              </div>
            </div>
          </div>
        )}

        {/* File & Folder List */}
        {shareMeta && (
          <section className="rounded-3xl bg-surface-50 border border-white/[0.07] p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => handleBreadcrumb(-1)}
                  className="font-bold text-accent-soft hover:underline cursor-pointer"
                >
                  Root ({files.length})
                </button>
                {dirStack.map((d, i) => (
                  <React.Fragment key={d.path}>
                    <ChevronRight size={13} className="text-gray-500" />
                    <button
                      type="button"
                      onClick={() => handleBreadcrumb(i)}
                      className="font-semibold text-gray-300 hover:text-white cursor-pointer"
                    >
                      {d.name}
                    </button>
                  </React.Fragment>
                ))}
              </div>

              <a
                href={shareMeta.canonicalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-gray-400 hover:text-white inline-flex items-center gap-1"
              >
                <span>Buka Link Sumber</span>
                <ExternalLink size={12} />
              </a>
            </div>

            {files.length === 0 ? (
              <p className="text-xs text-gray-400 py-8 text-center">
                Folder ini kosong atau tidak ada file yang dapat ditampilkan.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {files.map((item) => {
                  const isActive = activeFile?.fs_id === item.fs_id;
                  const Icon = item.isDir
                    ? Folder
                    : item.isVideo
                      ? FileVideo
                      : item.isImage
                        ? FileImage
                        : FileIcon;

                  return (
                    <button
                      key={`${item.fs_id}-${item.name}`}
                      type="button"
                      onClick={() =>
                        item.isDir ? handleOpenFolder(item) : playFile(item, shareMeta)
                      }
                      className={`group text-left p-3 rounded-2xl border transition-all flex items-center gap-3 cursor-pointer ${
                        isActive
                          ? "bg-accent/15 border-accent/40 shadow-soft"
                          : "bg-surface-200/70 border-white/[0.06] hover:border-white/20 hover:bg-surface-200"
                      }`}
                    >
                      <div className="w-14 h-14 rounded-xl bg-black/40 overflow-hidden flex items-center justify-center shrink-0">
                        {item.thumb ? (
                          <img
                            src={item.thumb}
                            alt={item.name}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <Icon
                            size={22}
                            className={
                              item.isDir
                                ? "text-amber-400"
                                : item.isVideo
                                  ? "text-accent-soft"
                                  : "text-gray-400"
                            }
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs sm:text-[13px] font-bold text-white line-clamp-2 group-hover:text-accent-soft transition-colors">
                          {item.name}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] text-gray-400">
                          <span>{item.sizeLabel}</span>
                          {item.isVideo && (
                            <span className="px-1.5 py-0.5 rounded bg-accent/20 text-accent-soft font-semibold text-[10px]">
                              Video
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Saved Link History */}
        {history.length > 0 && (
          <section className="rounded-3xl bg-surface-50 border border-white/[0.07] p-4 sm:p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <History size={15} className="text-accent-soft" />
                Riwayat Link TeraBox
              </h2>
              <span className="text-[11px] text-gray-500">{history.length} tersimpan</span>
            </div>

            <div className="divide-y divide-white/[0.05]">
              {history.map((h) => (
                <div
                  key={h.url}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShareInput(h.url);
                      handleResolve(h.url);
                    }}
                    className="min-w-0 flex-1 text-left group cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-gray-200 group-hover:text-accent-soft truncate">
                      {h.title}
                    </p>
                    <p className="text-[11px] text-gray-500 truncate">{h.url}</p>
                  </button>

                  <button
                    type="button"
                    aria-label="Hapus riwayat"
                    onClick={() => setHistory(removeTeraBoxHistory(h.url))}
                    className="p-1.5 rounded-lg text-gray-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

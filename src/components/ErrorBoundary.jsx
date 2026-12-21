import React from "react";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("[ErrorBoundary]", error, info?.componentStack);
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null });
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = "/";
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const message =
      this.state.error?.message || "Terjadi kesalahan tak terduga saat memuat tampilan ini.";

    return (
      <div className="min-h-[65vh] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl bg-surface-50 border border-white/[0.08] p-7 text-center space-y-4 shadow-lift">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center">
            <AlertTriangle size={28} />
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display font-extrabold text-lg text-white">
              Tampilan Mengalami Gangguan
            </h2>
            <p className="text-xs text-gray-400 leading-relaxed break-words">
              {message}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={this.handleRetry}
              className="btn-primary text-xs py-2.5 px-4 cursor-pointer"
            >
              <RotateCcw size={14} />
              <span>Coba Lagi</span>
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="btn-ghost text-xs py-2.5 px-4 border border-white/10 cursor-pointer"
            >
              <Home size={14} />
              <span>Beranda</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}

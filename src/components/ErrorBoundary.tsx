import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let readable = 'An unexpected interface error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.operationType) {
        readable = `Unable to ${parsed.operationType} data in ${parsed.path || 'database'}. Verify your account permissions and try again.`;
      }
    } catch {
      if (error.message.toLowerCase().includes('quota exceeded')) {
        readable = 'Daily Firestore free-tier quota exceeded. Quotas reset at midnight Pacific.';
      } else {
        readable = error.message || readable;
      }
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#080B18] text-slate-900 dark:text-[#F8FAFF] p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-[#293750] bg-white dark:bg-[#151F35] p-8 text-center kora-screen-enter">
            <img
              src="/assets/korastore-icon.png"
              alt="KoraStore"
              className="w-14 h-14 rounded-[22%] object-contain bg-black mx-auto mb-4"
            />
            <div className="w-10 h-10 rounded-xl bg-red-500/10 text-red-500 flex items-center justify-center mx-auto mb-3">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold mb-2">Something went wrong</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
              {this.state.message}
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload KoraStore
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

import { Component, type ErrorInfo, type ReactNode } from "react";
import { APP_BACKGROUND } from "../utils/styles";

interface ErrorBoundaryState {
  failed: boolean;
}

/** Last line of defence: an unexpected render error shows a recovery screen instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Unhandled UI error", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className={`min-h-screen flex items-center justify-center px-4 ${APP_BACKGROUND}`}>
        <div className="text-center max-w-xs">
          <h1 className="text-lg font-semibold text-brand-text">حدث خطأ غير متوقع</h1>
          <p className="text-sm text-brand-muted mt-2">يرجى إعادة تحميل الصفحة. إذا استمرت المشكلة تواصل مع المسؤول.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 px-5 py-2 rounded-xl text-sm font-semibold text-white bg-brand-primary hover:bg-brand-primary-hover transition-colors"
          >
            إعادة تحميل الصفحة
          </button>
        </div>
      </div>
    );
  }
}

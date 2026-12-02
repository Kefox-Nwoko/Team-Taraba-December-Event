import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  friendlyMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    friendlyMessage: 'Something unexpected happened while syncing your potluck roster.',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let friendlyMessage = 'Something unexpected happened while syncing your potluck roster.';

    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('quota exceeded')) {
          friendlyMessage =
            'Daily database quota has been reached. Please try again tomorrow or contact the organizer.';
        } else if (parsed.error.toLowerCase().includes('permission')) {
          friendlyMessage =
            'You do not have permission for this action. Please sign in with a verified Google account or contact the organizer.';
        }
      }
    } catch {
      if (error.message.toLowerCase().includes('offline')) {
        friendlyMessage = 'Unable to reach the potluck database right now. Check your connection and reload.';
      }
    }

    return {
      hasError: true,
      friendlyMessage,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4 text-[#17211B]">
          <div className="w-full max-w-md rounded-xl border border-[#E6E4DD] bg-white p-6 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-lg font-bold text-[#17211B]">
              Team Taraba Potluck Coordinator
            </h1>
            <p className="text-sm leading-relaxed text-[#4F5E55]">
              {this.state.friendlyMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#154D32] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F3824] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reload Page</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

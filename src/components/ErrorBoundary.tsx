import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  friendlyMessage: string;
}

function extractFriendlyErrorMessage(error: Error): string {
  const raw = error.message || "";
  if (raw.includes("Quota exceeded")) {
    return "The free-tier daily database quota has been reached. Quota resets at midnight Pacific.";
  }
  if (raw.includes("Missing or insufficient permissions")) {
    return "Your session does not have permission to perform that action. Please sign in again.";
  }
  return "Something unexpected happened while loading your workspace. Please reload and try again.";
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      friendlyMessage: "",
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      friendlyMessage: extractFriendlyErrorMessage(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Application ErrorBoundary caught error:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#EDE9FE] px-4 text-[#0F172A] transition-colors duration-200 dark:bg-[#0F172A] dark:text-[#FFFFFF]">
          <div className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-8 dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#DC2626]/10 text-[#DC2626] dark:bg-[#DC2626]/20 dark:text-[#F87171]">
              <AlertCircle className="h-5 w-5" />
            </div>
            <h1 className="mt-4 font-display text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              Workspace Interrupted
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-[#CBD5E1]">
              {this.state.friendlyMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer transition-colors duration-200 hover:bg-[#6D28D9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE]"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Reload TalentMatch AI</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

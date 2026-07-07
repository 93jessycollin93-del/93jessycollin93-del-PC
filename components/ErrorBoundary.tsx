import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCcw } from 'lucide-react';

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends React.Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in component:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
         return this.props.fallback;
      }
      return (
        <div className="flex flex-col items-center justify-center h-full w-full bg-zinc-950 p-6 text-center text-zinc-300">
          <AlertTriangle className="w-12 h-12 text-rose-500 mb-4" />
          <h2 className="text-lg font-bold text-white mb-2">Application Crash Detected</h2>
          <p className="text-sm text-zinc-400 max-w-md mb-6">
            A critical error occurred while rendering this application. The system's fail-safe mechanism has isolated the failure to prevent it from affecting the entire OS environment.
          </p>
          <div className="bg-zinc-900 p-4 rounded text-left text-xs text-rose-400 font-mono overflow-auto max-w-full w-full mb-6 border border-zinc-800">
            {this.state.error?.toString()}
          </div>
          <button
            className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded transition-colors"
            onClick={() => this.setState({ hasError: false, error: undefined })}
          >
            <RefreshCcw size={16} />
            Attempt Recovery
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

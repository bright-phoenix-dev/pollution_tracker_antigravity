import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Top-level error boundary preventing white-screen crashes.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(
      '[clear-air] UI error boundary caught error:',
      error.message,
      info.componentStack,
    );
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="page-container">
          <div className="card" role="alert">
            <h1>Something went wrong</h1>
            <p>
              Clear Air ran into an unexpected display error. Your profile data
              stays saved on your device.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => this.setState({ hasError: false })}
            >
              Reload view
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

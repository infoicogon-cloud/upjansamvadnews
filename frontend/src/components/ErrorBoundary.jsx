import { Component } from 'react';

/** Catches rendering errors so one broken widget never blanks the whole page. */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[ui] Render error:', error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="font-display text-3xl font-bold text-brand">यह हिस्सा लोड नहीं हो सका / This section could not load</p>
        <p className="mt-2 text-muted">Something went wrong while showing this page.</p>
        <pre className="mt-4 overflow-x-auto rounded bg-mist p-3 text-left text-xs text-ink-2">{String(this.state.error?.message || this.state.error)}</pre>
        <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-md bg-brand px-4 py-2 font-semibold text-white">Reload page</button>
      </div>
    );
  }
}

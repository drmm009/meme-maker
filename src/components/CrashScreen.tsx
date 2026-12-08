// What shows when the app breaks: a calm note and a way back, in place of a blank page. It wraps the
// whole app (main.jsx) and sends a short crash report (utils/crashReport.ts). Saves are in the
// browser's storage, which a crash doesn't touch.
import { Component } from 'react';
import type { ReactNode } from 'react';
import { reportCrash } from '../utils/crashReport';
import './crashScreen.css';

export default class CrashScreen extends Component<{ children: ReactNode }, { error: unknown; broken: boolean }> {
  state = { error: null as unknown, broken: false };

  static getDerivedStateFromError(error: unknown) {
    return { error, broken: true };
  }

  componentDidCatch(error: unknown) {
    reportCrash(error, 'screen');
  }

  // Back to Home's address, in case the page that broke is the one its link opens.
  goHome = () => {
    window.history.replaceState(null, '', window.location.pathname);
    window.location.reload();
  };

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="crash" role="alert">
        <h1>Something went wrong</h1>
        <p>MemeLime hit a problem and had to stop. What you saved in My Studio is still there.</p>
        <div className="crash-actions">
          <button type="button" className="crash-main" onClick={() => window.location.reload()}>Reload</button>
          <button type="button" onClick={this.goHome}>Go to Home</button>
        </div>
        {import.meta.env.DEV && <pre>{String((this.state.error as Error)?.stack || this.state.error)}</pre>}
      </main>
    );
  }
}

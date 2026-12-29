/* Visas i stället för en tom skärm om något oväntat går fel. Det som är loggat ligger kvar i telefonen. */
import { Component, type ReactNode } from 'react';
import { clearRunning } from '../utils/drafts';

export class Crash extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError = (error: Error) => ({ error });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const reopen = () => {
      // Ett pågående pass öppnas annars igen, och kan vara det som gick fel.
      clearRunning();
      location.reload();
    };
    return (
      <div role="alert" className="app-height fixed inset-x-0 top-0 grid place-items-center bg-bg p-6">
        <div className="card w-full max-w-sm p-5">
          <h1 className="text-lg font-bold">Något gick fel</h1>
          <p className="mt-1 text-sm">Det du har loggat finns kvar. Öppna appen igen, så fortsätter du där du var.</p>
          <button onClick={reopen} className="mt-5 h-12 w-full rounded-2xl bg-accent font-semibold text-white">Öppna igen</button>
          <p className="mt-3 text-xs break-words text-muted">Händer det flera gånger: ta en skärmbild och skicka den till den som bjöd in dig. {String(error.message || error).slice(0, 200)} · version {__BUILD__}</p>
        </div>
      </div>
    );
  }
}

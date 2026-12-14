'use client';
import Link from 'next/link';
export default function WorkspaceError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <section className="workspace-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">WORKSPACE</p>
          <h1>This page could not open</h1>
          <p>
            Please retry. If the problem continues, return to your overview and
            open the tool again. An interrupted page does not confirm that an
            update was saved.
          </p>
        </div>
      </header>
      <div className="button-row">
        <button className="ws-button" onClick={retry}>
          Try again
        </button>
        <Link className="ws-button secondary" href="/dashboard">
          Return to overview
        </Link>
      </div>
    </section>
  );
}

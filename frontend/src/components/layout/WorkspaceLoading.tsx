import { Logo } from '@/components/logo';
export function WorkspaceLoading() {
  return (
    <div
      className="dashboard-loading"
      role="status"
      aria-label="Loading workspace"
    >
      <Logo size={28} />
      <span className="sr-only">Loading your workspace…</span>
      <div aria-hidden="true">
        <div className="skeleton-line short" />
        <div className="skeleton-line title" />
        <div className="skeleton-line" />
      </div>
      <div className="workspace-panel" aria-hidden="true">
        <div className="skeleton-line short" />
        <div className="skeleton-line" />
        <div className="skeleton-line" />
      </div>
      <div className="journey-tools" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <div className="workspace-panel" key={i}>
            <div className="skeleton-line short" />
            <div className="skeleton-line" />
          </div>
        ))}
      </div>
    </div>
  );
}

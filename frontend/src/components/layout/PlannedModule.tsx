import Link from 'next/link'
import { PLANNED_MODULES } from '@/lib/planned-modules'
export function PlannedModule({ module }: { module: keyof typeof PLANNED_MODULES }) {
  const item = PLANNED_MODULES[module]
  return (
    <div className="workspace-page">
      <header className="workspace-title">
        <div>
          <p className="ws-eyebrow">PLANNED SERVICE - PHASE {item.phase}</p>
          <h1>{item.title}</h1>
        </div>
      </header>
      <section className="workspace-panel">
        <h2>Under development</h2>
        <p className="ws-muted">{item.description}</p>
        <p>
          No action is required now. This page will show real service details when the module is
          available.
        </p>
        <div className="button-row">
          <Link className="ws-button" href="/dashboard">
            Back to dashboard
          </Link>
          <Link className="ws-button secondary" href="/profile">
            Complete my profile
          </Link>
        </div>
      </section>
    </div>
  )
}

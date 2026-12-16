'use client'
import { useRef, useSyncExternalStore, type ReactNode } from 'react'
const subscribe = (callback: () => void) => {
  const q = window.matchMedia('(max-width:760px)')
  q.addEventListener('change', callback)
  return () => q.removeEventListener('change', callback)
}
export function ResponsiveFilters({ children }: { children: ReactNode }) {
  const mobile = useSyncExternalStore(
    subscribe,
    () => window.matchMedia('(max-width:760px)').matches,
    () => false
  )
  const dialog = useRef<HTMLDialogElement>(null),
    button = useRef<HTMLButtonElement>(null)
  if (!mobile) return <section className="workspace-panel discovery-filters">{children}</section>
  return (
    <div>
      <button
        ref={button}
        type="button"
        className="ws-button secondary"
        aria-haspopup="dialog"
        aria-controls="programme-filters"
        onClick={() => dialog.current?.showModal()}
      >
        Search & filters
      </button>
      <dialog
        ref={dialog}
        id="programme-filters"
        className="workspace-drawer programme-filter-drawer"
        aria-labelledby="programme-filters-title"
        onClose={() => button.current?.focus()}
      >
        <div className="workspace-drawer-heading">
          <h2 id="programme-filters-title">Find programmes</h2>
          <button
            type="button"
            className="ui-button"
            data-variant="ghost"
            onClick={() => dialog.current?.close()}
          >
            Done
          </button>
        </div>
        <div className="discovery-filters">{children}</div>
      </dialog>
    </div>
  )
}

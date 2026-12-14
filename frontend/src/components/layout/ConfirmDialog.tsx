'use client';
import { useEffect, useId, useRef } from 'react';
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  busy,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    titleId = useId(),
    descriptionId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    else if (!open && dialog?.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-modal="true"
      className="workspace-confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <h2 id={titleId}>{title}</h2>
      <p id={descriptionId}>{description}</p>
      <div className="button-row">
        <button
          type="button"
          className="ws-button secondary"
          disabled={busy}
          onClick={onCancel}
        >
          Keep it
        </button>
        <button
          type="button"
          className="ws-button"
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? 'Removing…' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

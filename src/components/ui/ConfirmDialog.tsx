"use client";

import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from "react";
import { Button, type ButtonVariant } from "./Button";

interface ConfirmDialogProps {
  /** Controlled: the parent owns the open state. */
  open: boolean;
  title: string;
  /** Body text or nodes. */
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Confirm button look. Default "gold". */
  confirmVariant?: ButtonVariant;
  /** Called on confirm. The parent should also set `open` to false. */
  onConfirm: () => void;
  /** Called on cancel, Esc or backdrop click. */
  onCancel: () => void;
}

/**
 * Modal confirmation built on the native <dialog>: focus is trapped, Esc
 * cancels, and focus returns to the button that opened it.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  confirmVariant = "gold",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const onBackdrop = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget) onCancel();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={onBackdrop}
      className="confirm-dialog no-print fixed inset-0 m-auto w-[min(26rem,calc(100vw-2rem))] rounded-xl border border-blush-deep bg-cream p-0 text-ink shadow-panel"
    >
      <div className="p-5 sm:p-6">
        <h2 id={titleId} className="text-2xl font-semibold leading-tight text-wine">
          {title}
        </h2>
        {children && <div className="mt-2 text-sm leading-relaxed text-ink-soft">{children}</div>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant={confirmVariant} onClick={onConfirm} autoFocus>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

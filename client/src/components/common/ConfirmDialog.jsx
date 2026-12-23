import { Loader2 } from 'lucide-react';
import { Modal } from './Modal.jsx';

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  loading = false,
}) {
  const buttonClass =
    variant === 'danger'
      ? 'inline-flex items-center justify-center gap-2 rounded-xl bg-status-cancelled px-4 py-2.5 text-sm font-medium text-ivory transition-colors hover:opacity-90 disabled:opacity-60'
      : 'sd-btn-primary';

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={loading} className="sd-btn-secondary">
            {cancelLabel}
          </button>
          <button type="button" onClick={onConfirm} disabled={loading} className={buttonClass}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-espresso-muted">{message}</p>
    </Modal>
  );
}

export default ConfirmDialog;

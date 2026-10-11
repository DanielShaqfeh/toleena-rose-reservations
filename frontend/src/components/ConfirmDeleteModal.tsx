import type { Reservation } from "../types/reservation";
import { Modal } from "./Modal";
import { TrashIcon } from "./icons";

interface ConfirmDeleteModalProps {
  reservation: Reservation | null;
  onConfirm: (reservation: Reservation) => void;
  onCancel: () => void;
}

export function ConfirmDeleteModal({ reservation, onConfirm, onCancel }: ConfirmDeleteModalProps) {
  return (
    <Modal isOpen={!!reservation} onOpenChange={(open) => !open && onCancel()} className="max-w-sm">
      <div className="flex flex-col items-center text-center p-6">
        <span className="flex items-center justify-center w-12 h-12 rounded-full bg-status-cancelled-bg text-status-cancelled">
          <TrashIcon width={20} height={20} />
        </span>

        <p className="text-base font-semibold text-brand-text mt-4">حذف الحجز؟</p>

        {reservation && (
          <p className="text-sm text-brand-muted mt-1.5">
            هل تريد حذف هذا الحجز الخاص بـ <span className="font-medium text-brand-text">{reservation.clientName}</span> (
            {reservation.id})
          </p>
        )}

        <p className="text-xs text-brand-muted mt-1">لا يمكن التراجع عن هذا الإجراء.</p>

        <div className="flex items-center gap-2.5 mt-6 w-full">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl text-sm font-medium text-brand-text border border-brand-muted/25 hover:bg-black/5 transition-colors"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={() => reservation && onConfirm(reservation)}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white bg-status-cancelled hover:opacity-90 transition-opacity"
          >
            حذف
          </button>
        </div>
      </div>
    </Modal>
  );
}

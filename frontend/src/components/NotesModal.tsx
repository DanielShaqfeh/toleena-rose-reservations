import type { Reservation } from "../types/reservation";
import { Modal } from "./Modal";
import { NoteIcon } from "./icons";
import { ModalCloseButton } from "./ModalCloseButton";

interface NotesModalProps {
  reservation: Reservation | null;
  onOpenChange: (open: boolean) => void;
}

export function NotesModal({ reservation, onOpenChange }: NotesModalProps) {
  return (
    <Modal isOpen={!!reservation} onOpenChange={onOpenChange} className="max-w-sm">
      <div className="p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-brand-soft text-brand-primary shrink-0">
              <NoteIcon width={16} height={16} />
            </span>
            <p className="text-base font-semibold text-brand-text">ملاحظات</p>
          </div>
          <ModalCloseButton onClick={() => onOpenChange(false)} />
        </div>

        {reservation && (
          <div className="flex flex-col gap-3 mt-4">
            <p className="text-sm text-brand-text leading-relaxed">
              {reservation.status === "confirmed"
                ? "يتبقى توقيع العقد و دفع مبلغ التأمين 50 دينار مستردة عند الاستلام."
                : "يتم تأكيد الحجز عند دفع قيمة العربون 50 دينار."}
            </p>
            {reservation.notes && (
              <p className="text-sm text-brand-text leading-relaxed pt-3 border-t border-dashed border-brand-muted/20">
                {reservation.notes}
              </p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

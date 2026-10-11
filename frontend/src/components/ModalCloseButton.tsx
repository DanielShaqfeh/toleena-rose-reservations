import { XIcon } from "./icons";

interface ModalCloseButtonProps {
  onClick: () => void;
  className?: string;
}

export function ModalCloseButton({ onClick, className = "" }: ModalCloseButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="إغلاق"
      className={`flex items-center justify-center w-8 h-8 rounded-lg text-brand-muted hover:bg-brand-soft hover:text-brand-primary transition-colors ${className}`}
    >
      <XIcon width={16} height={16} />
    </button>
  );
}

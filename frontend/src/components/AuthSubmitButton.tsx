import { ArrowRightIcon } from "./icons";

interface AuthSubmitButtonProps {
  label: string;
  loadingLabel: string;
  isLoading: boolean;
}

/**
 * Shared submit button for every auth form (Login, Signup, Forgot Password,
 * Reset Password). Holds the hover-reveal arrow animation and the loading
 * spinner + disabled state — only the label text differs per page.
 */
export function AuthSubmitButton({ label, loadingLabel, isLoading }: AuthSubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={isLoading}
      className="group w-full flex items-center justify-center gap-2 bg-brand-primary disabled:opacity-70 text-white font-medium rounded-lg py-2.5 text-sm !mt-5 transition-opacity"
    >
      {isLoading ? (
        <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin shrink-0" />
      ) : (
        <ArrowRightIcon
          className="w-0 opacity-0 -translate-x-2 rtl:translate-x-2 group-hover:w-3.5 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 shrink-0 rtl:rotate-180"
          width={14}
          height={14}
        />
      )}
      {isLoading ? loadingLabel : label}
    </button>
  );
}

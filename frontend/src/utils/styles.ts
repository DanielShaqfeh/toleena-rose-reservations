export const APP_BACKGROUND = "bg-[linear-gradient(160deg,#F5F0FA_0%,#DCC9EC_100%)]";

export const OPTION_HOVER_CLASS = "hover:bg-brand-primary/10 hover:font-medium transition-colors duration-200 ease-out";

export function fieldWrapperClass(hasError: boolean): string {
  return `rounded-md bg-[#EDEAF2] px-3.5 py-1.5 border ${
    hasError
      ? "border-status-cancelled shadow-[0_0_0_1px_#C6474A]"
      : "border-transparent hover:border-black focus-within:border-black focus-within:shadow-[0_0_0_1px_black]"
  }`;
}

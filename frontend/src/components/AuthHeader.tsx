import logo from "../assets/logo.png";
import { LanguageToggleButton } from "./LanguageToggleButton";

export function AuthHeader() {
  return (
    <div className="absolute top-4 inset-x-4 flex items-center justify-between">
      <img src={logo} alt="Toleena Rose" className="h-[52px]" />
      <LanguageToggleButton />
    </div>
  );
}

import logo from "../assets/logo.png";

export function AuthHeader() {
  return (
    <div className="absolute top-12 inset-x-26 flex items-center justify-center">
      <img src={logo} alt="Toleena Rose" className="h-[52px]" />
    </div>
  );
}

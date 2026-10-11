import { useMemo, useRef } from "react";

export function useSingleFlight() {
  const busy = useRef(false);
  return useMemo(
    () => ({
      acquire(): boolean {
        if (busy.current) return false;
        busy.current = true;
        return true;
      },
      release(): void {
        busy.current = false;
      },
    }),
    [],
  );
}

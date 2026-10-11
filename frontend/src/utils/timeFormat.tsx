import type { ReactNode } from "react";

// Swaps AM/PM for the Arabic single-letter equivalents (ص/م), leaving the
// digits/colon as plain Latin text to avoid Arabic-indic digits and
// locale-inserted bidi marks. The time should sit on the right with the ص/م
// letter to its left, so the letter is placed *first* and the time *second*,
// then just that piece is wrapped in a Left-to-Right Override (LRO/PDF) —
// LRO renders its first character leftmost and its last character rightmost
// regardless of the ambient direction, so "letter, then time" reliably puts
// the letter on the left and the time on the right. Any trailing suffix
// (e.g. "(اليوم التالي)") is Arabic text and must stay *outside* the
// override — forcing multi-word Arabic through a strict LTR override
// scrambles its word order, unlike the single ص/م letter which is a single
// character and unaffected either way.
const LRO = "‭";
const PDF = "‬";
export function localizeTime(time: string): ReactNode {
  const match = time.match(/^(\d{1,2}:\d{2})\s(AM|PM)(.*)$/);
  if (!match) return time;
  const [, clock, meridiem, suffix] = match;
  const letter = meridiem === "AM" ? "ص" : "م";
  return (
    <>
      {`${LRO}${letter} ${clock}${PDF}`}
      {suffix && <span className="text-[9px]">{suffix}</span>}
    </>
  );
}

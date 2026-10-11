import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toPng } from "html-to-image";
import type { Reservation } from "../types/reservation";
import { TicketReceipt } from "../components/TicketReceipt";

type TicketAction = "download" | "share";

export interface TicketNotice {
  type: "success" | "error";
  title: string;
  description: string;
}

function dataUrlToFile(dataUrl: string, fileName: string): File {
  const [header, base64] = dataUrl.split(",");
  const mime = header?.match(/data:(.*?);base64/)?.[1] ?? "image/png";
  const binary = atob(base64 ?? "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], fileName, { type: mime });
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error("failed"));
      },
    );
  });
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function downloadDataUrl(dataUrl: string, fileName: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = fileName;
  link.click();
}

// Generates the ticket image straight from a "حفظ التذكرة"/"مشاركة التذكرة"
// button click — no preview dialog in between. The receipt still has to
// exist in the DOM for html-to-image to capture it, so this renders it into
// a portal parked off-screen for the moment it takes to snapshot, then tears
// it back down.
export function useTicketExport(onNotice?: (notice: TicketNotice) => void) {
  const [job, setJob] = useState<{ reservation: Reservation; action: TicketAction } | null>(null);
  const ticketRef = useRef<HTMLDivElement>(null);
  // Image generation takes long enough for the browser to consider the click
  // "stale" and refuse to open the share sheet. The finished file is kept here
  // so a second click can share it immediately.
  const readyShare = useRef<{ id: string; file: File } | null>(null);

  useEffect(() => {
    if (!job) return;
    let cancelled = false;

    (async () => {
      try {
        // Two rAFs so the off-screen node has actually painted (fonts, the QR
        // code's own render) before html-to-image snapshots it.
        await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        if (cancelled || !ticketRef.current) return;

        // The logo <img> can still be mid-decode the very first time a ticket
        // is exported (not yet cached) — without this, html-to-image can
        // snapshot before it's painted and the ticket comes out with no logo.
        const images = Array.from(ticketRef.current.querySelectorAll("img"));
        await Promise.all(
          images.map((img) =>
            img.complete
              ? Promise.resolve()
              : new Promise<void>((resolve) => {
                  img.addEventListener("load", () => resolve(), { once: true });
                  img.addEventListener("error", () => resolve(), { once: true });
                }),
          ),
        );
        if (cancelled || !ticketRef.current) return;

        const dataUrl = await withTimeout(toPng(ticketRef.current, { backgroundColor: "#ffffff", pixelRatio: 2 }), 20_000);
        if (cancelled) return;
        const fileName = `${job.reservation.id}-ticket.png`;

        if (job.action === "share") {
          const file = dataUrlToFile(dataUrl, fileName);
          if (typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
            // Preparation is done — release the button before the system share
            // sheet opens, since that promise stays pending until it closes.
            setJob(null);
            try {
              await navigator.share({ files: [file] });
            } catch (error) {
              if (error instanceof DOMException && error.name === "NotAllowedError") {
                readyShare.current = { id: job.reservation.id, file };
                onNotice?.({ type: "success", title: "التذكرة جاهزة", description: "اضغط على زر المشاركة مرة أخرى لفتح نافذة المشاركة." });
              } else if (!isAbort(error)) {
                onNotice?.({ type: "error", title: "تعذرت المشاركة", description: "حاول مرة أخرى أو استخدم زر حفظ التذكرة." });
              }
            }
            return;
          }
          onNotice?.({ type: "error", title: "المشاركة غير مدعومة", description: "هذا المتصفح لا يدعم المشاركة، تم حفظ التذكرة كصورة بدلًا من ذلك." });
        }

        downloadDataUrl(dataUrl, fileName);
      } catch {
        if (!cancelled) {
          onNotice?.({ type: "error", title: "تعذر تجهيز التذكرة", description: "حاول مرة أخرى بعد قليل." });
        }
      } finally {
        if (!cancelled) setJob(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [job]);

  function downloadTicket(reservation: Reservation) {
    readyShare.current = null;
    setJob({ reservation, action: "download" });
  }

  function shareTicket(reservation: Reservation) {
    const ready = readyShare.current;
    if (ready && ready.id === reservation.id) {
      readyShare.current = null;
      navigator.share({ files: [ready.file] }).catch((error: unknown) => {
        if (!isAbort(error)) {
          onNotice?.({ type: "error", title: "تعذرت المشاركة", description: "حاول مرة أخرى أو استخدم زر حفظ التذكرة." });
        }
      });
      return;
    }
    readyShare.current = null;
    setJob({ reservation, action: "share" });
  }

  // Zero-size + overflow:hidden instead of a huge negative offset — some
  // mobile browsers still count a far off-screen `position: fixed` element
  // toward the page's scrollable width, which shows up as a phantom
  // horizontal scrollbar. Clipping to 0×0 in place avoids that entirely.
  const portalNode = job
    ? createPortal(
        <div
          style={{ position: "fixed", top: 0, left: 0, width: 0, height: 0, overflow: "hidden", pointerEvents: "none" }}
          aria-hidden="true"
        >
          <TicketReceipt ref={ticketRef} reservation={job.reservation} />
        </div>,
        document.body,
      )
    : null;

  return {
    downloadTicket,
    shareTicket,
    busyId: job?.reservation.id ?? null,
    isDownloading: job?.action === "download",
    isSharing: job?.action === "share",
    portalNode,
  };
}

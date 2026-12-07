import type { PDFDocumentProxy } from "pdfjs-dist";

export type { PDFDocumentProxy };

type PdfEngine = typeof import("pdfjs-dist");

let engine: Promise<{ lib: PdfEngine }> | null = null;

/**
 * pdf.js is about half a megabyte, and most visits never open a file. Keep it
 * behind an import so the PDF route renders instantly and the engine arrives
 * only when the first file is chosen.
 */
function loadEngine() {
  engine ??= Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]).then(([lib, worker]) => {
    lib.GlobalWorkerOptions.workerSrc = worker.default;
    return { lib };
  });
  return engine;
}

/** Loads a PDF that never leaves the browser: the bytes stay in this tab. */
export async function openPdf(data: ArrayBuffer): Promise<PDFDocumentProxy> {
  const { lib } = await loadEngine();
  return lib.getDocument({ data: new Uint8Array(data) }).promise;
}

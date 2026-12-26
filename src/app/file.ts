/** Foto pesanti ridotte a 2200 px: restano leggibili QR e scontrini */
export async function comprimi(f: File): Promise<File | Blob> {
  if (!f.type.startsWith('image/') || f.size < 1_200_000) return f;
  try {
    const b = await createImageBitmap(f);
    const k = Math.min(1, 2200 / Math.max(b.width, b.height));
    const c = document.createElement('canvas');
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
    c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob((x) => ok(x ?? f), 'image/jpeg', 0.86));
  } catch { return f; }
}

const pdf = async (b: Blob) => {
  const [lib, w] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  lib.GlobalWorkerOptions.workerSrc = w.default;
  return lib.getDocument({ data: await b.arrayBuffer() }).promise;
};
/** Pagine come immagini: funziona anche dove il browser non apre i PDF */
export async function pagine(b: Blob, larghezza = 1400): Promise<HTMLCanvasElement[]> {
  if (b.type !== 'application/pdf') {
    const i = await createImageBitmap(b), c = document.createElement('canvas');
    c.width = i.width; c.height = i.height; c.getContext('2d')!.drawImage(i, 0, 0);
    return [c];
  }
  const d = await pdf(b), out: HTMLCanvasElement[] = [];
  for (let n = 1; n <= Math.min(d.numPages, 12); n++) {
    const p = await d.getPage(n), v = p.getViewport({ scale: larghezza / p.getViewport({ scale: 1 }).width });
    const c = document.createElement('canvas');
    c.width = v.width; c.height = v.height;
    await p.render({ canvas: c, canvasContext: c.getContext('2d')!, viewport: v }).promise;
    out.push(c);
  }
  return out;
}
/** Cerca un QR: contenuto e ritaglio, oppure null */
export async function leggiQr(b: Blob): Promise<{ testo: string } | null> {
  const { default: jsQR } = await import('jsqr');
  for (const c of await pagine(b)) {
    for (const lato of [c.width, 1000, 600]) {
      const k = Math.min(1, lato / c.width), t = document.createElement('canvas');
      t.width = Math.round(c.width * k); t.height = Math.round(c.height * k);
      const x = t.getContext('2d', { willReadFrequently: true })!;
      x.drawImage(c, 0, 0, t.width, t.height);
      const r = jsQR(x.getImageData(0, 0, t.width, t.height).data, t.width, t.height);
      if (r?.data) return { testo: r.data };
    }
  }
  return null;
}

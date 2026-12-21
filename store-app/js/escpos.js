/* INVOXA ESC/POS encoder: turns a rendered receipt image into printer commands.
   The receipt is sent as a raster image (GS v 0), so every language, logo and barcode prints exactly
   as on screen, the paper stops right after the receipt and the cutter cuts. Pure functions, no DOM. */
(function (root) {
  // printable dots per line: 80 mm paper = 72 mm print area (576 dots), 58 mm = 48 mm (384 dots), 8 dots per mm
  function printableDots(paperMM) {
    const mm = Number(paperMM) || 80;
    if (mm >= 76 && mm <= 82) return 576;
    if (mm >= 56 && mm <= 60) return 384;
    const d = Math.round((mm - (mm > 60 ? 8 : 10)) * 8);
    return Math.max(128, Math.min(832, d - (d % 8)));
  }

  // grey (0 = black .. 255 = white) -> 1-bit rows.
  // Text is converted with a solid threshold (dark, unbroken strokes on thermal paper);
  // set dither: true for photo-like logos (Floyd-Steinberg).
  function toBits(grey, width, height, opts = {}) {
    const bpr = width >> 3; const out = new Uint8Array(bpr * height);
    const level = opts.threshold || 170;
    if (!opts.dither) {
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (grey[y * width + x] < level) out[y * bpr + (x >> 3)] |= 0x80 >> (x & 7);
      return out;
    }
    const g = Float32Array.from(grey);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x; const old = g[i];
        const black = old < 128; const err = old - (black ? 0 : 255);
        if (black) out[y * bpr + (x >> 3)] |= 0x80 >> (x & 7);
        if (x + 1 < width) g[i + 1] += err * 7 / 16;
        if (y + 1 < height) {
          if (x > 0) g[i + width - 1] += err * 3 / 16;
          g[i + width] += err * 5 / 16;
          if (x + 1 < width) g[i + width + 1] += err / 16;
        }
      }
    }
    return out;
  }

  // drop blank rows at the bottom (keeps a small margin) so no paper is wasted
  function trimBottom(bits, bpr, height, keepRows) {
    let last = height - 1;
    outer: for (; last >= 0; last--) { for (let b = 0; b < bpr; b++) if (bits[last * bpr + b]) break outer; }
    const h = Math.min(height, Math.max(1, last + 1 + (keepRows || 0)));
    return { bits: bits.subarray(0, h * bpr), height: h };
  }

  /* rgba: Uint8ClampedArray from canvas, width must be a multiple of 8.
     opts: { feedLines (blank lines before the cut), cut (true), copies (1), drawer (false), threshold (170), dither (false) } */
  function encode(rgba, width, height, opts = {}) {
    if (width % 8) throw new Error('Width must be a multiple of 8');
    const grey = new Uint8Array(width * height);
    for (let i = 0, p = 0; i < grey.length; i++, p += 4) {
      const a = rgba[p + 3] / 255; // transparent = white paper
      grey[i] = Math.round((0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]) * a + 255 * (1 - a));
    }
    const bpr = width >> 3;
    const t = trimBottom(toBits(grey, width, height, opts), bpr, height, 8);
    const feed = Math.max(0, Math.min(255, Math.round(opts.feedLines == null ? 4 : opts.feedLines)));
    const parts = [];
    const one = [];
    one.push(Uint8Array.of(0x1B, 0x40)); // ESC @  initialise
    one.push(Uint8Array.of(0x1B, 0x33, 0x00)); // ESC 3 0  no gap between image bands
    const BAND = 128; // rows per GS v 0 block (small blocks suit printers with small buffers)
    for (let y = 0; y < t.height; y += BAND) {
      const rows = Math.min(BAND, t.height - y);
      one.push(Uint8Array.of(0x1D, 0x76, 0x30, 0x00, bpr & 0xFF, bpr >> 8, rows & 0xFF, rows >> 8));
      one.push(t.bits.subarray(y * bpr, (y + rows) * bpr));
    }
    one.push(Uint8Array.of(0x1B, 0x32)); // ESC 2  default line spacing again
    if (feed) one.push(Uint8Array.of(0x1B, 0x64, feed)); // ESC d n  feed n lines
    if (opts.cut !== false) one.push(Uint8Array.of(0x1D, 0x56, 0x42, 0x00)); // GS V B 0  feed to cutter + partial cut
    if (opts.drawer) one.push(Uint8Array.of(0x1B, 0x70, 0x00, 0x19, 0xFA)); // ESC p  open cash drawer
    const copies = Math.max(1, Math.min(10, Math.round(opts.copies || 1)));
    for (let c = 0; c < copies; c++) parts.push(...one);
    let len = 0; for (const p of parts) len += p.length;
    const buf = new Uint8Array(len); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
    return { data: buf, rows: t.height, bytesPerRow: bpr };
  }

  const api = { printableDots, encode, toBits, trimBottom };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ESCPOS = api;
})(typeof window !== 'undefined' ? window : globalThis);

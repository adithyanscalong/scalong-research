// Turns any picture into press dots. Runs in the browser (the desk) and in Node (the sample art).
// `data` is RGBA bytes; it is rewritten in place.
export function halftone(data, width, height, cell = 6) {
  const n = width * height;
  const grey = new Float32Array(n);
  const hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const a = data[i * 4 + 3] / 255;
    const v = (data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114) * a + 255 * (1 - a);
    grey[i] = v; hist[v | 0]++;
  }
  const at = (share) => { let sum = 0; for (let v = 0; v < 256; v++) { sum += hist[v]; if (sum >= n * share) return v; } return 255; };
  const lo = at(0.01); const span = Math.max(24, at(0.99) - lo);
  const k = (2 * Math.PI) / cell; const c = Math.SQRT1_2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const tone = Math.min(1, Math.max(0, (grey[i] - lo) / span)) ** 0.9;
      const screen = 0.5 + 0.23 * (Math.cos((x + y) * c * k) + Math.cos((x - y) * c * k));
      const t = Math.min(1, Math.max(0, (tone - screen) * 3.2 + 0.5));
      data[i * 4] = 27 + t * 228; data[i * 4 + 1] = 26 + t * 229; data[i * 4 + 2] = 24 + t * 231; data[i * 4 + 3] = 255;
    }
  }
  return data;
}

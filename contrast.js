// WCAG 2.x contrast math. DOM-free.
//
// The hinge most "contrast checkers" get subtly wrong: the contrast ratio is
// NOT based on raw RGB or on the simple average of channels. It's based on
// RELATIVE LUMINANCE, which requires undoing the sRGB gamma curve on each
// channel first:
//
//   1. normalize each channel to [0,1]
//   2. linearize:  c <= 0.03928 ? c/12.92 : ((c+0.055)/1.055)^2.4
//   3. luminance:  L = 0.2126 R + 0.7152 G + 0.0722 B   (eye is greenest)
//   4. ratio:      (Llighter + 0.05) / (Ldarker + 0.05)
//
// The +0.05 models ambient screen flare so pure black/white tops out at 21:1.

// Parse "#rgb", "#rrggbb", "rgb(r,g,b)" → {r,g,b} in 0..255, or null.
export function parseColor(input) {
  if (typeof input !== "string") return null;
  let s = input.trim().toLowerCase();

  // rgb(...) form
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(s);
  if (m) {
    const r = +m[1], g = +m[2], b = +m[3];
    if ([r, g, b].some((v) => v > 255)) return null;
    return { r, g, b };
  }

  if (s.startsWith("#")) s = s.slice(1);
  if (/^[0-9a-f]{3}$/.test(s)) {
    return {
      r: parseInt(s[0] + s[0], 16),
      g: parseInt(s[1] + s[1], 16),
      b: parseInt(s[2] + s[2], 16),
    };
  }
  if (/^[0-9a-f]{6}$/.test(s)) {
    return {
      r: parseInt(s.slice(0, 2), 16),
      g: parseInt(s.slice(2, 4), 16),
      b: parseInt(s.slice(4, 6), 16),
    };
  }
  return null;
}

// Linearize one 0..255 channel (undo sRGB gamma) → 0..1 linear.
export function linearizeChannel(c255) {
  const c = c255 / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

// Relative luminance of an {r,g,b} color, 0 (black) .. 1 (white).
export function relativeLuminance({ r, g, b }) {
  return (
    0.2126 * linearizeChannel(r) +
    0.7152 * linearizeChannel(g) +
    0.0722 * linearizeChannel(b)
  );
}

// Contrast ratio between two colors, 1..21. Order-independent.
export function contrastRatio(c1, c2) {
  const l1 = relativeLuminance(c1);
  const l2 = relativeLuminance(c2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

// WCAG pass/fail thresholds.
//   normal text: AA 4.5, AAA 7
//   large text (>=18pt or >=14pt bold): AA 3, AAA 4.5
//   UI components / graphics: 3 (AA only)
export function wcagLevels(ratio) {
  return {
    normalAA: ratio >= 4.5,
    normalAAA: ratio >= 7,
    largeAA: ratio >= 3,
    largeAAA: ratio >= 4.5,
    uiAA: ratio >= 3,
  };
}

// Round a ratio for display, e.g. 4.5 → "4.50".
export function formatRatio(ratio) {
  return ratio.toFixed(2);
}

// Convenience: from two color strings to a full report.
export function check(fg, bg) {
  const c1 = parseColor(fg);
  const c2 = parseColor(bg);
  if (!c1 || !c2) throw new Error("invalid color");
  const ratio = contrastRatio(c1, c2);
  return { ratio, levels: wcagLevels(ratio), fg: c1, bg: c2 };
}

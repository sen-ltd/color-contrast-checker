# color-contrast-checker

Check the **WCAG contrast ratio** between a foreground and background color
and see AA / AAA pass-fail at a glance. Vanilla JS, fully in-browser.

```
#777777 on #ffffff → 4.48:1   (normal-AA FAIL, large-AA PASS)
#000000 on #ffffff → 21.00:1  (passes everything)
```

## Run

```sh
npm test       # node --test, 32 tests
npm run serve  # static server, no build
```

## The hinge: contrast is built on *relative luminance*, not RGB

The mistake most homemade contrast checkers make: computing contrast from raw
RGB, or from a naive channel average. WCAG contrast is defined on **relative
luminance**, which requires undoing the sRGB gamma curve first:

```js
// 1. normalize channel to 0..1
// 2. linearize (undo sRGB gamma)
export function linearizeChannel(c255) {
  const c = c255 / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

// 3. luminance — the eye is most sensitive to green
export function relativeLuminance({ r, g, b }) {
  return 0.2126 * linearizeChannel(r)
       + 0.7152 * linearizeChannel(g)
       + 0.0722 * linearizeChannel(b);
}

// 4. ratio with +0.05 ambient-flare term
export function contrastRatio(c1, c2) {
  const [l1, l2] = [relativeLuminance(c1), relativeLuminance(c2)];
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
```

The `+0.05` models ambient screen flare, which is what caps pure black-on-white
at exactly **21:1**. Skip the linearization step and a mid-gray like `#777`
reports the wrong ratio and the wrong pass/fail.

### Thresholds differ by text size

| context | AA | AAA |
|---|---|---|
| normal text | 4.5 | 7 |
| large text (≥18pt, or ≥14pt bold) | 3 | 4.5 |
| UI components / graphics | 3 | — |

```js
test("4.5 is the normal-AA / large-AAA boundary", () => {
  const l = wcagLevels(4.5);
  assert.ok(l.normalAA && l.largeAAA && !l.normalAAA);
});
```

### Tests pin the constants

- black-on-white = **21:1**, identical colors = **1:1**, order-independent.
- pure green luminance ≈ **0.7152** (the green weight), and green > red > blue.
- `#777` on white ≈ **4.48:1** — the classic just-fails-AA gray.
- ratio is always within **[1, 21]**.

## Architecture

```
contrast.js — color parsing, sRGB linearization, luminance, ratio, WCAG levels (DOM-free, 32 tests)
app.js      — live preview + pass/fail table
```

Accepts `#rgb`, `#rrggbb`, and `rgb(r,g,b)`.

## License

MIT

<!-- sen-publish:links -->
## Links

- 🌐 Demo: https://sen.ltd/portfolio/color-contrast-checker/
- 📝 記事: https://qiita.com/sen-ltd/items/711c3c9624aa541fc777
- 📝 dev.to: https://dev.to/sendotltd/building-a-wcag-contrast-checker-relative-luminance-srgb-gamma-and-the-step-most-4lha
<!-- /sen-publish:links -->

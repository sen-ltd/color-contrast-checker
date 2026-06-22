import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  parseColor, linearizeChannel, relativeLuminance, contrastRatio,
  wcagLevels, formatRatio, check,
} from "../contrast.js";

const approx = (a, b, eps = 1e-4) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

describe("parseColor", () => {
  test("#rrggbb", () => assert.deepEqual(parseColor("#ff8800"), { r: 255, g: 136, b: 0 }));
  test("#rgb shorthand expands", () => assert.deepEqual(parseColor("#f80"), { r: 255, g: 136, b: 0 }));
  test("no hash", () => assert.deepEqual(parseColor("ffffff"), { r: 255, g: 255, b: 255 }));
  test("uppercase", () => assert.deepEqual(parseColor("#FFFFFF"), { r: 255, g: 255, b: 255 }));
  test("rgb() form", () => assert.deepEqual(parseColor("rgb(18, 52, 86)"), { r: 18, g: 52, b: 86 }));
  test("black", () => assert.deepEqual(parseColor("#000"), { r: 0, g: 0, b: 0 }));
  test("invalid hex length", () => assert.equal(parseColor("#ff"), null));
  test("non-hex chars", () => assert.equal(parseColor("#gggggg"), null));
  test("rgb over 255 invalid", () => assert.equal(parseColor("rgb(300,0,0)"), null));
  test("garbage", () => assert.equal(parseColor("not a color"), null));
});

describe("linearizeChannel", () => {
  test("0 → 0", () => approx(linearizeChannel(0), 0));
  test("255 → 1", () => approx(linearizeChannel(255), 1));
  test("low channel uses linear segment", () => {
    // c=10/255=0.0392 <= 0.03928 → c/12.92
    approx(linearizeChannel(10), (10 / 255) / 12.92);
  });
  test("mid channel uses gamma segment", () => {
    const c = 128 / 255;
    approx(linearizeChannel(128), Math.pow((c + 0.055) / 1.055, 2.4));
  });
});

describe("relativeLuminance", () => {
  test("white = 1", () => approx(relativeLuminance({ r: 255, g: 255, b: 255 }), 1));
  test("black = 0", () => approx(relativeLuminance({ r: 0, g: 0, b: 0 }), 0));
  test("green is brightest channel (0.7152 weight)", () => {
    const g = relativeLuminance({ r: 0, g: 255, b: 0 });
    const r = relativeLuminance({ r: 255, g: 0, b: 0 });
    const b = relativeLuminance({ r: 0, g: 0, b: 255 });
    assert.ok(g > r && r > b, `g=${g} r=${r} b=${b}`);
  });
  test("pure green luminance ≈ 0.7152", () => {
    approx(relativeLuminance({ r: 0, g: 255, b: 0 }), 0.7152);
  });
});

describe("contrastRatio", () => {
  test("black on white = 21", () => {
    approx(contrastRatio({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }), 21, 1e-2);
  });
  test("same color = 1", () => {
    approx(contrastRatio({ r: 120, g: 80, b: 200 }, { r: 120, g: 80, b: 200 }), 1);
  });
  test("order independent", () => {
    const a = contrastRatio({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 });
    const b = contrastRatio({ r: 255, g: 255, b: 255 }, { r: 0, g: 0, b: 0 });
    approx(a, b);
  });
  test("known pair: #777 on white ≈ 4.48", () => {
    // #777777 on white is a well-known near-AA-fail (~4.48:1)
    const r = contrastRatio(parseColor("#777"), parseColor("#fff"));
    approx(r, 4.48, 0.05);
  });
  test("ratio always in [1, 21]", () => {
    for (const [a, b] of [["#123", "#abc"], ["#f00", "#0f0"], ["#000", "#010101"]]) {
      const r = contrastRatio(parseColor(a), parseColor(b));
      assert.ok(r >= 1 && r <= 21, `${a}/${b} = ${r}`);
    }
  });
});

describe("wcagLevels", () => {
  test("21:1 passes everything", () => {
    const l = wcagLevels(21);
    assert.ok(l.normalAA && l.normalAAA && l.largeAA && l.largeAAA && l.uiAA);
  });
  test("4.5 is the normal-AA / large-AAA boundary", () => {
    const l = wcagLevels(4.5);
    assert.ok(l.normalAA);    // >= 4.5
    assert.ok(l.largeAAA);    // >= 4.5
    assert.ok(!l.normalAAA);  // < 7
  });
  test("3.0 passes large-AA and UI but fails normal-AA", () => {
    const l = wcagLevels(3.0);
    assert.ok(l.largeAA && l.uiAA);
    assert.ok(!l.normalAA);
  });
  test("just below 4.5 fails normal-AA", () => {
    assert.equal(wcagLevels(4.49).normalAA, false);
  });
  test("2:1 fails everything", () => {
    const l = wcagLevels(2);
    assert.ok(!l.normalAA && !l.largeAA && !l.uiAA);
  });
});

describe("formatRatio", () => {
  test("2 decimals", () => assert.equal(formatRatio(4.5), "4.50"));
  test("rounds", () => assert.equal(formatRatio(4.487), "4.49"));
});

describe("check (integration)", () => {
  test("black/white full report", () => {
    const r = check("#000", "#fff");
    approx(r.ratio, 21, 1e-2);
    assert.ok(r.levels.normalAAA);
  });
  test("invalid color throws", () => {
    assert.throws(() => check("nope", "#fff"));
  });
});

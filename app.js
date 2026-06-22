import { parseColor, contrastRatio, wcagLevels, formatRatio } from "./contrast.js";

const $ = (s) => document.querySelector(s);
const fgEl = $("#fg");
const bgEl = $("#bg");
const fgColorEl = $("#fg-color");
const bgColorEl = $("#bg-color");
const errorEl = $("#error");
const previewEl = $("#preview");
const ratioEl = $("#ratio");

const LEVEL_ROWS = [
  { key: "normalAA", label: "通常テキスト AA", req: "4.5:1" },
  { key: "normalAAA", label: "通常テキスト AAA", req: "7:1" },
  { key: "largeAA", label: "大きいテキスト AA", req: "3:1" },
  { key: "largeAAA", label: "大きいテキスト AAA", req: "4.5:1" },
  { key: "uiAA", label: "UI 部品・図形 AA", req: "3:1" },
];

function toHex({ r, g, b }) {
  const h = (n) => n.toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

function render() {
  const fg = parseColor(fgEl.value);
  const bg = parseColor(bgEl.value);
  errorEl.hidden = true;

  if (!fg || !bg) {
    errorEl.hidden = false;
    errorEl.textContent = "色が不正です。#rrggbb / #rgb / rgb(r,g,b) の形式で入力してください。";
    return;
  }

  // sync the native color pickers
  fgColorEl.value = toHex(fg);
  bgColorEl.value = toHex(bg);

  const ratio = contrastRatio(fg, bg);
  ratioEl.textContent = formatRatio(ratio);

  // live preview
  previewEl.style.background = toHex(bg);
  previewEl.style.color = toHex(fg);

  // levels table
  const levels = wcagLevels(ratio);
  $("#levels-rows").innerHTML = LEVEL_ROWS.map((row) => {
    const pass = levels[row.key];
    return `<tr>
      <td>${row.label}</td>
      <td class="req">${row.req}</td>
      <td><span class="badge ${pass ? "pass" : "fail"}">${pass ? "PASS" : "FAIL"}</span></td>
    </tr>`;
  }).join("");
}

// text inputs
fgEl.addEventListener("input", render);
bgEl.addEventListener("input", render);
// native pickers write back into the text inputs
fgColorEl.addEventListener("input", () => { fgEl.value = fgColorEl.value; render(); });
bgColorEl.addEventListener("input", () => { bgEl.value = bgColorEl.value; render(); });

render();

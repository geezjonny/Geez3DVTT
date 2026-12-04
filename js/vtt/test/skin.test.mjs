import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

test("the dark fantasy windows keep readable contrast (WCAG AA)", () => {
  const rule = /^body\[data-skin\] \{([^}]*)\}/m.exec(readFileSync(new URL("../vtt.css", import.meta.url), "utf8"))[1];
  const hex = Object.fromEntries([...rule.matchAll(/--(\w+): #([0-9a-f]{6})/g)].map(([, k, v]) => [k, v]));
  const lum = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((n, c, i) => n + c * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [lum(hex[a]), lum(hex[b])].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [fg, bg] of [["text", "panel"], ["text", "control"], ["text", "hover"], ["text", "active"], ["muted", "panel"], ["accent", "control"], ["ink", "line"], ["muted", "control"]]) assert.ok(ratio(fg, bg) >= 4.5, `${fg} on ${bg}: ${ratio(fg, bg).toFixed(2)}`);
  for (const [fg, bg] of [["line", "panel"], ["accent", "panel"]]) assert.ok(ratio(fg, bg) >= 3, `${fg} edge on ${bg}`);
});

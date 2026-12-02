// Keeps right-click menus short: everyday buttons sit two to a row, the rest fold into "More" and "Settings".
const EXTRA = /^(Replace all|(Add|Remove) (glow|fire|fairy)|(Enable|Disable) movement|Light: |Neutral to|Guards:|Tag as guard|Remove guard|Draw patrol|Turn guard|Clear patrol|Stop sweeping|Sweep |Picture|Export|Turn (right|left)|(Add|Remove) hull|Disconnect|3D mini|Snapshot)/;
export const isExtra = (label) => EXTRA.test(label);

const fold = (menu, key, title) => {
  let box = menu.querySelector(`:scope > [data-fold="${key}"]`);
  if (!box) { box = document.createElement("details"); box.dataset.fold = key; box.innerHTML = `<summary>${title}</summary>`; menu.append(box); }
  return box;
};
// Safe to call again after more rows were added. The title (and a token's HP line) stay where they are.
export function tidy(menu) {
  const loose = (sel) => [...menu.querySelectorAll(`:scope > ${sel}`)];
  let quick = menu.querySelector(":scope > .quick");
  if (!quick) { quick = document.createElement("div"); quick.className = "quick"; }
  const buttons = loose("button"), extra = buttons.filter((b) => isExtra(b.textContent)), fields = loose("label");
  const folded = extra.length > 1 || menu.querySelector(':scope > [data-fold="more"]') ? extra : [];
  quick.append(...buttons.filter((b) => !folded.includes(b)));
  menu.append(quick, ...loose("details:not([data-fold])"));
  if (folded.length) fold(menu, "more", "More").append(...folded);
  if (fields.length > 1 || menu.querySelector(':scope > [data-fold="settings"]')) fold(menu, "settings", "Settings").append(...fields);
  else menu.append(...fields);
  menu.append(...loose("[data-fold]"));
  for (const d of loose("details")) if (!d.name) {
    d.name = "tokmenu";   // opening one closes the others
    d.addEventListener("toggle", () => { const over = menu.getBoundingClientRect().bottom - innerHeight + 4; if (over > 0) menu.style.top = Math.max(4, menu.offsetTop - over) + "px"; });
  }
}

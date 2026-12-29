// Blockitems at the table: the items this browser saved in blockitem.html, and how one is written in a bag or chest.
// An item in play carries its whole design (`block` in a bag, `held` on a token, `item` on a prop), so every page can draw it.
import { cleanItem, cardOf } from "../core/blockitem-data.js";
import library from "../core/library.js";

export function savedItems(storage = localStorage) {
  let list; try { list = JSON.parse(storage.getItem("blockitem-saved")); } catch { /* unreadable or blocked: none */ }
  const own = Array.isArray(list) ? list : [];
  return [...own, ...library.items.filter((i) => !own.some((o) => o?.name === i.name))].flatMap((i) => { try { const item = cleanItem(i); return item.name ? [item] : []; } catch { return []; } });
}
export function bagEntry(item, qty = 1) {
  const card = cardOf(item), desc = card ? [card.backstory, card.power, card.stats, card.curse].filter(Boolean).join("\n") : "";
  return { name: item.name, qty, ...(desc ? { desc } : {}), block: item };
}

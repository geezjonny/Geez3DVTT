// What is in a chest (map/props/<id>/inventory and coin_purse): the GM fills it with the inventory window, players take
// from it into the bag on their sheet.
import { txn, txnAt } from "../store.js";
import { openInventory } from "./inventory.js";
import { takeFromChest } from "./lootroll.js";

const say = (text) => { const t = document.getElementById("toast"); t.textContent = text; t.style.display = "block"; setTimeout(() => (t.style.display = "none"), 3000); };

// blocked() says why this player cannot take right now ("" when they can).
export function openChest({ id, isGM, pcId, blocked }) {
  const at = `map/props/${id}`;
  let busy = false;
  const take = async (item) => {
    if (busy) return;
    const why = blocked(); if (why) return say(why);
    busy = true;
    try {
      const pc = await pcId();
      say(pc ? await takeFromChest({ txn, txnAt }, at, pc, item) : "Pick your character first (Me).");
    } catch (err) { console.warn("Could not take from the chest", err); say(`Could not take that (${err.message}).`); }
    finally { busy = false; }
  };
  openInventory({ tokenId: id, name: "Chest", isGM, at, take: isGM ? undefined : take });
}

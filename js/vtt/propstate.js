import { statesOf, startOf } from "../puzzle/objects.js";

// Which model a trap or trigger shows in its present state.
export function modelName(o) {
  if (o.kind === "switch") return o.state === "on" ? "lever_on" : "lever";
  if (o.kind === "plate") return o.state === "down" ? "plate_down" : "plate";
  if (o.kind === "tripwire") return `${o.state === "tripped" ? "tripwire_down" : "tripwire"}:${o.len || 3}`;
  if (o.kind === "button") return "button";
  const n = ["dial", "gauge"].includes(o.kind) ? Math.max(0, statesOf(o).indexOf(o.state)) : Number(o.state !== startOf(o));
  return `trap_${o.kind}:${n}`;
}

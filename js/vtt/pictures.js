// Dropped pictures live on the GM's PC (picserver.py). Records hold "pic:<file>"; /pictureHost says where that is today,
// so saved scenes keep working when the tunnel's address changes.
let host = "";
const KEY = "vtt-pickey";
const HOSTS = /^(https:\/\/[a-z0-9-]+\.trycloudflare\.com|http:\/\/127\.0\.0\.1:\d+)$/;

export function setPictureHost(value) { host = HOSTS.test(value || "") ? value : ""; document.dispatchEvent(new Event("pictureschange")); }
export const picUrl = (s) => (!s?.startsWith?.("pic:") ? s : host ? `${host}/${encodeURIComponent(s.slice(4))}` : "");

// The link game-night.cmd opens: #pictures=<address>&key=<upload key> -> { address, key } or null.
export function fromLink(hash) {
  const q = new URLSearchParams(hash.slice(1)), address = q.get("pictures"), key = q.get("key");
  return HOSTS.test(address || "") && key ? { address, key } : null;
}
export const keepKey = (key) => localStorage.setItem(KEY, key);

// -> "pic:<file>" once the picture is in the GM's folder.
export async function upload(blob, name) {
  const key = localStorage.getItem(KEY), failed = "Pictures need game-night.cmd running, and the GM page it opens.";
  if (!host || !key) throw new Error(failed);
  const res = await fetch(`${host}/upload?name=${encodeURIComponent(name)}`, { method: "POST", headers: { "X-Key": key }, body: blob }).catch(() => { throw new Error(failed); });
  if (!res.ok) throw new Error(res.status === 403 ? failed : `The picture server refused it (${res.status}).`);
  return "pic:" + (await res.json()).name;
}

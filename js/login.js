// The one password login every page shares: one account for the GM, one for the players. Each device logs in once.
// A page asks only when the database turns strangers away, so it works before and after the rules are locked.
const CDN = "https://www.gstatic.com/firebasejs/11.1.0", APP = "geez";
export const GM = "gm@geez.example", PLAYERS = "players@geez.example";   // .example can never receive mail, so nobody can reset these from outside

const forGM = () => document.documentElement.dataset.role === "gm" || new URLSearchParams(location.search).get("gm") === "jonny" || location.pathname.endsWith("gm-companion.html");
// Which accounts a typed password may belong to. The GM may also open player pages.
export const accountsFor = (gmPage) => (gmPage ? [GM] : [PLAYERS, GM]);
export const maySee = (user, gmPage) => !!user && accountsFor(gmPage).includes(user.email);
export const reason = (code) => ({ "auth/invalid-credential": "That is not the password.", "auth/wrong-password": "That is not the password.", "auth/user-not-found": "That is not the password.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes.", "auth/network-request-failed": "No connection. Try again." }[code] || `Could not log in (${code || "unknown"}).`);

let entering = null, auth = null;
// Resolves to the Firebase app once this device may use the database. GeezOBR passes its own way to ask: its page is hidden.
export const login = (how = ask) => entering ||= enter(how);
async function enter(how) {
  const config = window.GEEZ_FIREBASE_CONFIG;
  const [{ initializeApp }, sdk] = await Promise.all([import(`${CDN}/firebase-app.js`), import(`${CDN}/firebase-auth.js`)]);
  const app = initializeApp(config, APP); auth = sdk.getAuth(app);
  await auth.authStateReady();
  if (!maySee(auth.currentUser, forGM()) && await locked(config.databaseURL)) await how((email, password) => sdk.signInWithEmailAndPassword(auth, email, password), auth);
  return app;
}
async function locked(url) {
  try { return (await fetch(`${url}/geez3d/seeded.json`, { signal: AbortSignal.timeout(15000) })).status === 401; } catch { return false; }   // offline: the page says so itself
}
function ask(signIn) {
  const gm = forGM(), box = document.createElement("dialog");
  box.style.cssText = "background:#1d1814;color:#e9dfc7;border:1px solid #e0a84e;border-radius:10px;padding:20px;font:16px system-ui,sans-serif;width:min(300px,85vw)";
  box.innerHTML = `<form style="display:grid;gap:12px"><b>${gm ? "GM login" : "Join the table"}</b><input type="text" name="username" autocomplete="username" value="${gm ? "GM" : "Player"}" hidden>
    <label style="display:grid;gap:6px">Password<input type="password" name="password" autocomplete="current-password" required autofocus style="font:inherit;padding:8px;background:#12100e;color:inherit;border:1px solid #6b5a3d;border-radius:6px"></label>
    <div role="alert" style="color:#ff9d8a;font-size:14px"></div><button style="font:inherit;padding:9px;background:#e0a84e;color:#1a1208;border:0;border-radius:6px;cursor:pointer">Log in</button></form>`;
  box.addEventListener("cancel", (e) => e.preventDefault());
  document.body.append(box); box.showModal();
  const form = box.querySelector("form"), says = box.querySelector("[role=alert]"), button = box.querySelector("button");
  return new Promise((done) => form.addEventListener("submit", async (e) => {
    e.preventDefault(); button.disabled = true; says.textContent = "";
    let failed = null;
    for (const email of accountsFor(gm)) {
      try { await signIn(email, form.elements.password.value); box.close(); box.remove(); return done(); }
      catch (err) { failed = err; if (reason(err.code) !== reason("auth/invalid-credential")) break; }
    }
    says.textContent = reason(failed.code); button.disabled = false; form.elements.password.select();
  }));
}

// fetch() for the database's web address, with this device's login on it. Outside a browser it is plain fetch.
export async function dbFetch(url, options) {
  if (globalThis.customElements) await login();   // only browsers have these
  const token = await auth?.currentUser?.getIdToken();
  return fetch(token ? `${url}${url.includes("?") ? "&" : "?"}auth=${token}` : url, options);
}

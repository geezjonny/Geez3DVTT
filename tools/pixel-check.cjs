// node tools/pixel-check.cjs [folder for pictures]: opens the GM page with ?look=pixel on a table kept in memory (never the
// real database) and tries what the table asks of its view. Needs the GeezAPI folder, two folders up.
const { spawn } = require("child_process"), path = require("path"), fs = require("fs");
const { chromium } = require(process.env.PLAYWRIGHT || process.env.APPDATA + "/npm/node_modules/@playwright/mcp/node_modules/playwright");
const port = 8600 + Math.floor(Math.random() * 90), out = process.argv[2], root = path.join(__dirname, "../../..");
const STORE = `
const tree = globalThis.__tree = globalThis.__start || {}, watchers = [];
const at = (p) => p.split("/").filter(Boolean).reduce((v, k) => v?.[k], tree) ?? null, copy = (v) => v == null ? null : JSON.parse(JSON.stringify(v));
const write = (p, v) => { const keys = p.split("/").filter(Boolean), last = keys.pop(); let o = tree; for (const k of keys) o = o[k] ||= {}; if (v == null) delete o[last]; else o[last] = copy(v); };
const tell = (paths) => { for (const [p, cb] of watchers) if (paths.some((q) => q === p || q.startsWith(p + "/") || p.startsWith(q + "/"))) cb(copy(at(p))); };
export const watch = (p, cb) => { watchers.push([p, cb]); queueMicrotask(() => cb(copy(at(p)))); return () => {}; };
export const read = async (p) => copy(at(p)), readAt = async () => null, now = () => Date.now(), damagePc = async () => null;
export const put = async (p, v) => { write(p, v); tell([p]); }, patch = async (c) => { for (const [p, v] of Object.entries(c)) write(p, v); tell(Object.keys(c)); };
export const watchAt = () => () => {}, txnAt = async () => false, txn = async (p, fn) => { const v = fn(copy(at(p))); if (v === undefined) return false; await put(p, v); return true; };
export const gaiaRef = async () => ({ on() {}, off() {}, once: async () => ({ val: () => null }) });`;
const start = {
  seeded: true, look: "classic", wallHeight: 1.1, atmosphere: { time: 12, weather: "clear" },
  objects: { d1: { kind: "door", label: "Door 1", x: 300, y: 240, sx: 300, sy: 240, dir: "h", len: 1, state: "closed", doorKind: "wood", lv: 0 }, s1: { kind: "switch", label: "Lever", x: 700, y: 300, state: "off", lv: 0 }, s2: { kind: "switch", label: "Hidden", x: 260, y: 420, state: "off", lv: 0, hidden: true }, d2: { kind: "door", label: "Secret", x: 160, y: 380, dir: "v", len: 1, state: "closed", doorKind: "secret", mat: "stone", lv: 0 } },
  tokens: { t1: { x: 420, y: 380, label: "Mira", lv: 0, color: "#a94c3d", hp: 9, max: 12, pc: "mira", vision: 8, mini: { race: "Elf", cls: "Wizard" } }, t2: { x: 220, y: 140, label: "Plain", lv: 0, color: "#466c83", hp: 9, max: 9 }, t4: { x: 220, y: 100, label: "Ambusher", lv: 0, hp: 5, max: 5, color: "#883333" }, t3: { x: 580, y: 420, label: "Up", lv: 1, hp: 5, max: 5, color: "#466c83" } },
  map: { size: { cols: 22, rows: 16, x: 2, y: 0 }, level: 0, floors: { f1: { x: 80, y: 0, w: 880, h: 640, mat: "grass", lv: 0 }, f2: { x: 160, y: 240, w: 480, h: 280, mat: "wood", lv: 0 }, f3: { x: 480, y: 360, w: 160, h: 160, mat: "wood", lv: 1 } },
    walls: { w1: { x1: 160, y1: 240, x2: 280, y2: 240, mat: "stone", lv: 0 }, w2: { x1: 320, y1: 240, x2: 640, y2: 240, mat: "stone", lv: 0 }, w3: { x1: 640, y1: 240, x2: 640, y2: 520, mat: "stone", lv: 0 }, w4: { x1: 160, y1: 240, x2: 160, y2: 360, mat: "stone", lv: 0 }, w5: { x1: 160, y1: 400, x2: 160, y2: 520, mat: "stone", lv: 0 }, w6: { x1: 160, y1: 520, x2: 640, y2: 520, mat: "stone", lv: 0 } },
    props: { p1: { kind: "table", x: 500, y: 300, lv: 0 }, p2: { kind: "tree", x: 780, y: 460, lv: 0 }, p3: { kind: "chest", x: 220, y: 460, lv: 0 }, p4: { kind: "no_such_prop", x: 860, y: 100, lv: 0 } } },
};
(async () => {
  const server = spawn("python", ["-c", `import http.server as h; h.ThreadingHTTPServer.request_queue_size = 128; h.test(h.SimpleHTTPRequestHandler, h.ThreadingHTTPServer, port=${port}, bind="127.0.0.1")`], { cwd: root, stdio: "ignore" }), browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), errors = [];
  const ok = (yes, what) => { console.log(yes ? "ok  " : "FAIL", what); if (!yes) process.exitCode = 1; };
  const table = async (file) => {
    const page = await browser.newPage({ viewport: { width: 1360, height: 800 } }); page.asked = [];
    page.on("pageerror", (e) => errors.push(e.stack)); page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text())); page.on("request", (r) => page.asked.push(r.url()));
    await page.route(/firebaseio|firebasedatabase|googleapis\.com\/(identity|v1)/, (r) => r.abort());
    await page.route("**/js/store.js*", (r) => r.fulfill({ contentType: "text/javascript", body: STORE }));
    await page.addInitScript((s) => { globalThis.__start = s; localStorage.setItem("vtt-me", JSON.stringify({ id: "mira", name: "Mira" })); }, start);
    await page.goto(`http://127.0.0.1:${port}/DnD/Geez3DVtt/${file}`);
    for (let i = 0; i < 160 && !await page.evaluate(async () => !!(await import("/DnD/Geez3DVtt/js/vtt/state.js")).S.v3d); i++) await page.waitForTimeout(250); // waitForFunction does not wait for an async answer
    await page.waitForTimeout(1500); return page;
  };
  try {
    for (let i = 0; i < 80 && !await fetch(`http://127.0.0.1:${port}/DnD/Geez3DVtt/gm.html`).then(() => 1, () => 0); i++) await new Promise((r) => setTimeout(r, 100));
    const [page, plain, player] = await Promise.all([table("gm.html?look=pixel"), table("gm.html"), table("index.html?look=pixel")]);
    ok(!plain.asked.some((u) => /pixelview|GeezAPI/.test(u)) && plain.asked.some((u) => /view3d\.js/.test(u)), "without ?look=pixel the normal view opens"); await plain.close();
    { // a player: sees only what their figure sees
      const run = (code) => player.evaluate(`(async () => { const S = (await import('/DnD/Geez3DVtt/js/vtt/state.js')).S, put = (await import('/DnD/Geez3DVtt/js/store.js')).put, V = S.v3d; ${code} })()`), pic = async (n) => { await player.waitForTimeout(900); const b = await player.screenshot(out ? { path: path.join(out, n + ".png") } : {}); return b.toString("base64"); };
      const bright = (b64, spots) => player.evaluate(async ([b64, spots]) => { const i = new Image(); i.src = "data:image/png;base64," + b64; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); return spots.map(([x, y]) => Math.max(...g.getImageData(x - 3, y - 3, 7, 7).data.filter((_, k) => k % 4 < 3))); }, [b64, spots]);
      ok(await run("return ![...S.exploredCells].some((c) => ['5,5', '6,5', '3,9'].includes(c))"), "nothing behind a closed or secret door was seen while the page loaded");
      await run("S.choosing = false; const card = document.querySelector('dialog'); card?.remove(); dispatchEvent(new Event('vtt-me-changed')); V.zoom(1.4)"); await player.waitForTimeout(500); const at = (x, y) => run(`const c = V.screenAt(${x}, ${y}); return [Math.round(c.x), Math.round(c.y)]`), sees = (id) => run(`const t = S.tokens.${id}, c = V.screenAt(t.x, t.y); return V.pickToken(c.x, c.y - 6)`), peek = (x, y, up) => run(`const c = V.screenAt(${x}, ${y}); return JSON.stringify(V.peekAt(c.x, c.y - ${up}))`);
      let [near, far] = await bright(await pic("player-shut"), [await at(460, 380), await at(300, 60)]); ok(near > 40 && far < 4, `a player sees the room (${near}) and not behind the wall (${far})`);
      ok(await sees("t1") === "t1" && await sees("t4") === null, "a player sees their own figure and not the one behind the wall");
      ok(await peek(260, 420, 4) !== '{"type":"object","id":"s2"}', "a hidden lever is not there for a player"); ok(!/d2/.test(await peek(160, 380, 14)), "a secret door gives nothing away");
      await run("await put('tokens/t1/x', 300); await put('tokens/t1/y', 300); await put('objects/d1/state', 'open')"); await player.waitForTimeout(700);
      [near, far] = await bright(await pic("player-open"), [await at(340, 340), await at(300, 120)]); ok(near > 40 && far > 40, `an open door shows what is behind it (${far})`);
      await run("await put('atmosphere', { time: 21.5, weather: 'rain', color: '#4d86b8', wind: 0.9 }); V.setFirstPerson('t1')"); await pic("player-eyes-rain"); await run("V.setFirstPerson(null)"); await pic("player-rain"); await player.close();
    }
    const run = (code) => page.evaluate(`(async () => { const S = (await import('/DnD/Geez3DVtt/js/vtt/state.js')).S, put = (await import('/DnD/Geez3DVtt/js/store.js')).put, V = S.v3d; ${code} })()`), shot = async (n) => { await page.waitForTimeout(700); if (out) { fs.mkdirSync(out, { recursive: true }); await page.screenshot({ path: path.join(out, n + ".png") }); } };
    const far = () => run("let w = 0; for (const [x, y] of [[420, 380], [120, 40], [900, 600], [700, 300]]) { const c = V.screenAt(x, y), g = V.groundAt(c.x, c.y); w = Math.max(w, g ? Math.hypot(g.x - x, g.y - y) : 999); } return w"), at = (x, y) => run(`const c = V.screenAt(${x}, ${y}); return [c.x, c.y]`);
    await shot("angled"); ok(await far() < 2, "the pointer finds the place on the floor");
    const peek = async (x, y, up = 0) => { const c = await at(x, y); return run(`return JSON.stringify(V.peekAt(${c[0]}, ${c[1] - up}))`); };
    ok(await peek(420, 380, 10) === '{"type":"token","id":"t1"}', "a figure can be clicked");
    ok(await peek(300, 240, 12) === '{"type":"object","id":"d1"}', "a door can be clicked");
    ok(await peek(240, 240, 12) === '{"type":"wall","id":"w1"}', "a wall can be clicked");
    ok(await peek(500, 300, 5) === '{"type":"prop","id":"p1"}', "a prop can be clicked");
    ok(await peek(700, 300, 4) === '{"type":"object","id":"s1"}' && await peek(860, 100, 4) === '{"type":"prop","id":"p4"}', "a lever and an unknown prop stand there as blocks");
    ok(await peek(160, 380, 14) === '{"type":"object","id":"d2"}', "the GM can click the secret door");
    // the real mouse: a door opens, a token is dragged, the camera orbits and pans
    let c = await at(300, 240); await page.mouse.click(c[0], c[1] - 12); await page.waitForTimeout(900);
    ok(await run("return S.objects.d1.state") === "open", "a click opens the door"); await shot("door-open");
    c = await at(420, 380); const to = await at(540, 340); await page.mouse.move(c[0], c[1] - 10); await page.mouse.down(); await page.mouse.move(...to, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(500);
    ok(await run("return [S.tokens.t1.x, S.tokens.t1.y].join()") === "540,340", "a figure can be dragged to a square: " + await run("return [S.tokens.t1.x, S.tokens.t1.y].join()"));
    const before = await at(420, 380); await page.mouse.move(300, 700); await page.mouse.down({ button: "right" }); await page.mouse.move(420, 660, { steps: 4 }); await page.mouse.up({ button: "right" }); const after = await at(420, 380);
    ok(Math.hypot(before[0] - after[0], before[1] - after[1]) > 5 && await far() < 2, "right-drag turns the view");
    await run("V.ruler({ x: 100, y: 380 }, { x: 800, y: 380 }); V.setGrid(true); V.ping({ x: 700, y: 560 })"); await shot("turned");
    await page.click("#bar-top"); await page.waitForTimeout(500); await shot("top");
    ok(await run("return V.isTopDown()") && await far() < 1, "straight down works");
    const box = await run("const f = document.getElementById('map'), m = f.getScreenCTM(), c = V.screenAt(700, 300); return [m.a * 700 + m.e - c.x, m.d * 300 + m.f - c.y]"); ok(Math.hypot(...box) < 2, `the flat drawing layer lies on the floor (${box.map((n) => n.toFixed(1))} px off)`);
    await page.click("#bar-top"); await run("V.setGrid(false); V.ruler(null); V.setFirstPerson('t1')"); await shot("eyes"); ok(await run("return V.isFirstPerson() && !!V.facing()"), "first person works"); await run("V.setFirstPerson(null)");
    await run("await put('map/level', 1)"); await page.waitForTimeout(700); await shot("upstairs"); ok(await far() < 2 && await peek(580, 420, 8) === '{"type":"token","id":"t3"}', "the floor above works"); await run("await put('map/level', 0)"); await page.waitForTimeout(500);
    await run("await put('atmosphere', { time: 12, weather: 'snow', color: '#ffffff', wind: 0.2 }); await put('map/fog', { a: { x: 80, y: 0, w: 400, h: 200, lv: 0 } })"); await shot("gm-snow-fog");
    ok(!errors.length, "no errors" + (errors.length ? ": " + errors.slice(0, 3).join(" | ").slice(0, 900) : ""));
  } catch (err) { ok(false, err.message.slice(0, 600) + " " + errors.slice(0, 3).join(" | ").slice(0, 900)); } finally { await browser.close(); server.kill(); }
})();

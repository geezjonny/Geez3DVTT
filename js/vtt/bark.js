// Ability auras around the edges of a player's table while their sheet has the ability active:
// thorned vines for a bark ability (Bark Arm, Barkskin), black bark with a red glow for Bloodthirst,
// black-green flames for Queen of the Dead, crystal growth for Crystal Cannon, curling white wind for Wind Form.
import { watchAt } from "../store.js";

export function abilityActive(pc, name) {
  return Object.entries(pc?.activeEffects || {}).some(([id, a]) => {
    const [group, key] = id.split(":"), left = a?.remainingMinutes;
    return (left === -1 || left > 0) && name.test(pc[group]?.[key]?.label || "");
  });
}

const GROW_MS = 4500;
const TOKEN_GLOWS = [[/bark/i, "#e0962f"], [/bloodthirst/i, "#ff2436"], [/queen of the dead/i, "#3dff7a"], [/crystal cannon/i, "#52c8ff"], [/wind form/i, "#eefaff"]];
const TOKEN_LOOKS = [[/bark/i, { barkArm: true, roots: true, main: "none" }], [/bloodthirst/i, { eyeGlow: "#ff1020", bladeGlow: "#ff1020" }], [/queen of the dead/i, { hairGlow: "#3dff7a", hairFloat: true, eyeGlow: "#000000", eyeDark: "#000000", flames: true }], [/bark form/i, { barkSkin: true, roots: true, style: "bare", hat: "none", cape: "none", hair: "bald", beard: "none", main: "none", off: "none", eyeGlow: "#c6ff4a", eyeDark: "#1c1004" }], [/crystal cannon/i, { crystal: true, eyeGlow: "#7fe8ff", eyeDark: "#0f3f66" }], [/wind form/i, { wind: true, eyeGlow: "#ffffff", eyeDark: "#2f9dff", eyeSpark: "#9fe0ff", stringSpark: "#9fe0ff" }]];
// How a character's figure changes while those abilities are on, or null. roots, wind, flames: that ring instead of the glowing one.
export const tokenLook = (pc) => { const on = TOKEN_LOOKS.filter(([name]) => abilityActive(pc, name)); return on.length ? Object.assign({}, ...on.map(([, look]) => look)) : null; };
// The colour a character's token glows while one of these abilities is on, or null.
export const tokenGlow = (pc) => TOKEN_GLOWS.find(([name]) => abilityActive(pc, name))?.[1] || null;
function aura(myPc, domId, name, build, draw, flicker = false) {
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d");
  canvas.id = domId; canvas.setAttribute("aria-hidden", "true");
  // under the floating windows (z 7) and never in the way of a click
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:6;pointer-events:none";
  canvas.hidden = true; document.body.append(canvas);

  let off = null, goal = 0, grown = 0, frame = 0, last = 0, painted = 0;
  const size = () => { canvas.width = innerWidth; canvas.height = innerHeight; build(canvas.width, canvas.height); };
  const paint = (now = 0) => { painted = now; g.clearRect(0, 0, canvas.width, canvas.height); draw(g, canvas.width, canvas.height, grown, now / 1000); };

  function step(now) {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches, by = still ? 1 : Math.max(0, now - last) / GROW_MS;
    last = now; grown = goal ? Math.min(1, grown + by) : Math.max(0, grown - by * 2);
    const moving = flicker && goal && !still;
    if (grown !== goal || !moving || now - painted > 45) paint(now);   // a burning aura idles near 20 fps for weak PCs
    canvas.hidden = !grown;
    frame = grown === goal && !moving ? 0 : requestAnimationFrame(step);
  }
  function aim(on) {
    goal = on ? 1 : 0;
    if (frame || grown === goal) return;
    if (!grown) { size(); canvas.hidden = false; }
    last = performance.now(); frame = requestAnimationFrame(step);
  }

  addEventListener("resize", () => { if (!canvas.hidden) { size(); paint(); } });
  addEventListener("vtt-me-changed", () => {
    off?.(); off = null; aim(false);
    const id = myPc()?.id;
    if (id) off = watchAt(`characters/pcs/${id}`, (pc) => aim(abilityActive(pc, name)));
  });
}

// Darkens the corners, reaching a little way along the edges.
function gloom(g, w, h, alpha) {
  const shade = g.createRadialGradient(0, 0, .95, 0, 0, 1.42);
  shade.addColorStop(0, "#0000"); shade.addColorStop(1, `rgba(6, 2, 10, ${alpha})`);
  g.save(); g.translate(w / 2, h / 2); g.scale(w / 2, h / 2); g.fillStyle = shade; g.fillRect(-1, -1, 2, 2); g.restore();
}

// Woody vines creep from both ends of every edge, throwing curled tendrils inward as they go. coil tightens and lengthens the curls.
function creepers(w, h, coil = 1) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const vines = [];
  for (const [len, x, y, turn] of [[w, 0, 0, 0], [h, w, 0, Math.PI / 2], [w, w, h, Math.PI], [h, 0, h, -Math.PI / 2]])
    for (const dir of [1, -1])
      for (const [thick, share] of [[7, .62], [4, .45]]) {
        const reach = len * share * (.85 + rnd() * .3), phase = rnd() * 6, wave = 45 + rnd() * 30, main = { x, y, turn, thick, pts: [] };
        vines.push(main);
        for (let d = 0, next = 30 + rnd() * 40; d <= reach; d += 5) {
          const u = dir > 0 ? d - 8 : len + 8 - d, v = 4 + Math.sin(d / wave + phase) * 2.5 + Math.sin(d / 13 + phase) * 1.4 + (rnd() - .5) * 1.6, born = d / reach * .8;
          main.pts.push([u, v, born]);
          if (d < next) continue;
          next = d + 45 + rnd() * 60;
          const twig = { x, y, turn, thick: thick * .45, pts: [[u, v, born]] }, curl = (rnd() < .5 ? -1 : 1) * (.08 + rnd() * .1) * coil, n = Math.round((8 + Math.floor(rnd() * 8)) * coil);
          for (let k = 1, a = Math.atan2(1, dir * (.4 + rnd())), tu = u, tv = v; k <= n; k++) {
            a += curl * (.3 + 2 * (k / n) ** 2); tu += Math.cos(a) * 1.8 * coil; tv += Math.sin(a) * 1.8 * coil;
            twig.pts.push([tu, Math.max(2, tv), born + k / n * .2]);
          }
          vines.push(twig);
        }
      }
  return vines;
}

const BARK = { outline: "#030101", bark: "#21140f", ridge: "#5b4638", thorn: "#140b08", edge: "#9a8470" };
const BLACK_BARK = { outline: "#000000", bark: "#100b0d", ridge: "#554349", thorn: "#080405", edge: "#d8a0a4" };

// Hooked thorns on alternating sides, drawn under the stem so their roots are hidden.
function thorns(g, { thick, pts }, live, grown, wood) {
  for (let i = 2; i < live.length - 1; i += 3) {
    const [u, v, born] = live[i], [pu, pv] = live[i - 1], along = Math.atan2(v - pv, u - pu), side = i % 2 ? 1 : -1;
    const grow = Math.min(1, (grown - born) * 6), long = (4.5 + thick) * (1 - .6 * i / pts.length) * grow, a = along + side * 1.15;
    g.beginPath(); g.moveTo(u - Math.cos(along) * 3, v - Math.sin(along) * 3);
    g.quadraticCurveTo(u + Math.cos(a) * long * .6, v + Math.sin(a) * long * .6, u + Math.cos(a - side * .5) * long * 1.3, v + Math.sin(a - side * .5) * long * 1.3);
    g.lineTo(u + Math.cos(along) * 3, v + Math.sin(along) * 3); g.closePath();
    g.fillStyle = wood.thorn; g.fill(); g.lineWidth = 1.2; g.strokeStyle = wood.edge; g.stroke();
  }
}

// Tapers toward the growing tip. Outline, bark, ridge and glowing sap are separate passes so segments don't band.
function vine(g, it, grown, wood) {
  const { x, y, turn, thick, pts } = it, live = pts.filter((p) => p[2] <= grown);
  if (live.length < 2) return;
  g.save(); g.translate(x, y); g.rotate(turn); g.lineCap = "round";
  thorns(g, it, live, grown, wood);
  const passes = [[3.5, 1, 0, wood.outline], [0, 1, 0, wood.bark], [0, .28, -.22, wood.ridge]];
  if (thick >= 6) passes.push([0, .24, .14, wood.sap || "#e0121c", wood.sapGlow || "#ff0014"]);   // glowing sap (blood-red unless the wood says) in the thickest vines
  for (const [extra, scale, shift, ink, glow] of passes) {
    g.shadowColor = glow || "transparent"; g.shadowBlur = glow ? 16 : 0;
    for (let i = 1; i < live.length; i++) {
      if (glow && Math.sin(i / 3.5 + thick) < .25) continue;   // broken into cracks
      const [au, av] = live[i - 1], [bu, bv, born] = live[i];
      const wide = thick * (1 - .7 * i / pts.length) * Math.min(1, .25 + (grown - born) * 4);
      g.beginPath(); g.moveTo(au, av + wide * shift); g.lineTo(bu, bv + wide * shift);
      g.lineWidth = wide * scale + extra; g.strokeStyle = ink; g.stroke();
    }
  }
  g.restore();
}

// A soft coloured light behind the vines; draw it for all of them first.
function halo(g, vines, grown, light, ink) {
  for (const { x, y, turn, thick, pts } of vines) {
    const live = pts.filter((p) => p[2] <= grown);
    if (live.length < 2) continue;
    g.save(); g.translate(x, y); g.rotate(turn); g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); live.forEach(([u, v]) => g.lineTo(u, v));
    g.shadowColor = light; g.shadowBlur = 24; g.strokeStyle = ink; g.lineWidth = thick + 5; g.stroke();
    g.restore();
  }
}

export function initBark(myPc) {
  let vines = [];
  const build = (w, h) => { vines = creepers(w, h); };

  function draw(g, w, h, grown) {
    gloom(g, w, h, .85 * grown);   // darkness closing in with the vines
    vines.forEach((v) => vine(g, v, grown, BARK));
  }

  aura(myPc, "bark", /bark/i, build, draw);
}

// Seris: Bark Arm's vines in black bark, with a red glow behind them.
export function initBloodthirst(myPc) {
  let vines = [];

  function draw(g, w, h, grown) {
    gloom(g, w, h, .85 * grown);
    halo(g, vines, grown, "#ff0018", "rgba(190, 6, 22, .42)");
    vines.forEach((v) => vine(g, v, grown, BLACK_BARK));
  }

  aura(myPc, "bloodthirst", /bloodthirst/i, (w, h) => { vines = creepers(w, h); }, draw);
}

// Ashara: black-green flames like Amaterasu, dark bodies with a bright rim, creeping in from the corners along every edge.
export function initDeathFlame(myPc) {
  let tongues = [];
  const build = (w, h) => {
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    tongues = [];
    for (const [len, x, y, turn] of [[w, 0, 0, 0], [h, w, 0, Math.PI / 2], [w, w, h, Math.PI], [h, 0, h, -Math.PI / 2]])
      for (let at = -10 + rnd() * 10; at < len + 10; at += 9 + rnd() * 15) {
        const corner = 1 - Math.abs(at / len - .5) * 2;   // taller and earlier toward the corners
        tongues.push({ x, y, turn, at, wide: 14 + rnd() * 18, tall: .5 + rnd() * .7 + corner * .6, phase: rnd() * 7, speed: 2.5 + rnd() * 3, born: (1 - corner) * .6 + rnd() * .2 });
      }
    tongues.sort((a, b) => b.tall - a.tall);   // tall ones first, so the small ones lick in front
  };

  function draw(g, w, h, grown, t) {
    const beat = .5 - .5 * Math.cos(t * 2.2), reach = Math.min(w, h) * (.085 + .015 * beat);
    gloom(g, w, h, .85 * grown);
    const sides = [[w, 0, 0, 0], [h, w, 0, Math.PI / 2], [w, w, h, Math.PI], [h, 0, h, -Math.PI / 2]];
    g.save(); g.globalCompositeOperation = "lighter";
    for (const [len, x, y, turn] of sides) {
      g.save(); g.translate(x, y); g.rotate(turn);
      const bed = g.createLinearGradient(0, 0, 0, reach * .8);
      bed.addColorStop(0, `rgba(30, 255, 100, ${(.3 + .1 * beat) * .6 * grown})`); bed.addColorStop(1, "rgba(10, 120, 50, 0)");
      g.fillStyle = bed; g.fillRect(0, 0, len, reach * .8); g.restore();
    }
    g.restore();
    g.save(); g.lineJoin = "round";
    const shape = (c, { at, wide, top, lean }) => {
      c.beginPath(); c.moveTo(at - wide, -2);
      c.bezierCurveTo(at - wide * 1.1, top * .35, at - lean * .5, top * .6, at + lean, top);   // an S-curve that flicks over at the tip
      c.bezierCurveTo(at + lean * .3 + wide * .5, top * .55, at + wide * 1.1, top * .3, at + wide, -2);
      c.closePath();
    };
    const live = tongues.flatMap((it) => {
      const life = Math.min(1, Math.max(0, (grown - it.born) / (1 - it.born)));
      if (!life) return [];
      const lick = .75 + .25 * Math.sin(t * it.speed + it.phase) + .15 * Math.sin(t * it.speed * 2.3 + it.phase * 3);
      return [{ ...it, life, top: reach * .35 * it.tall * lick * life, lean: Math.sin(t * it.speed * .7 + it.phase) * it.wide * 1.1 }];
    });
    // every rim first, then every black body over them: only the outline of the whole mass stays lit
    for (const [pass, ink] of [[0, null], [1, null]])
      for (const [len, x, y, turn] of sides) {
        g.save(); g.translate(x, y); g.rotate(turn);
        const body = g.createLinearGradient(0, 0, 0, reach * .55);
        body.addColorStop(0, "rgb(30, 150, 70)"); body.addColorStop(.5, "rgb(14, 90, 42)"); body.addColorStop(1, "rgb(5, 40, 20)");   // mostly green, darkening toward the tips
        for (const it of live) {
          if (it.x !== x || it.y !== y || it.turn !== turn) continue;
          shape(g, it);
          if (pass) { g.fillStyle = body; g.fill(); }
          else {
            g.strokeStyle = `rgba(30, 255, 110, ${.14 * it.life})`; g.lineWidth = 15; g.stroke();
            g.strokeStyle = `rgba(140, 255, 175, ${.95 * it.life})`; g.lineWidth = 1.8; g.stroke();
          }
        }
        if (pass) { g.fillStyle = body; g.fillRect(0, -2, len, reach * .06 * grown); }   // a solid base the flames rise from
        g.restore();
      }
    g.restore();
  }

  aura(myPc, "deathflame", /queen of the dead/i, build, draw, true);
}

// Rurik: Lark's creeping growth in crystal, with shards for thorns, an icy glaze and travelling glints.
export function initCrystal(myPc) {
  let veins = [];

  function draw(g, w, h, grown, t) {
    const glaze = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.hypot(w, h) / 2);
    glaze.addColorStop(0, "#9fe8ff00"); glaze.addColorStop(1, `rgba(120, 190, 255, ${.3 * grown})`);
    g.fillStyle = glaze; g.fillRect(0, 0, w, h);
    for (const { x, y, turn, thick, pts } of veins) {
      g.save(); g.translate(x, y); g.rotate(turn); g.lineJoin = "miter";
      const live = pts.filter((p) => p[2] <= grown);
      for (let i = 2; i < live.length - 1; i += 3) {   // faceted shards where Lark has thorns
        const [u, v, born] = live[i], [pu, pv] = live[i - 1], along = Math.atan2(v - pv, u - pu), side = i % 2 ? 1 : -1;
        const long = (9 + thick * 2.6) * (1 - .6 * i / pts.length) * Math.min(1, (grown - born) * 6), a = along + side * 1.15, half = 2 + thick * .55;
        const tu = u + Math.cos(a) * long, tv = v + Math.sin(a) * long, glint = Math.max(0, Math.sin(t * 1.8 - u / 90 + turn)) ** 8;
        for (const [dir, light] of [[-1, 76], [1, 46]]) {   // a lit and a shaded facet
          g.beginPath(); g.moveTo(u, v); g.lineTo(u + Math.cos(along) * half * dir + Math.cos(a) * long * .55, v + Math.sin(along) * half * dir + Math.sin(a) * long * .55); g.lineTo(tu, tv); g.closePath();
          g.fillStyle = `hsla(${190 + (i * 7) % 40}, 85%, ${light + glint * 20}%, .85)`; g.fill();
          g.strokeStyle = `rgba(235, 252, 255, ${.45 + glint * .55})`; g.lineWidth = .8; g.stroke();
        }
      }
      for (const [scale, ink] of [[1, "#2f6fb8"], [.35, "#d9f8ff"]])
        for (let i = 1; i < live.length; i++) {
          g.beginPath(); g.moveTo(live[i - 1][0], live[i - 1][1]); g.lineTo(live[i][0], live[i][1]);
          g.lineWidth = thick * (1 - .7 * i / pts.length) * scale + .5; g.strokeStyle = ink; g.stroke();
        }
      g.restore();
    }
  }

  aura(myPc, "crystal", /crystal cannon/i, (w, h) => { veins = creepers(w, h); }, draw, true);
}

// Liora: Lark's creeping growth as curling white wind, with eddies spinning all along the border.
export function initWind(myPc) {
  let strands = [], eddies = [];

  function build(w, h) {
    strands = creepers(w, h, 2.1);
    let seed = 31; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    eddies = [];
    for (const [len, x, y, turn] of [[w, 0, 0, 0], [h, w, 0, Math.PI / 2], [w, w, h, Math.PI], [h, 0, h, -Math.PI / 2]])
      for (let at = rnd() * 30; at < len; at += 48 + rnd() * 52) {
        const corner = Math.abs(at / len - .5) * 2, r = 11 + rnd() * 17 + corner ** 3 * 22;
        eddies.push({ x, y, turn, at, r, v: r * (.55 + rnd() * .45), spin: rnd() < .5 ? -1 : 1, speed: .5 + rnd() * .9, phase: rnd() * 7, born: (1 - corner) * .6 + rnd() * .15 });
      }
  }

  // Strokes a tapering line as a soft wide pass under a bright thin one: glows without costly shadow blur.
  function gust(g, pts, thick) {
    for (let part = 0; part < 3; part++) {
      const from = Math.floor(pts.length * part / 3), to = Math.min(pts.length, Math.floor(pts.length * (part + 1) / 3) + 1);
      if (to - from < 2) continue;
      g.beginPath(); for (let i = from; i < to; i++) g.lineTo(pts[i][0], pts[i][1]);
      const wide = thick * (1 - .3 * part) + .5;
      g.strokeStyle = "rgba(190, 232, 255, .16)"; g.lineWidth = wide + 6; g.stroke();
      g.strokeStyle = `rgba(245, 253, 255, ${.85 - .2 * part})`; g.lineWidth = wide; g.stroke();
    }
  }

  function draw(g, w, h, grown, t) {
    g.save(); g.lineCap = "round"; g.lineJoin = "round";
    for (const { x, y, turn, thick, pts } of strands) {
      g.save(); g.translate(x, y); g.rotate(turn);
      gust(g, pts.filter((p) => p[2] <= grown), thick * .55);
      g.restore();
    }
    for (const { x, y, turn, at, r, v, spin, speed, phase, born } of eddies) {
      const k = Math.min(1, (grown - born) / .25); if (k <= 0) continue;
      g.save(); g.translate(x, y); g.rotate(turn);
      for (const [arm, size] of [[0, 1], [Math.PI, .62]]) {   // two arms, wound from the outside in
        const pts = [];
        for (let i = 0; i <= 30 * k; i++) {
          const f = i / 30, a = phase + arm + spin * (t * speed * 1.6 + f * Math.PI * 3), far = r * size * (1 - .85 * f);
          pts.push([at + Math.cos(a) * far, v + Math.sin(a) * far]);
        }
        gust(g, pts, 2.4 * size);
      }
      g.restore();
    }
    g.restore();
  }

  aura(myPc, "wind", /wind form/i, build, draw, true);
}

// Ability auras around the edges of a player's table while their sheet has the ability active:
// thorned vines for a bark ability (Bark Arm, Barkskin), black and red cracks for Bloodthirst,
// green flame for Queen of the Dead, crystal growth for Crystal Cannon, curling white wind for Wind Form.
import { watchAt } from "../store.js";

export function abilityActive(pc, name) {
  return Object.entries(pc?.activeEffects || {}).some(([id, a]) => {
    const [group, key] = id.split(":"), left = a?.remainingMinutes;
    return (left === -1 || left > 0) && name.test(pc[group]?.[key]?.label || "");
  });
}

const GROW_MS = 4500;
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

export function initBark(myPc) {
  let vines = [];
  const build = (w, h) => { vines = creepers(w, h); };

  // Hooked thorns on alternating sides, drawn under the stem so their roots are hidden.
  function thorns(g, { thick, pts }, live, grown) {
    for (let i = 2; i < live.length - 1; i += 3) {
      const [u, v, born] = live[i], [pu, pv] = live[i - 1], along = Math.atan2(v - pv, u - pu), side = i % 2 ? 1 : -1;
      const grow = Math.min(1, (grown - born) * 6), long = (4.5 + thick) * (1 - .6 * i / pts.length) * grow, a = along + side * 1.15;
      g.beginPath(); g.moveTo(u - Math.cos(along) * 3, v - Math.sin(along) * 3);
      g.quadraticCurveTo(u + Math.cos(a) * long * .6, v + Math.sin(a) * long * .6, u + Math.cos(a - side * .5) * long * 1.3, v + Math.sin(a - side * .5) * long * 1.3);
      g.lineTo(u + Math.cos(along) * 3, v + Math.sin(along) * 3); g.closePath();
      g.fillStyle = "#140b08"; g.fill(); g.lineWidth = 1.2; g.strokeStyle = "#9a8470"; g.stroke();
    }
  }

  // Tapers toward the growing tip. Outline, bark, ridge and glowing sap are separate passes so segments don't band.
  function vine(g, it, grown) {
    const { x, y, turn, thick, pts } = it, live = pts.filter((p) => p[2] <= grown);
    if (live.length < 2) return;
    g.save(); g.translate(x, y); g.rotate(turn); g.lineCap = "round";
    thorns(g, it, live, grown);
    const passes = [[3.5, 1, 0, "#030101"], [0, 1, 0, "#21140f"], [0, .28, -.22, "#5b4638"]];
    if (thick >= 6) passes.push([0, .24, .14, "#e0121c", "#ff0014"]);   // blood-red sap in the thickest vines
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

  function draw(g, w, h, grown) {
    gloom(g, w, h, .85 * grown);   // darkness closing in with the vines
    vines.forEach((v) => vine(g, v, grown));
  }

  aura(myPc, "bark", /bark/i, build, draw);
}

// Seris: jagged cracks split inward from the edges, black with a blood-red light inside.
export function initBloodthirst(myPc) {
  let cracks = [];

  function build(w, h) {
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    cracks = [];
    // Straight runs with sharp kinks, forking as they go; each point remembers when the split reaches it.
    function split(x, y, heading, length, thick, born, forks) {
      const pts = [[x, y, born]];
      for (let d = 0; d < length;) {
        const run = 5 + rnd() * 9, a = heading + (rnd() - .5) * 1.5;
        d += run; x += Math.cos(a) * run; y += Math.sin(a) * run;
        const at = born + d / length * .4;
        pts.push([x, y, at]);
        if (forks && d < length * .8 && rnd() < .16) split(x, y, heading + (rnd() < .5 ? -1 : 1) * (.6 + rnd() * .6), (length - d) * .7, thick * .6, at, forks - 1);
      }
      cracks.push({ thick, pts });
    }
    const deep = Math.min(w, h) * .077;
    for (const [len, x, y, turn] of [[w, 0, 0, 0], [h, w, 0, Math.PI / 2], [w, w, h, Math.PI], [h, 0, h, -Math.PI / 2]])
      for (let at = rnd() * 40; at < len; at += 55 + rnd() * 75) {
        const corner = Math.abs(at / len - .5) * 2, sx = x + Math.cos(turn) * at, sy = y + Math.sin(turn) * at;
        // mostly slanting along the edge, so they stay shallow
        split(sx, sy, turn + (rnd() < .5 ? .5 : Math.PI - .5) + (rnd() - .5) * .6, deep * (.5 + corner * .9 + rnd() * .7), 5 + corner * 4 + rnd() * 2, (1 - corner) * .3 + rnd() * .1, 2);
      }
  }

  function draw(g, w, h, grown) {
    gloom(g, w, h, .45 * grown);
    g.save(); g.lineCap = "round";
    // all the black first, then all the light, so crossings stay one open fissure
    for (const [extra, scale, ink, glow] of [[3, 1.6, "#050002", "#3a0004"], [0, .42, "#9c0610", "#c4000c"]]) {
      g.shadowColor = glow || "transparent"; g.shadowBlur = glow ? 7 : 0; g.strokeStyle = ink;
      for (const { thick, pts } of cracks)
        for (let i = 1; i < pts.length && pts[i - 1][2] < grown; i++) {
          const [ax, ay, from] = pts[i - 1], [bx, by, to] = pts[i], k = Math.min(1, (grown - from) / (to - from));
          g.lineWidth = thick * (1 - .85 * i / pts.length) * scale + extra;
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k); g.stroke();
        }
    }
    g.restore();
  }

  aura(myPc, "bloodthirst", /bloodthirst/i, build, draw);
}

// Ashara: tongues of green fire licking in from every edge, redrawn as long as it burns.
export function initDeathFlame(myPc) {
  function draw(g, w, h, grown, t) {
    gloom(g, w, h, .5 * grown);
    const deep = Math.min(w, h) * .09 * grown;
    g.save(); g.globalCompositeOperation = "lighter";
    for (const [len, x, y, turn] of [[w, 0, 0, 0], [h, w, 0, Math.PI / 2], [w, w, h, Math.PI], [h, 0, h, -Math.PI / 2]]) {
      g.save(); g.translate(x, y); g.rotate(turn);
      for (const [tall, wide, step, speed, root, tip] of [[1.15, 40, 27, 2.1, "#0b7a2ccc", "#02301000"], [.72, 26, 21, 3.4, "#23e05a99", "#0a6a2400"], [.36, 18, 19, 5, "#d8ffb099", "#4dff7a00"]]) {
        const fire = g.createLinearGradient(0, 0, 0, deep * tall * 1.2);
        fire.addColorStop(0, root); fire.addColorStop(1, tip); g.fillStyle = fire;
        g.beginPath();
        for (let at = 0, i = 0; at <= len + step; at += step, i++) {
          const flick = Math.max(.15, .7 + .45 * Math.sin(i * .9 - t * speed) * Math.sin(i * 2.7 + t * speed * .6) + .35 * Math.sin(i * 4.3 + t * speed * 1.4)), sway = (Math.sin(i * 1.7 + t * speed) + .6) * wide * .55, high = deep * tall * flick;
          g.moveTo(at - wide / 2, -2);
          g.bezierCurveTo(at - wide * .45, high * .45, at + sway * 1.4, high * .55, at + sway, high);
          g.bezierCurveTo(at + sway * .2, high * .55, at + wide * .45, high * .4, at + wide / 2, -2);
        }
        g.fill();
      }
      g.restore();
    }
    g.restore();
  }

  aura(myPc, "deathflame", /queen of the dead/i, () => {}, draw, true);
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

// Liora: Lark's creeping growth as curling white wind.
export function initWind(myPc) {
  let strands = [];

  function draw(g, w, h, grown) {
    g.save(); g.lineCap = "round"; g.shadowColor = "#cfefff"; g.shadowBlur = 8;
    for (const { x, y, turn, thick, pts } of strands) {
      g.save(); g.translate(x, y); g.rotate(turn);
      for (let i = 1; i < pts.length && pts[i][2] <= grown; i++) {
        const [au, av] = pts[i - 1], [bu, bv] = pts[i], thin = 1 - .75 * i / pts.length;
        g.beginPath(); g.moveTo(au, av); g.lineTo(bu, bv);
        g.lineWidth = thick * .7 * thin + .6; g.strokeStyle = `rgba(245, 253, 255, ${.35 + .5 * thin})`; g.stroke();
      }
      g.restore();
    }
    g.restore();
  }

  aura(myPc, "wind", /wind form/i, (w, h) => { strands = creepers(w, h, 1.7); }, draw);
}

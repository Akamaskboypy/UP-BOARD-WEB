// Moving effects for the scene themes, drawn on a canvas: falling snow and petals (in front of the
// app, never catching taps) and stars, fireflies, bubbles and sparks (behind it). Each effect keeps
// a fixed set of particles and moves them by elapsed time, so a slow frame never changes the speed.
import type { SceneEffect } from './themes';

export interface EffectRunner {
  frame(dt: number, t: number): void;
}

type Ctx = CanvasRenderingContext2D;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Particle count for this screen: one per `per` square pixels, within limits */
const count = (w: number, h: number, per: number, min: number, max: number) => Math.round(clamp((w * h) / per, min, max));

/** A soft round sprite (radial gradient), drawn scaled instead of building a gradient per particle */
function glowSprite(stops: [number, string][], size = 64): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

/** Light mode flake: white, with a soft shadow just below it so it shows on white cards too */
function shadowedFlake(size = 64): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const blob = (cx: number, cy: number, r: number, stops: [number, string][]) => {
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    for (const [o, col] of stops) grad.addColorStop(o, col);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  };
  const m = size / 2;
  blob(m, m + size * 0.07, size * 0.42, [[0, 'rgba(70,105,150,0.42)'], [0.45, 'rgba(70,105,150,0.18)'], [1, 'rgba(70,105,150,0)']]);
  blob(m, m - size * 0.02, size * 0.3, [[0, 'rgba(255,255,255,1)'], [0.6, 'rgba(255,255,255,0.95)'], [1, 'rgba(255,255,255,0)']]);
  return c;
}

function snow(ctx: Ctx, w: number, h: number, dark: boolean): EffectRunner {
  // Light mode: a faint blue rim so white flakes still show on the pale sky and on white cards
  const sprite = dark
    ? glowSprite([[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']])
    : shadowedFlake();
  const flakes = Array.from({ length: count(w, h, 8500, 40, 170) }, () => {
    const r = 0.9 + Math.random() ** 2.2 * 3.2; // mostly small, a few big near ones
    return {
      x: rand(0, w), y: rand(-h, h), r,
      vy: 16 + r * 13, amp: rand(6, 22), freq: rand(0.25, 0.7), ph: rand(0, 6.28),
      a: clamp(0.45 + r / 6, 0.45, 0.95),
    };
  });
  return {
    frame(dt, t) {
      const wind = Math.sin(t * 0.07) * 10;
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.x += wind * dt * (f.r / 3);
        if (f.y > h + 10) { f.y = -10; f.x = rand(0, w); }
        if (f.x < -30) f.x += w + 60; else if (f.x > w + 30) f.x -= w + 60;
        const x = f.x + Math.sin(t * f.freq + f.ph) * f.amp;
        const s = f.r * (dark ? 4 : 5.2);
        ctx.globalAlpha = f.a;
        ctx.drawImage(sprite, x - s / 2, f.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
    },
  };
}

function petals(ctx: Ctx, w: number, h: number, dark: boolean): EffectRunner {
  // One petal drawn once: a rounded teardrop with the little notch cherry petals have
  const sprite = document.createElement('canvas');
  sprite.width = 40; sprite.height = 48;
  const g = sprite.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 48);
  grad.addColorStop(0, dark ? '#FBCFE8' : '#FCE7F3');
  grad.addColorStop(1, dark ? '#F472B6' : '#F472B6');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(20, 46);
  g.bezierCurveTo(2, 34, 2, 10, 13, 4);
  g.lineTo(20, 10);
  g.lineTo(27, 4);
  g.bezierCurveTo(38, 10, 38, 34, 20, 46);
  g.fill();
  const list = Array.from({ length: count(w, h, 42000, 10, 30) }, () => ({
    x: rand(0, w), y: rand(-h, h), s: rand(0.32, 0.55), vy: rand(22, 42), vx: rand(6, 22),
    rot: rand(0, 6.28), vr: rand(-1.2, 1.2), flip: rand(0, 6.28), vf: rand(1.2, 2.6), amp: rand(10, 30), ph: rand(0, 6.28),
  }));
  return {
    frame(dt, t) {
      for (const p of list) {
        p.y += p.vy * dt; p.x += p.vx * dt; p.rot += p.vr * dt; p.flip += p.vf * dt;
        if (p.y > h + 30) { p.y = -30; p.x = rand(-w * 0.2, w); }
        if (p.x > w + 40) p.x -= w + 80;
        ctx.save();
        ctx.translate(p.x + Math.sin(t * 0.8 + p.ph) * p.amp, p.y);
        ctx.rotate(p.rot);
        ctx.scale(p.s * (0.25 + 0.75 * Math.abs(Math.cos(p.flip))), p.s);
        ctx.globalAlpha = dark ? 0.85 : 0.9;
        ctx.drawImage(sprite, -20, -24);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
  };
}

function stars(ctx: Ctx, w: number, h: number, dark: boolean, density = 1): EffectRunner {
  const sprite = dark
    ? glowSprite([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(224,231,255,0.8)'], [1, 'rgba(224,231,255,0)']])
    : glowSprite([[0, 'rgba(99,102,241,0.9)'], [0.35, 'rgba(99,102,241,0.45)'], [1, 'rgba(99,102,241,0)']]);
  const list = Array.from({ length: Math.round(count(w, h, dark ? 4200 : 12000, 30, 280) * density) }, () => ({
    x: rand(0, w), y: h * Math.random() ** 1.35 * 0.78, r: 0.5 + Math.random() ** 3 * 1.6,
    a: rand(0.35, 1), f: rand(0.4, 1.8), ph: rand(0, 6.28),
  }));
  let shoot: { x: number; y: number; age: number } | null = null;
  let nextShoot = rand(3, 8);
  return {
    frame(dt, t) {
      for (const s of list) {
        const tw = 0.55 + 0.45 * Math.sin(t * s.f + s.ph);
        const sz = s.r * 5;
        ctx.globalAlpha = s.a * tw * (dark ? 1 : 0.6);
        ctx.drawImage(sprite, s.x - sz / 2, s.y - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
      if (!dark || density < 1) return;
      // Now and then a shooting star crosses the top of the sky
      nextShoot -= dt;
      if (!shoot && nextShoot <= 0) { shoot = { x: rand(0, w * 0.6), y: rand(0, h * 0.3), age: 0 }; nextShoot = rand(7, 15); }
      if (shoot) {
        shoot.age += dt;
        const life = 0.9, p = shoot.age / life;
        if (p >= 1) { shoot = null; return; }
        const d = p * Math.min(w, 900), len = 150;
        const hx = shoot.x + d, hy = shoot.y + d * 0.42;
        const tx = hx - len, ty = hy - len * 0.42;
        const grad = ctx.createLinearGradient(tx, ty, hx, hy);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(1, `rgba(255,255,255,${0.9 * Math.sin(p * Math.PI)})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
      }
    },
  };
}

function fireflies(ctx: Ctx, w: number, h: number, dark: boolean): EffectRunner {
  const sprite = dark
    ? glowSprite([[0, 'rgba(236,252,203,1)'], [0.18, 'rgba(217,249,157,0.9)'], [0.45, 'rgba(163,230,53,0.28)'], [1, 'rgba(163,230,53,0)']])
    : glowSprite([[0, 'rgba(132,204,22,0.7)'], [0.4, 'rgba(132,204,22,0.25)'], [1, 'rgba(132,204,22,0)']]);
  const list = Array.from({ length: count(w, h, 26000, 12, 40) }, () => ({
    x0: rand(0, w), y0: rand(h * 0.25, h), a1: rand(0.08, 0.2), a2: rand(0.15, 0.35), p1: rand(0, 6.28), p2: rand(0, 6.28),
    A1: rand(30, 90), A2: rand(10, 30), f: rand(0.4, 1.1), ph: rand(0, 6.28), s: rand(18, 34), vy: rand(4, 12),
  }));
  return {
    frame(dt, t) {
      for (const p of list) {
        p.y0 -= p.vy * dt * (dark ? 0.3 : 1);
        if (p.y0 < -40) { p.y0 = h + 40; p.x0 = rand(0, w); }
        const x = p.x0 + Math.sin(t * p.a1 + p.p1) * p.A1 + Math.sin(t * p.a2 * 2.3 + p.p2) * p.A2;
        const y = p.y0 + Math.cos(t * p.a1 * 1.3 + p.p2) * p.A1 * 0.6;
        const pulse = dark ? 0.15 + 0.85 * Math.max(0, Math.sin(t * p.f + p.ph)) ** 2 : 0.5 + 0.3 * Math.sin(t * p.f + p.ph);
        const sz = dark ? p.s : p.s * 0.45;
        ctx.globalAlpha = pulse;
        ctx.drawImage(sprite, x - sz / 2, y - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
    },
  };
}

function bubbles(ctx: Ctx, w: number, h: number, dark: boolean): EffectRunner {
  // A thin ring with a small highlight, drawn once
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 48;
  const g = sprite.getContext('2d')!;
  g.strokeStyle = dark ? 'rgba(186,230,253,0.55)' : 'rgba(8,145,178,0.45)';
  g.lineWidth = 2;
  g.beginPath(); g.arc(24, 24, 21, 0, Math.PI * 2); g.stroke();
  g.fillStyle = dark ? 'rgba(224,242,254,0.12)' : 'rgba(255,255,255,0.35)';
  g.fill();
  g.strokeStyle = dark ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.95)';
  g.lineWidth = 3;
  g.beginPath(); g.arc(24, 24, 14, Math.PI * 1.1, Math.PI * 1.45); g.stroke();
  const list = Array.from({ length: count(w, h, 30000, 12, 36) }, () => ({
    x: rand(0, w), y: rand(0, h * 1.2), r: 2 + Math.random() ** 2 * 9, vy: 0, amp: rand(4, 14), f: rand(0.8, 2), ph: rand(0, 6.28),
  }));
  for (const b of list) b.vy = 18 + b.r * 5;
  return {
    frame(dt, t) {
      for (const b of list) {
        b.y -= b.vy * dt;
        if (b.y < -20) { b.y = h + rand(10, 80); b.x = rand(0, w); }
        const sz = b.r * 2;
        ctx.globalAlpha = clamp(b.y / (h * 0.35), 0, 1) * 0.9; // fade out near the surface
        ctx.drawImage(sprite, b.x + Math.sin(t * b.f + b.ph) * b.amp - b.r, b.y - b.r, sz, sz);
      }
      ctx.globalAlpha = 1;
    },
  };
}

function embers(ctx: Ctx, w: number, h: number, dark: boolean): EffectRunner {
  const sprite = dark
    ? glowSprite([[0, 'rgba(254,243,199,1)'], [0.2, 'rgba(253,186,116,0.95)'], [0.5, 'rgba(249,115,22,0.35)'], [1, 'rgba(249,115,22,0)']])
    : glowSprite([[0, 'rgba(234,88,12,0.95)'], [0.3, 'rgba(249,115,22,0.6)'], [1, 'rgba(251,146,60,0)']]);
  const spawn = (e: { x: number; y: number; vy: number; life: number; age: number; s: number; amp: number; ph: number }, fresh: boolean) => {
    e.x = rand(0, w); e.y = fresh ? rand(h * 0.2, h + 40) : h + rand(5, 40);
    e.vy = rand(28, 75); e.life = rand(4, 9); e.age = fresh ? rand(0, e.life) : 0;
    e.s = rand(7, 16); e.amp = rand(8, 26); e.ph = rand(0, 6.28);
  };
  const list = Array.from({ length: count(w, h, 22000, 16, 48) }, () => {
    const e = { x: 0, y: 0, vy: 0, life: 0, age: 0, s: 0, amp: 0, ph: 0 };
    spawn(e, true);
    return e;
  });
  return {
    frame(dt, t) {
      for (const e of list) {
        e.age += dt; e.y -= e.vy * dt;
        if (e.age > e.life || e.y < -20) spawn(e, false);
        const p = e.age / e.life;
        const flicker = 0.75 + 0.25 * Math.sin(t * 9 + e.ph * 3);
        ctx.globalAlpha = Math.sin(p * Math.PI) * flicker * (dark ? 1 : 0.7);
        const sz = (dark ? e.s : e.s * 0.6) * (1 - p * 0.5);
        ctx.drawImage(sprite, e.x + Math.sin(t * 1.3 + e.ph) * e.amp - sz / 2, e.y - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
    },
  };
}

/** Which canvas an effect draws on: falling things in front of the app, the rest behind it */
export function effectLayer(effect: SceneEffect): 'front' | 'back' {
  return effect === 'snow' || effect === 'petals' ? 'front' : 'back';
}

export function createEffect(effect: SceneEffect, ctx: Ctx, w: number, h: number, dark: boolean): EffectRunner | null {
  switch (effect) {
    case 'snow': return snow(ctx, w, h, dark);
    case 'petals': return petals(ctx, w, h, dark);
    case 'stars': return stars(ctx, w, h, dark);
    case 'aurora': return dark ? stars(ctx, w, h, true, 0.35) : null;
    case 'fireflies': return fireflies(ctx, w, h, dark);
    case 'bubbles': return bubbles(ctx, w, h, dark);
    case 'embers': return embers(ctx, w, h, dark);
  }
}

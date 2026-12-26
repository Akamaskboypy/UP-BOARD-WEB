// The painted scene behind the app on scene themes (Winter, Aurora, Sakura, ...): its sky, some
// scenery, and the moving effect. It follows the theme from the <html> element (App sets
// data-theme, data-scene, data-effects and the dark / pitch classes), so it can sit outside App and
// cover every screen, the sign-in screen included.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createEffect, effectLayer } from '../sceneEffects';
import { themeOption, type SceneEffect } from '../themes';
import type { ColorTheme } from '../types';

interface HtmlState {
  scene: ColorTheme | null;
  dark: boolean;
  pitch: boolean;
  effects: boolean;
}

function readHtml(): HtmlState {
  const el = document.documentElement;
  return {
    scene: (el.dataset.scene as ColorTheme | undefined) || null,
    dark: el.classList.contains('dark'),
    pitch: el.classList.contains('pitch'),
    effects: el.dataset.effects !== 'off',
  };
}

function useHtmlState(): HtmlState {
  const [state, setState] = useState(readHtml);
  useEffect(() => {
    const obs = new MutationObserver(() => {
      const next = readHtml();
      setState((prev) =>
        prev.scene === next.scene && prev.dark === next.dark && prev.pitch === next.pitch && prev.effects === next.effects ? prev : next
      );
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-scene', 'data-effects'] });
    return () => obs.disconnect();
  }, []);
  return state;
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** One full-screen canvas running an effect at up to 40 frames a second, paused while the app is hidden */
function EffectCanvas({ effect, dark, front }: { effect: SceneEffect; dark: boolean; front: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let runner: ReturnType<typeof createEffect> = null;
    let raf = 0;
    let last = 0;
    let t = 0;
    const setup = () => {
      const w = window.innerWidth, h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      runner = createEffect(effect, ctx, w, h, dark);
    };
    const draw = (dt: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      runner?.frame(dt, t);
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 24) return; // ~40 fps is smooth for slow particles and halves the work
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      t += dt;
      draw(dt);
    };
    const start = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (reducedMotion()) draw(0); // one still frame
      else raf = requestAnimationFrame(loop);
    };
    const stop = () => cancelAnimationFrame(raf);
    const onVisibility = () => (document.hidden ? stop() : start());
    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => { setup(); if (reducedMotion()) draw(0); }, 150);
    };
    setup();
    if (!document.hidden) start();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', onResize);
    return () => {
      stop();
      window.clearTimeout(resizeTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
    };
  }, [effect, dark]);
  return (
    // In front: above the status and navigation bar strips (z-40), so snow falls across the whole
    // screen, and below dialogs (z-50)
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`fixed inset-0 w-full h-full pointer-events-none ${front ? 'z-[45]' : ''}`}
    />
  );
}

/** A row of pine trees, the same every time (seeded) */
function pines(seed: number, base: number, minH: number, maxH: number, minW: number, maxW: number): string {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let d = '';
  for (let x = -30; x < 1480; x += minW * 0.55 + rnd() * minW * 0.5) {
    const h = minH + rnd() * (maxH - minH);
    const w = minW + rnd() * (maxW - minW);
    const top = base - h;
    // two tiers: a wide lower triangle and a narrower upper one
    d += `M${(x - w / 2).toFixed(0)} ${base}L${x.toFixed(0)} ${(top + h * 0.3).toFixed(0)}L${(x + w / 2).toFixed(0)} ${base}Z`;
    d += `M${(x - w * 0.36).toFixed(0)} ${(base - h * 0.35).toFixed(0)}L${x.toFixed(0)} ${top.toFixed(0)}L${(x + w * 0.36).toFixed(0)} ${(base - h * 0.35).toFixed(0)}Z`;
  }
  return d + `M0 ${base - 2}H1440V${base + 40}H0Z`;
}

const svgBottom = 'absolute inset-x-0 bottom-0 w-full';

function Scenery({ scene }: { scene: ColorTheme }) {
  const forest = useMemo(() => (scene === 'forest' ? [pines(7, 240, 70, 140, 46, 70), pines(31, 240, 40, 95, 36, 54)] : null), [scene]);
  switch (scene) {
    case 'winter':
      return (
        <>
          <div className="scene-moon absolute top-[8%] right-[5%] w-12 h-12 rounded-full" />
          <div className="scene-sun absolute -top-[20%] -left-[10%] w-[60vw] h-[60vw] rounded-full" />
          <svg className={`${svgBottom} h-[22vh] min-h-32`} viewBox="0 0 1440 220" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 118C180 70 360 80 520 104C700 134 860 60 1040 70C1200 80 1320 110 1440 94V220H0Z" fill="var(--deco-2)" />
            <path
              d="M0 166C160 130 300 136 470 156C640 176 760 120 960 128C1140 136 1280 170 1440 150V220H0Z"
              fill="var(--deco-1)"
              stroke="var(--deco-3)"
              strokeOpacity="0.5"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </>
      );
    case 'night':
      return (
        <>
          <div className="scene-crescent absolute top-[10%] right-[14%] w-14 h-14 rounded-full" />
          <svg className={`${svgBottom} h-[24vh] min-h-32`} viewBox="0 0 1440 260" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 170L120 120L210 150L330 80L440 140L560 100L700 160L820 90L950 150L1080 70L1200 135L1320 105L1440 140V260H0Z" fill="var(--deco-2)" />
            <path d="M0 210L160 160L270 195L400 140L520 200L660 170L790 215L930 160L1060 205L1190 150L1320 200L1440 175V260H0Z" fill="var(--deco-1)" />
          </svg>
        </>
      );
    case 'forest':
      return (
        <svg className={`${svgBottom} h-[24vh] min-h-32`} viewBox="0 0 1440 260" preserveAspectRatio="none" aria-hidden="true">
          <path d={forest![0]} fill="var(--deco-2)" />
          <path d={forest![1]} fill="var(--deco-1)" transform="translate(0 20)" />
        </svg>
      );
    case 'aurora':
      return (
        <>
          <div className="scene-anim scene-aurora absolute -left-[15%] -top-[12%] w-[80vw] h-[55vh]" style={{ ['--c' as string]: 'var(--deco-1)', animationDuration: '23s' }} />
          <div className="scene-anim scene-aurora absolute left-[22%] -top-[6%] w-[70vw] h-[48vh]" style={{ ['--c' as string]: 'var(--deco-2)', animationDuration: '29s', animationDelay: '-9s' }} />
          <div className="scene-anim scene-aurora absolute -right-[18%] top-[4%] w-[65vw] h-[45vh]" style={{ ['--c' as string]: 'var(--deco-3)', animationDuration: '26s', animationDelay: '-15s' }} />
        </>
      );
    case 'ocean':
      return <div className="scene-anim scene-rays absolute -inset-x-[15%] top-0 h-[80%]" />;
    case 'sakura':
      return (
        <>
          <div className="absolute -top-[25%] -right-[15%] w-[70vw] h-[70vw] rounded-full" style={{ background: 'radial-gradient(closest-side, var(--deco-2), transparent)', opacity: 0.55 }} />
          <div className="absolute -bottom-[30%] -left-[20%] w-[70vw] h-[70vw] rounded-full" style={{ background: 'radial-gradient(closest-side, var(--deco-1), transparent)', opacity: 0.35 }} />
        </>
      );
    default:
      return null;
  }
}

export default function SceneLayer() {
  const { scene, dark, pitch, effects } = useHtmlState();
  if (!scene) return null;
  const effect = themeOption(scene).effect;
  const showEffect = effects && effect !== null;
  return (
    <>
      <div aria-hidden="true" className="scene-back fixed inset-0 -z-10 overflow-hidden pointer-events-none" style={{ background: pitch ? '#000000' : 'var(--scene-bg)' }}>
        {!pitch && <Scenery scene={scene} />}
        {showEffect && effectLayer(effect) === 'back' && <EffectCanvas effect={effect} dark={dark} front={false} />}
      </div>
      {showEffect && effectLayer(effect) === 'front' && <EffectCanvas effect={effect} dark={dark} front />}
    </>
  );
}

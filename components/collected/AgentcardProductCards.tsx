"use client";

import { Inter } from "next/font/google";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import styles from "./AgentcardProductCards.module.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--ac-body" });

/* ───────────────────────────── content ───────────────────────────── */

/** A store keycap. `tilt` and `hue` are the original's per-key values. */
export type Store = { name: string; tilt: number; hue: number; legend?: string };

/** One card in the Issuing window's list. */
export type IssuedCard = { last4: string; terms: string; status: string; quiet?: boolean; picked?: boolean };

export type ProductCopy = {
  title: string;
  /** Line breaks (`\n`) are kept. */
  line: string;
  cta: string;
  href?: string;
  /** Shows the outward arrow, as the original does on links that leave the site. */
  external?: boolean;
};

/** The 14 stores in the original's order, with its tilts (degrees) and keycap hues. */
export const AGENTCARD_STORES: Store[] = [
  { name: "Macy’s", tilt: 2, hue: 160 },
  { name: "Locale", tilt: 2.1, hue: 25 },
  { name: "Flights", tilt: 3.2, hue: 160 },
  { name: "Wayfair", tilt: -0.9, hue: 0 },
  { name: "Target", tilt: 0.4, hue: 100 },
  { name: "B&H Photo", tilt: -0.4, hue: -30 },
  { name: "Staples", tilt: 0.6, hue: 200 },
  { name: "Best Buy", tilt: -2, hue: -30 },
  { name: "Home Depot", tilt: 0.6, hue: 245 },
  { name: "Amazon", tilt: 3.5, hue: 0 },
  { name: "Kohl’s", tilt: 2.4, hue: 100 },
  { name: "Walmart", tilt: 2.3, hue: 200 },
  { name: "Lowe’s", tilt: -3.7, hue: 25 },
  { name: "DoorDash", tilt: 2.7, hue: 245 },
];

const COMMERCE: ProductCopy = {
  title: "opencommerce",
  line: "One buy tool for your agent to search, buy and track orders across millions of online stores.",
  cta: "Get started",
  href: "#",
  external: true,
};

const ISSUING: ProductCopy & { file: string; brand: string; cards: IssuedCard[] } = {
  title: "Issuing",
  line: "Create one-time and multi-use cards\nfor your agent.",
  cta: "Explore Issuing",
  href: "#",
  file: "issuing.product",
  brand: "Card",
  cards: [
    { last4: "4832", terms: "Single-use · $25.00", status: "Closed · used", quiet: true },
    { last4: "7719", terms: "Multi-use · $20.00 a month", status: "Active", picked: true },
    { last4: "2051", terms: "Single-use · $12.40", status: "Active" },
  ],
};

/* ───────────────────────────── sound ─────────────────────────────── */
// Both sounds are synthesized, as on the original: a pitched "thock" when a key goes down,
// and a short filtered tick when any control in the cards is pressed and released.

let audio: AudioContext | null = null;
let tickNoise: AudioBuffer | null = null;

function wakeAudio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    audio ??= new AudioContext();
  } catch {
    return null;
  }
  if (audio.state === "suspended") audio.resume().catch(() => {});
  return audio;
}

function thock() {
  const ac = wakeAudio();
  if (!ac) return;
  try {
    const t = ac.currentTime;
    // The body: a sine falling from 190Hz to 70Hz, gone in 90ms.
    const tone = ac.createOscillator();
    tone.type = "sine";
    tone.frequency.setValueAtTime(190, t);
    tone.frequency.exponentialRampToValueAtTime(70, t + 0.07);
    const body = ac.createGain();
    body.gain.setValueAtTime(0.16, t);
    body.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    tone.connect(body).connect(ac.destination);
    tone.start(t);
    tone.stop(t + 0.1);
    // The click: 900 samples of fading noise under a 2.4kHz low-pass.
    const noise = ac.createBuffer(1, 900, ac.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = ac.createBufferSource();
    source.buffer = noise;
    const lowpass = ac.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 2400;
    const level = ac.createGain();
    level.gain.value = 0.05;
    source.connect(lowpass).connect(level).connect(ac.destination);
    source.start(t);
  } catch {
    /* audio is decoration */
  }
}

type Tick = readonly [delay: number, gain: number];
const PRESS: Tick[] = [[0, 0.35]];
const RELEASE: Tick[] = [[0, 0.18]];
const TAP: Tick[] = [[0, 0.35], [0.045, 0.18]];

function tick(steps: Tick[]) {
  const ac = audio;
  if (!ac) return;
  const play = () => {
    try {
      if (!tickNoise || tickNoise.sampleRate !== ac.sampleRate) {
        // 12ms of noise with a steep (fourth-power) fade.
        const length = Math.floor(0.012 * ac.sampleRate);
        tickNoise = ac.createBuffer(1, length, ac.sampleRate);
        const data = tickNoise.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 4;
      }
      const t = ac.currentTime;
      for (const [delay, gain] of steps) {
        const source = ac.createBufferSource();
        source.buffer = tickNoise;
        const band = ac.createBiquadFilter();
        band.type = "bandpass";
        band.frequency.value = 3200;
        band.Q.value = 1.2;
        const level = ac.createGain();
        level.gain.value = gain;
        source.connect(band).connect(level).connect(ac.destination);
        source.start(t + delay);
      }
    } catch {
      /* audio is decoration */
    }
  };
  if (ac.state === "running") play();
  else ac.resume().then(play, () => {});
}

/* ───────────────────────────── tile field ────────────────────────── */
// The stage behind each card: rows of 10×4px tiles every 6px, so the 2px gaps read as
// scanlines. Two octaves of value noise drift through the brightness and the colour of
// each tile. A square reveal opens from the centre the first time the stage is half in
// view, and on Issuing the pointer leaves a fading trail with a ring that spreads from it.

const TILE_W = 10;
const TILE_H = 4;
const ROW_H = 6;
const UNIT = 16; // noise and pointer distances are measured in 16px units

// The colour loop, as the original renders it. It names #00f in three-digit hex and
// reads colours as six-digit hex, so those stops become a dark green with no blue
// channel. That is where the field's greens come from; null keeps the missing channel.
type Stop = readonly [number, number, number | null];
const GREEN: Stop = [0, 15, null];
const NEON_DEEP: Stop = [31, 107, 255];
const NEON: Stop = [77, 184, 255];
const STOPS: Stop[] = [GREEN, GREEN, GREEN, NEON_DEEP, NEON, NEON_DEEP, GREEN, GREEN];
const SKY = [204, 219, 255] as const;
const BACK = "#000200";

function buildPalette(): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(512 * 3);
  for (let i = 0; i < 512; i++) {
    const pos = (i / 512) * STOPS.length;
    const k = Math.floor(pos);
    const t = smooth(pos - k);
    const a = STOPS[k % STOPS.length];
    const b = STOPS[(k + 1) % STOPS.length];
    for (let c = 0; c < 3; c++) {
      const from = a[c];
      const to = b[c];
      lut[i * 3 + c] = from === null || to === null ? 0 : Math.sqrt(from * from * (1 - t) + to * to * t);
    }
  }
  return lut;
}

function smooth(t: number) {
  return t * t * (3 - 2 * t);
}

function smoothClamp(t: number) {
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
}

function lattice(x: number, y: number, z: number) {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number, z: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const u = smooth(x - xi);
  const v = smooth(y - yi);
  const w = smooth(z - zi);
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const a = mix(lattice(xi, yi, zi), lattice(xi + 1, yi, zi), u);
  const b = mix(lattice(xi, yi + 1, zi), lattice(xi + 1, yi + 1, zi), u);
  const c = mix(lattice(xi, yi, zi + 1), lattice(xi + 1, yi, zi + 1), u);
  const d = mix(lattice(xi, yi + 1, zi + 1), lattice(xi + 1, yi + 1, zi + 1), u);
  return mix(mix(a, b, v), mix(c, d, v), w);
}

function field(x: number, y: number, z: number) {
  return 0.62 * valueNoise(x, y, z) + 0.38 * valueNoise(2.17 * x + 11.3, 2.17 * y + 7.9, 2.17 * z + 3.1);
}

const hex2 = (n: number) => (n | 0).toString(16).padStart(2, "0");

type Splat = { x: number; y: number; t: number; r: number; a: number };
type Trace = { x: number; y: number; t: number };

function TileField({ seed, pointer }: { seed: number; pointer: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const stage = canvas.parentElement?.parentElement ?? canvas;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lut = buildPalette();
    const colours = new Map<number, string>();

    let cols = 0;
    let rows = 0;
    let offsetX = 0;
    let offsetY = 0;
    let clock = 0; // seconds the field has run
    let intro = 0; // seconds since the reveal began
    let drift = 37 * seed; // noise time; each seed starts somewhere else
    let opened = still; // reveal finished
    let opening = still; // reveal started
    let onScreen = false;
    let frame = 0;
    let last = 0;
    let pressed = false;
    let lastCell = -1;
    const splats: Splat[] = [];
    const trail: Trace[] = [];

    const draw = (dt: number) => {
      clock += dt;
      if (opening) intro += dt;
      drift += dt;
      for (let i = splats.length - 1; i >= 0; i--) {
        splats[i].t += dt;
        if (splats[i].t > 1.5) splats.splice(i, 1);
      }
      while (trail.length && clock - trail[0].t > 0.52) trail.shift();

      const reveal = opened ? 1 : smoothClamp(intro / 1.3);
      const cx = (TILE_W * cols) / UNIT / 2;
      const cy = (ROW_H * rows) / UNIT / 2;
      const reach = Math.max(cx, cy) + 4;

      ctx.fillStyle = BACK;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (let row = 0; row < rows; row++) {
        const top = offsetY + ROW_H * row;
        const uy = ((row + 0.5) * ROW_H) / UNIT;
        for (let col = 0; col < cols; col++) {
          const ux = ((col + 0.5) * TILE_W) / UNIT;
          let light = field(0.1 * ux + 0.06 * drift, 0.1 * uy + 0.025 * drift, 0.09 * drift + 47.1 + seed);
          light = (light - 0.02) / 0.98;
          light = light < 0 ? 0 : Math.pow(light, 0.95);
          light = 0.6 + 0.4 * (light > 1 ? 1 : light);
          let hue = field(0.05 * ux + 0.04 * drift, 0.05 * uy + 0.018 * drift, 0.05 * drift + 3.1 * seed) + 0.012 * drift;

          if (trail.length) {
            let glow = 0;
            for (const point of trail) {
              const age = clock - point.t - 0.07;
              if (age < 0) continue;
              const life = 1 - age / 0.45;
              if (life <= 0) continue;
              const fade = life * life;
              const dx = ux - point.x;
              const dy = uy - point.y;
              const d2 = dx * dx + dy * dy;
              const spread = 0.42 + 2.1 * age;
              glow += 0.22 * fade * Math.exp(-d2 / (spread * spread * 0.28));
              const ring = Math.sqrt(d2) - 6.5 * age;
              glow += 0.28 * fade * Math.exp(-(ring * ring) / 0.7);
            }
            if (glow > 0.004) {
              light += glow;
              hue += 0.09 * glow;
            }
          }
          for (const splat of splats) {
            const dx = ux - splat.x;
            const dy = uy - splat.y;
            if (dx > 8 || dx < -8 || dy > 8 || dy < -8) continue;
            const k = Math.exp(-(dx * dx + dy * dy) / splat.r) * Math.exp(-splat.t / 0.55) * splat.a;
            light += k;
            hue += 0.1 * k;
          }
          if (reveal < 1) {
            const edge = Math.max(Math.abs(ux - cx), Math.abs(uy - cy)) - reveal * reach;
            light = light * smoothClamp(-edge / 2.3) + 0.5 * Math.exp(-(edge * edge) / 3);
            if (light < 0.02) continue;
          }
          if (light > 1) light = 1;
          hue -= Math.floor(hue);

          const hueIndex = (512 * hue) | 0;
          const level = (63 * light) | 0;
          const key = (hueIndex << 6) | level;
          let colour = colours.get(key);
          if (!colour) {
            const e = (level + 0.5) / 64;
            const s = 0.75 * smoothClamp((e - 0.78) / 0.22);
            const o = hueIndex * 3;
            colour = `#${hex2(lut[o] * e * (1 - s) + SKY[0] * s)}${hex2(lut[o + 1] * e * (1 - s) + SKY[1] * s)}${hex2(lut[o + 2] * e * (1 - s) + SKY[2] * s)}`;
            colours.set(key, colour);
          }
          ctx.fillStyle = colour;
          ctx.fillRect(offsetX + TILE_W * col, top, TILE_W, TILE_H);
        }
      }
      if (reveal >= 1) opened = true;
    };

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      draw(dt);
      frame = requestAnimationFrame(loop);
    };

    const mark = (event: PointerEvent, big: boolean, force: boolean) => {
      if (still) return;
      const box = canvas.getBoundingClientRect();
      const x = (event.clientX - box.left) / UNIT;
      const y = (event.clientY - box.top) / UNIT;
      const prev = trail[trail.length - 1];
      if (force || !prev || Math.hypot(x - prev.x, y - prev.y) >= 0.62 || clock - prev.t >= 0.035) {
        trail.push({ x, y, t: clock });
        if (trail.length > 28) trail.shift();
      }
      const cell = ((2 * x) | 0) + ((2 * y) | 0) * 4096;
      if (cell !== lastCell || force) {
        lastCell = cell;
        splats.push({ x, y, t: 0, r: big ? 12 : 6.5, a: big ? 0.85 : 0.38 });
        if (splats.length > 60) splats.shift();
      }
    };
    const onMove = (event: PointerEvent) => mark(event, pressed, false);
    const onDown = (event: PointerEvent) => {
      pressed = true;
      mark(event, true, true);
    };
    const onUp = () => {
      pressed = false;
    };
    if (pointer) {
      stage.addEventListener("pointermove", onMove, { passive: true });
      stage.addEventListener("pointerdown", onDown, { passive: true });
      window.addEventListener("pointerup", onUp, { passive: true });
    }

    const resize = new ResizeObserver(() => {
      const { width, height } = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(width / TILE_W);
      rows = Math.ceil(height / ROW_H) + 1;
      offsetX = Math.round((width - TILE_W * cols) / 2);
      offsetY = Math.round((height - ROW_H * rows + 2) / 2);
      if (!onScreen || still) draw(0);
    });
    resize.observe(canvas);

    const visible = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      cancelAnimationFrame(frame);
      if (onScreen && !still) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      }
    });
    visible.observe(canvas);

    const half = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        opening = true;
        half.disconnect();
      },
      { threshold: 0.5 },
    );
    half.observe(canvas);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      visible.disconnect();
      half.disconnect();
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  }, [seed, pointer]);

  return (
    <div className={styles.field} aria-hidden="true">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
}

/* ───────────────────────────── keycaps ───────────────────────────── */

type Hold = { slot: HTMLLIElement; x: number; y: number; moved: boolean; at: number };

function Stickerline({ stores, clicks, sound }: { stores: Store[]; clicks: number; sound: boolean }) {
  const bandRef = useRef<HTMLUListElement>(null);
  const holds = useRef(new Map<number, Hold>());
  const timers = useRef(new Map<HTMLLIElement, number>());
  const keyAt = useRef(0);
  const plusId = useRef(0);
  const [count, setCount] = useState(clicks);
  const [pluses, setPluses] = useState<number[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((id) => window.clearTimeout(id));
      pending.clear();
    };
  }, []);

  const slotOf = (target: EventTarget | null) => {
    const slot = (target as Element | null)?.closest?.("li") as HTMLLIElement | null;
    return slot && slot.parentElement === bandRef.current ? slot : null;
  };

  const press = (slot: HTMLLIElement) => {
    window.clearTimeout(timers.current.get(slot));
    timers.current.delete(slot);
    slot.dataset.pressed = "true";
  };

  // A key stays down for at least 120ms, so a quick tap still shows.
  const release = (slot: HTMLLIElement, at: number) => {
    const wait = 120 - (performance.now() - at);
    if (wait <= 0) {
      delete slot.dataset.pressed;
      return;
    }
    timers.current.set(
      slot,
      window.setTimeout(() => {
        timers.current.delete(slot);
        delete slot.dataset.pressed;
      }, wait),
    );
  };

  const hit = () => {
    if (sound) thock();
    setCount((n) => n + 1);
    const id = ++plusId.current;
    setPluses((list) => [...list.slice(-5), id]);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLUListElement>) => {
    if (event.button !== 0) return;
    const slot = slotOf(event.target);
    if (!slot) return;
    event.preventDefault();
    holds.current.set(event.pointerId, { slot, x: event.clientX, y: event.clientY, moved: false, at: performance.now() });
    slot.setPointerCapture(event.pointerId);
    press(slot);
    hit();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLUListElement>) => {
    const hold = holds.current.get(event.pointerId);
    if (!hold) return;
    const dx = event.clientX - hold.x;
    const dy = event.clientY - hold.y;
    if (!hold.moved) {
      if (Math.hypot(dx, dy) < 5) return;
      hold.moved = true;
      delete hold.slot.dataset.pressed;
      hold.slot.dataset.held = "true";
    }
    hold.slot.style.translate = `${dx}px ${dy}px`;
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLUListElement>) => {
    const hold = holds.current.get(event.pointerId);
    if (!hold) return;
    holds.current.delete(event.pointerId);
    if (!hold.moved) {
      release(hold.slot, hold.at);
      return;
    }
    // A dropped key springs home and stays above the others.
    delete hold.slot.dataset.held;
    hold.slot.style.translate = "0 0";
    hold.slot.style.zIndex = String(Date.now() % 1e5);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLUListElement>) => {
    if (event.key !== " " && event.key !== "Enter") return;
    const slot = slotOf(event.target);
    if (!slot || event.repeat) return;
    event.preventDefault();
    keyAt.current = performance.now();
    press(slot);
    hit();
  };

  const onKeyUp = (event: ReactKeyboardEvent<HTMLUListElement>) => {
    if (event.key !== " " && event.key !== "Enter") return;
    const slot = slotOf(event.target);
    if (slot) release(slot, keyAt.current);
  };

  return (
    <div className={styles.stickerline}>
      <div className={styles.hint}>
        <span className={styles.hintLabel} aria-hidden="true">
          click here
        </span>
        <svg className={styles.hintArrow} viewBox="0 0 92 60" aria-hidden="true">
          <path d="M3 7c14-5 33-5 41 6 7 10-2 20-10 15-9-5-1-17 12-14 13 3 25 17 34 38M70.5 46 80 52l2-11" />
        </svg>
        <p className={styles.count}>
          <span className={styles.countNum}>
            <strong key={count}>{count.toLocaleString("en-US")}</strong>
            {pluses.map((id) => (
              <span
                key={id}
                className={styles.plus}
                aria-hidden="true"
                onAnimationEnd={() => setPluses((list) => list.filter((n) => n !== id))}
              >
                +1
              </span>
            ))}
          </span>{" "}
          clicks made
        </p>
      </div>
      <ul
        ref={bandRef}
        className={styles.band}
        aria-label="Stores opencommerce buys from"
        data-keycaps=""
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
      >
        {stores.map((store) => (
          <li
            key={store.name}
            className={styles.slot}
            style={{ "--tilt": `${store.tilt}deg`, "--cap-hue": `${store.hue}deg` } as CSSProperties}
          >
            <button type="button" className={styles.keycap} aria-label={store.name}>
              <span className={styles.shell} aria-hidden="true" />
              <span className={styles.legend} aria-hidden="true">
                {store.legend ?? store.name.charAt(0)}
              </span>
            </button>
            <span className={styles.capName} aria-hidden="true">
              {store.name}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ───────────────────────────── issuing window ────────────────────── */

function IssuingWindow({ file, brand, cards }: { file: string; brand: string; cards: IssuedCard[] }) {
  return (
    <div className={styles.window} data-window="">
      <div className={styles.windowbar} aria-hidden="true">
        <span>↳</span>
        <span>{file}</span>
        <span className={styles.winmark}>
          [
          <svg viewBox="0 0 8 8">
            <path d="M4 1v6M1.4 2.5l5.2 3M1.4 5.5l5.2-3" />
          </svg>
          ]
        </span>
      </div>
      <div className={styles.sheet} aria-hidden="true">
        <div className={styles.list}>
          <div className={styles.listhead}>
            <span>Cards</span>
            <span>list_cards</span>
          </div>
          {cards.map((card, i) => (
            <div
              key={card.last4}
              className={`${styles.row} ${card.picked ? styles.picked : ""}`}
              style={{ "--i": i + 1 } as CSSProperties}
            >
              <span>
                <span className={styles.chip}>
                  <b>{brand}</b> ···· {card.last4}
                </span>
                <small>{card.terms}</small>
              </span>
              <em className={`${styles.tag} ${card.quiet ? styles.quiet : ""}`}>{card.status}</em>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────── cards ─────────────────────────────── */

function Copy({ copy }: { copy: ProductCopy }) {
  const leaves = copy.href?.startsWith("http");
  return (
    <div className={styles.copy}>
      <h3 className={styles.title}>{copy.title}</h3>
      <p className={styles.line}>
        {copy.line.split("\n").map((part, i) => (
          <span key={i}>
            {i > 0 && <br />}
            {part}
          </span>
        ))}
      </p>
      <a className={styles.button} href={copy.href ?? "#"} {...(leaves ? { target: "_blank", rel: "noreferrer" } : {})}>
        {copy.cta}
        {copy.external && (
          <svg className={styles.out} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 16 16 8M10 8h6v6" />
          </svg>
        )}
      </a>
    </div>
  );
}

export type AgentcardProductCardsProps = {
  theme?: "light" | "dark";
  /** The counter's starting value. The original shows a live total shared by every visitor. */
  clicks?: number;
  /** Plays the keycap thock and the press and release ticks. */
  sound?: boolean;
  stores?: Store[];
  commerce?: ProductCopy;
  issuing?: ProductCopy & { file?: string; brand?: string; cards?: IssuedCard[] };
};

export default function AgentcardProductCards({
  theme = "light",
  clicks = 47,
  sound = true,
  stores = AGENTCARD_STORES,
  commerce = COMMERCE,
  issuing = ISSUING,
}: AgentcardProductCardsProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  // The press and release ticks for every control in the cards.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !sound) return;
    const kinds = new Map<number, boolean>();
    const control = (target: EventTarget | null) =>
      (target as Element | null)?.closest?.('a[href], button, [role="button"]') ?? null;
    const down = (event: PointerEvent) => {
      wakeAudio();
      if (event.button !== 0 || !control(event.target)) return;
      const touch = event.pointerType !== "mouse";
      kinds.set(event.pointerId, touch);
      if (!touch) tick(PRESS);
    };
    const up = (event: PointerEvent) => {
      const touch = kinds.get(event.pointerId);
      if (touch === undefined) return;
      kinds.delete(event.pointerId);
      tick(touch ? TAP : RELEASE);
    };
    const cancel = (event: PointerEvent) => kinds.delete(event.pointerId);
    const click = (event: MouseEvent) => {
      if (event.detail === 0 && control(event.target)) tick(TAP);
    };
    const key = () => wakeAudio();
    root.addEventListener("pointerdown", down);
    root.addEventListener("pointerup", up);
    root.addEventListener("pointercancel", cancel);
    root.addEventListener("click", click);
    root.addEventListener("keydown", key);
    return () => {
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("pointerup", up);
      root.removeEventListener("pointercancel", cancel);
      root.removeEventListener("click", click);
      root.removeEventListener("keydown", key);
    };
  }, [sound]);

  return (
    <div ref={rootRef} className={`${styles.root} ${inter.variable}`} data-theme={theme} data-collected="agentcard-product-cards">
      <ul className={styles.grid}>
        <li className={`${styles.card} ${styles.commerce}`} data-card="commerce">
          <div className={styles.stage} data-stage="">
            <TileField seed={1} pointer={false} />
            <Stickerline stores={stores} clicks={clicks} sound={sound} />
          </div>
          <Copy copy={commerce} />
        </li>
        <li className={`${styles.card} ${styles.issuing}`} data-card="issuing">
          <div className={styles.stage} data-stage="">
            <TileField seed={2} pointer />
            <IssuingWindow
              file={issuing.file ?? ISSUING.file}
              brand={issuing.brand ?? ISSUING.brand}
              cards={issuing.cards ?? ISSUING.cards}
            />
          </div>
          <Copy copy={issuing} />
        </li>
      </ul>
    </div>
  );
}

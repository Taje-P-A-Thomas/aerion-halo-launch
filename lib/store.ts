// A tiny mutable store shared by the scroll timeline (DOM) and the 3D scene.
// Mutating plain objects avoids React re-renders on every scroll frame.

export type RingMode = "pulse" | "aurora" | "calm";

export type SceneTarget = {
  x: number; // horizontal position of the speaker
  y: number; // vertical position of the speaker
  scale: number;
  rotX: number;
  explode: number; // 0 closed, 1 fully opened
  spin: number; // extra turn added on top of idle rotation
};

export const finishes = [
  { id: "graphite", name: "Graphite", fabric: "#2a2c31", accent: "#8b5cf6", price: 349 },
  { id: "sand", name: "Sand", fabric: "#cdbfa8", accent: "#f59e0b", price: 349 },
  { id: "coral", name: "Coral", fabric: "#d86a5c", accent: "#fb7185", price: 369 },
  { id: "ocean", name: "Ocean", fabric: "#1f4d63", accent: "#22d3ee", price: 369 },
] as const;

export type FinishId = (typeof finishes)[number]["id"];

// A still picture of the speaker in each finish, used where the browser can't
// draw 3D, before the 3D scene is ready, and as the swatch in the reservation.
export const stillFor = (id: string) => (id === "graphite" ? "/halo-still.webp" : `/halo-still-${id}.webp`);

export const store = {
  target: { x: 0, y: 0, scale: 1, rotX: 0.12, explode: 0, spin: 0 } as SceneTarget,
  finish: "graphite" as FinishId,
  ringMode: "pulse" as RingMode,
  pointer: { x: 0, y: 0 },
  scrollVelocity: 0,
  drag: 0, // extra turn from dragging the speaker
  audioLevel: 0, // 0..1 loudness of the demo beat, when it plays
  audioOn: false,
  sceneReady: false,
  isMobile: false,
  reducedMotion: false,
};

type Listener = () => void;
const listeners = new Set<Listener>();

export function setFinish(id: FinishId) {
  store.finish = id;
  listeners.forEach((l) => l());
}

export function setRingMode(mode: RingMode) {
  store.ringMode = mode;
  listeners.forEach((l) => l());
}

export function subscribe(l: Listener) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

// Arrow keys step through finishes like a radio group: +1, -1, or 0 for any other key.
export function arrowStep(key: string) {
  if (key === "ArrowRight" || key === "ArrowDown") return 1;
  if (key === "ArrowLeft" || key === "ArrowUp") return -1;
  return 0;
}

// The finish `step` places after `current`, wrapping round at either end.
export function stepFinish(current: string, step: number) {
  const i = finishes.findIndex((f) => f.id === current);
  return finishes[(i + step + finishes.length) % finishes.length];
}

export function getFinish() {
  return finishes.find((f) => f.id === store.finish) ?? finishes[0];
}

"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useState, type ReactNode } from "react";
import { finishes, stillFor, store } from "@/lib/store";
import { useFinish } from "./FinishPicker";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

// Some browsers can't draw 3D (graphics acceleration off, an old GPU, some
// in-app and cloud browsers). Those get a still picture of the speaker
// instead of a crashed page.
function canUseWebGL() {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return false;
    (gl as WebGLRenderingContext).getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

class SceneBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function SceneLoader() {
  const [mode, setMode] = useState<"checking" | "poster" | "3d" | "still">("poster");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Show the still speaker first so the page is usable at once, then build
    // the 3D scene as soon as the visitor moves, scrolls, taps or types
    // (or after a few seconds if they don't), so it never delays the first view.
    // Browsers that can't draw 3D keep the still picture.

    const events = ["pointermove", "pointerdown", "touchstart", "wheel", "scroll", "keydown"];
    let done = false;
    const start = () => {
      if (done) return;
      done = true;
      events.forEach((e) => window.removeEventListener(e, start));
      setMode(canUseWebGL() ? "3d" : "still");
    };
    events.forEach((e) => window.addEventListener(e, start, { passive: true, once: true }));
    const t = window.setTimeout(start, 8000);
    return () => {
      window.clearTimeout(t);
      events.forEach((e) => window.removeEventListener(e, start));
    };
  }, []);

  useEffect(() => {
    if (store.sceneReady) setReady(true);
    const on = () => setTimeout(() => setReady(true), 150);
    window.addEventListener("aerion-scene-ready", on);
    return () => window.removeEventListener("aerion-scene-ready", on);
  }, []);

  const finish = useFinish();
  const still = mode === "still";
  const showPicture = still || ((mode === "poster" || mode === "3d") && !ready);
  useEffect(() => {
    document.documentElement.classList.toggle("no-webgl", still);
  }, [still]);
  return (
    <div className="pointer-events-none fixed inset-0 z-0">
      {/* A glowing placeholder orb holds the space while the 3D scene loads. */}
      <div
        aria-hidden
        className={`absolute left-1/2 top-[30%] h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-700 md:left-[75%] md:top-1/2 md:h-80 md:w-80 ${mode === "checking" ? "opacity-100" : "opacity-0"}`}
      >
        <div className="orb-poster h-full w-full rounded-full" />
      </div>
      {mode !== "checking" &&
        // Only the default finish loads up front; the others load once picked.
        finishes
          .filter((f) => f.id === "graphite" || f.id === finish)
          .map((f) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={f.id}
              src={stillFor(f.id)}
              alt=""
              aria-hidden
              width={600}
              height={620}
              fetchPriority={f.id === "graphite" ? "high" : "auto"}
              decoding="async"
              className={`halo-still transition-opacity duration-700 ${showPicture && f.id === finish ? "" : "!opacity-0"} absolute left-1/2 top-[30%] w-64 -translate-x-1/2 -translate-y-1/2 opacity-60 md:left-[76%] md:top-1/2 md:w-[26rem] md:opacity-100`}
            />
          ))}
      {mode === "3d" && (
        <div className={`h-full w-full transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`}>
          <SceneBoundary onFail={() => setMode("still")}>
            <Scene />
          </SceneBoundary>
        </div>
      )}
    </div>
  );
}

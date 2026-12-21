"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useState, type ReactNode } from "react";
import { store } from "@/lib/store";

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
  const [mode, setMode] = useState<"checking" | "3d" | "still">("checking");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setMode(canUseWebGL() ? "3d" : "still");
    if (store.sceneReady) setReady(true);
    const on = () => setTimeout(() => setReady(true), 150);
    window.addEventListener("aerion-scene-ready", on);
    return () => window.removeEventListener("aerion-scene-ready", on);
  }, []);

  const still = mode === "still";
  useEffect(() => {
    document.documentElement.classList.toggle("no-webgl", still);
  }, [still]);
  return (
    <div className="pointer-events-none fixed inset-0 z-0">
      {/* A glowing placeholder orb holds the space while the 3D scene loads. */}
      <div
        aria-hidden
        className={`absolute left-1/2 top-[30%] h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-700 md:left-[75%] md:top-1/2 md:h-80 md:w-80 ${ready || still ? "opacity-0" : "opacity-100"}`}
      >
        <div className="orb-poster h-full w-full rounded-full" />
      </div>
      {still && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/halo-still.webp"
          alt=""
          aria-hidden
          className="halo-still absolute left-1/2 top-[30%] w-64 -translate-x-1/2 -translate-y-1/2 opacity-60 md:left-[76%] md:top-1/2 md:w-[26rem] md:opacity-100"
        />
      )}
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

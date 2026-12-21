"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { store } from "@/lib/store";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

export default function SceneLoader() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (store.sceneReady) setReady(true);
    const on = () => setTimeout(() => setReady(true), 150);
    window.addEventListener("aerion-scene-ready", on);
    return () => window.removeEventListener("aerion-scene-ready", on);
  }, []);
  return (
    <div className="pointer-events-none fixed inset-0 z-0">
      {/* A glowing placeholder orb holds the space while the 3D scene loads. */}
      <div
        aria-hidden
        className={`absolute left-1/2 top-[30%] h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-700 md:left-[75%] md:top-1/2 md:h-80 md:w-80 ${ready ? "opacity-0" : "opacity-100"}`}
      >
        <div className="orb-poster h-full w-full rounded-full" />
      </div>
      <div className={`h-full w-full transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`}>
        <Scene />
      </div>
    </div>
  );
}

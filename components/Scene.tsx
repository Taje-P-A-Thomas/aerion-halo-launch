"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, Sparkles } from "@react-three/drei";
import { Suspense, useEffect } from "react";
import Halo from "./Halo";
import { store } from "@/lib/store";

export default function Scene() {
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      store.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      store.pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  return (
    <Canvas
      className="!fixed inset-0 !h-[100svh] !w-full"
      dpr={[1, 1.75]}
      camera={{ position: [0, 0.3, 5.2], fov: 35 }}
      gl={{ antialias: true, powerPreference: "high-performance", alpha: true }}
      aria-hidden
    >
      <Suspense fallback={null}>
        <ambientLight intensity={0.25} />
        <directionalLight position={[3, 5, 4]} intensity={1.1} />
        <directionalLight position={[-4, 2, -3]} intensity={0.6} color="#a5b4fc" />
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={1.6} position={[0, 4, 2]} scale={[6, 2, 1]} />
          <Lightformer form="rect" intensity={1.2} color="#c4b5fd" position={[-4, 1, 1]} rotation-y={Math.PI / 2} scale={[4, 2, 1]} />
          <Lightformer form="ring" intensity={1.5} color="#67e8f9" position={[4, 0, 2]} scale={2} />
        </Environment>
        <Halo />
        <ContactShadows position={[0, -1.45, 0]} opacity={0.45} scale={8} blur={2.6} far={3} />
        <Sparkles count={60} scale={[8, 5, 4]} size={1.6} speed={0.25} opacity={0.35} color="#c4b5fd" />
      </Suspense>
    </Canvas>
  );
}

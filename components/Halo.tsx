"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { getFinish, store } from "@/lib/store";

// Procedural fabric texture: a woven pattern drawn on a canvas, so the model
// needs no downloaded assets.
function useFabricTextures() {
  return useMemo(() => {
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 4) {
      for (let x = 0; x < size; x += 4) {
        const over = ((x >> 2) + (y >> 2)) % 2 === 0;
        const v = over ? 150 + Math.random() * 30 : 95 + Math.random() * 25;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, over ? 4 : 3, over ? 3 : 4);
      }
    }
    const bump = new THREE.CanvasTexture(canvas);
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.set(10, 6);
    bump.anisotropy = 4;
    // Soft radial glow used under the light ring.
    const g = document.createElement("canvas");
    g.width = g.height = 128;
    const gc = g.getContext("2d")!;
    const grad = gc.createRadialGradient(64, 64, 18, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.32, "rgba(255,255,255,0.9)");
    grad.addColorStop(0.45, "rgba(255,255,255,0.35)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    gc.fillStyle = grad;
    gc.fillRect(0, 0, 128, 128);
    const glowTex = new THREE.CanvasTexture(g);
    return { bump, glowTex };
  }, []);
}

const tmpColor = new THREE.Color();
const tmpColor2 = new THREE.Color();
const tmpSheen = new THREE.Color();
const white = new THREE.Color("#ffffff");

function damp(current: number, target: number, lambda: number, dt: number) {
  return THREE.MathUtils.damp(current, target, lambda, dt);
}

export default function Halo() {
  const root = useRef<THREE.Group>(null!);
  const spinner = useRef<THREE.Group>(null!);
  const top = useRef<THREE.Group>(null!);
  const bottom = useRef<THREE.Group>(null!);
  const crown = useRef<THREE.Group>(null!);
  const ring = useRef<THREE.Mesh>(null!);
  const woofer = useRef<THREE.Group>(null!);
  const chip = useRef<THREE.Group>(null!);
  const battery = useRef<THREE.Group>(null!);
  const base = useRef<THREE.Group>(null!);
  const glow = useRef<THREE.Mesh>(null!);
  const ringMat = useRef<THREE.MeshStandardMaterial>(null!);
  const glowMat = useRef<THREE.MeshBasicMaterial>(null!);
  const ledMats = useRef<THREE.MeshStandardMaterial[]>([]);

  const { bump, glowTex } = useFabricTextures();
  const fabric = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#2a2c31",
        roughness: 0.92,
        sheen: 0.6,
        sheenRoughness: 0.75,
        sheenColor: new THREE.Color("#8a90a6"),
        bumpMap: bump,
        bumpScale: 0.6,
        side: THREE.DoubleSide,
      }),
    [bump],
  );
  const state = useRef({ x: 0, y: 0, scale: 1, rotX: 0.12, explode: 0, spin: 0, idle: 0 });

  // Woofer cone profile for a LatheGeometry.
  const coneGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      pts.push(new THREE.Vector2(0.08 + t * 0.62, -0.22 + Math.pow(t, 1.6) * 0.32));
    }
    return new THREE.LatheGeometry(pts, 64);
  }, []);

  const ledPositions = useMemo(() => {
    const arr: [number, number, number][] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      arr.push([Math.cos(a) * 0.45, 0.03, Math.sin(a) * 0.45]);
    }
    return arr;
  }, []);

  useFrame((frame, dt) => {
    const s = state.current;
    const t = store.target;
    const k = store.reducedMotion ? 20 : 3.2;
    s.x = damp(s.x, t.x, k, dt);
    s.y = damp(s.y, t.y, k, dt);
    s.scale = damp(s.scale, t.scale, k, dt);
    s.rotX = damp(s.rotX, t.rotX, k, dt);
    s.explode = damp(s.explode, t.explode, 4, dt);
    s.spin = damp(s.spin, t.spin, 2.4, dt);
    if (!store.reducedMotion) s.idle += dt * (0.18 + Math.min(Math.abs(store.scrollVelocity) * 0.002, 0.8));

    root.current.position.set(s.x, s.y, 0);
    root.current.scale.setScalar(s.scale);
    root.current.rotation.x = s.rotX + store.pointer.y * 0.08;
    spinner.current.rotation.y = s.idle + s.spin + store.drag + store.pointer.x * 0.25;

    // Exploded view: the shell halves part and internal parts fan out.
    const e = s.explode;
    const ease = e * e * (3 - 2 * e);
    top.current.position.y = ease * 1.0;
    bottom.current.position.y = -ease * 0.95;
    crown.current.position.y = 0.92 + ease * 1.55;
    ring.current.position.y = 0.84 + ease * 1.2;
    woofer.current.position.y = 0.05 + ease * 0.45;
    chip.current.position.y = -0.18 - ease * 0.05;
    battery.current.position.y = -0.42 - ease * 0.4;
    base.current.position.y = -0.98 - ease * 1.1;
    woofer.current.visible = chip.current.visible = battery.current.visible = e > 0.02;

    // Finish colour: the fabric and its sheen both take the chosen dye, so a
    // light finish like Coral or Sand reads clearly instead of washing out grey.
    const fin = getFinish();
    tmpColor.set(fin.fabric);
    const blend = Math.min(1, dt * 6);
    fabric.color.lerp(tmpColor, blend);
    tmpSheen.copy(tmpColor).lerp(white, 0.35);
    fabric.sheenColor.lerp(tmpSheen, blend);

    // Light ring animation by mode.
    const time = frame.clock.elapsedTime;
    let intensity = 2.2;
    tmpColor2.set(fin.accent);
    if (store.audioOn) {
      // Real audio: the ring follows the loudness of the demo beat.
      intensity = 1 + store.audioLevel * 6;
      if (store.ringMode === "aurora") {
        const hsl = { h: 0, s: 0, l: 0 };
        tmpColor2.getHSL(hsl);
        tmpColor2.setHSL((hsl.h + time * 0.06) % 1, 0.85, 0.6);
      }
    } else if (store.ringMode === "pulse") {
      intensity = 1.4 + Math.pow(Math.max(0, Math.sin(time * 4.2)), 6) * 3.5 + Math.sin(time * 1.3) * 0.3;
    } else if (store.ringMode === "aurora") {
      const hsl = { h: 0, s: 0, l: 0 };
      tmpColor2.getHSL(hsl);
      tmpColor2.setHSL((hsl.h + time * 0.06) % 1, 0.85, 0.6);
      intensity = 2.4 + Math.sin(time * 0.9) * 0.6;
    } else {
      intensity = 1.1 + Math.sin(time * 0.8) * 0.35;
    }
    ringMat.current.emissive.lerp(tmpColor2, Math.min(1, dt * 5));
    ringMat.current.emissiveIntensity = intensity;
    glowMat.current.color.copy(ringMat.current.emissive);
    glowMat.current.opacity = 0.12 + intensity * 0.06;
    glow.current.position.y = ring.current.position.y;
    glow.current.scale.setScalar(1 + Math.sin(time * 2) * 0.02);
    ledMats.current.forEach((m, i) => {
      if (!m) return;
      const phase = (time * 2 + i / 24) % 1;
      m.emissive.copy(ringMat.current.emissive);
      m.emissiveIntensity = 0.4 + Math.max(0, Math.sin(phase * Math.PI * 2)) * 2;
    });
  });

  return (
    <group ref={root}>
      <group ref={spinner}>
        {/* Upper and lower fabric shell */}
        <group ref={top}>
          <mesh castShadow scale={[1, 0.92, 1]} material={fabric}>
            <sphereGeometry args={[1, 96, 48, 0, Math.PI * 2, 0.32, Math.PI / 2 - 0.32]} />
          </mesh>
        </group>
        <group ref={bottom}>
          <mesh castShadow scale={[1, 0.92, 1]} material={fabric}>
            <sphereGeometry args={[1, 96, 48, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2 - 0.42]} />
          </mesh>
        </group>

        {/* Glass crown with touch controls */}
        <group ref={crown} position={[0, 0.92, 0]}>
          <mesh>
            <cylinderGeometry args={[0.36, 0.4, 0.08, 64]} />
            <meshPhysicalMaterial
              color="#0b0c10"
              roughness={0.08}
              metalness={0.2}
              clearcoat={1}
              clearcoatRoughness={0.05}
            />
          </mesh>
          {[-0.16, 0, 0.16].map((x, i) => (
            <mesh key={i} position={[x, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[i === 1 ? 0.05 : 0.03, 32]} />
              <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.6} />
            </mesh>
          ))}
        </group>

        {/* The halo light ring */}
        <mesh ref={ring} position={[0, 0.84, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.43, 0.035, 24, 128]} />
          <meshStandardMaterial
            ref={ringMat}
            color="#111"
            emissive="#8b5cf6"
            emissiveIntensity={2.4}
            toneMapped={false}
          />
        </mesh>
        <mesh ref={glow} position={[0, 0.84, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.9, 1.9]} />
          <meshBasicMaterial
            ref={glowMat}
            map={glowTex}
            color="#8b5cf6"
            transparent
            opacity={0.25}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Internals, revealed in the exploded view */}
        <group ref={woofer} position={[0, 0.05, 0]}>
          <mesh geometry={coneGeo}>
            <meshStandardMaterial color="#1b1d22" roughness={0.5} metalness={0.3} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, -0.2, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 0.1, 48]} />
            <meshStandardMaterial color="#9ca3af" metalness={0.9} roughness={0.25} />
          </mesh>
          {[0, 1, 2].map((i) => {
            const a = (i / 3) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * 0.55, 0.12, Math.sin(a) * 0.55]}>
                <sphereGeometry args={[0.09, 32, 16]} />
                <meshStandardMaterial color="#d1d5db" metalness={0.8} roughness={0.2} />
              </mesh>
            );
          })}
        </group>
        <group ref={chip} position={[0, -0.18, 0]}>
          <mesh>
            <cylinderGeometry args={[0.55, 0.55, 0.035, 64]} />
            <meshStandardMaterial color="#0f3d2e" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.04, 0]}>
            <boxGeometry args={[0.22, 0.04, 0.22]} />
            <meshStandardMaterial color="#111" metalness={0.6} roughness={0.3} />
          </mesh>
          {ledPositions.map((p, i) => (
            <mesh key={i} position={p}>
              <boxGeometry args={[0.035, 0.02, 0.035]} />
              <meshStandardMaterial
                ref={(m) => {
                  if (m) ledMats.current[i] = m;
                }}
                color="#222"
                emissive="#8b5cf6"
                toneMapped={false}
              />
            </mesh>
          ))}
        </group>
        <group ref={battery} position={[0, -0.42, 0]}>
          <mesh>
            <cylinderGeometry args={[0.38, 0.38, 0.22, 48]} />
            <meshStandardMaterial color="#e5e7eb" metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.385, 0.385, 0.05, 48]} />
            <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.5} />
          </mesh>
        </group>
        <group ref={base} position={[0, -0.98, 0]}>
          <mesh receiveShadow>
            <cylinderGeometry args={[0.52, 0.58, 0.1, 64]} />
            <meshStandardMaterial color="#0d0e12" roughness={0.4} metalness={0.4} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

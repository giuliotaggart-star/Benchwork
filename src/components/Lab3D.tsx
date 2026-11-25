import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Billboard, Edges, Environment, Lightformer, RoundedBox, Text } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import type { Action, Scenario } from "@/lib/scenario";

/* ---------- constants ---------- */
const INK = "#1C2035";
const SIGNAL = "#E66A4E";
const BENCH = "#CFE3F5";
const BENCH_EDGE = "#A9C6E0";
const WHITE = "#F7F8FA";
const GREY = "#C9CED8";
const SKIN = new THREE.Color("#E8B796");
const GLOVE = new THREE.Color("#3B82F6");
export const ANIM_MS = 2200;
const BACK_Z = -0.95;
const FRONT_Z = -0.15;
const TUBE_GAP = 0.14;
const POS = {
  gel: new THREE.Vector3(-1.7, 0, BACK_Z),
  thermo: new THREE.Vector3(-0.85, 0, BACK_Z),
  pipette: new THREE.Vector3(0, 0, BACK_Z),
  vortex: new THREE.Vector3(0.8, 0, BACK_Z),
  fuge: new THREE.Vector3(1.6, 0, BACK_Z),
  box: new THREE.Vector3(-1.45, 0, FRONT_Z),
  ice: new THREE.Vector3(0, 0, FRONT_Z),
  rack: new THREE.Vector3(1.25, 0, FRONT_Z),
};
const STATION: Record<Action, number> = { wear: 0, chill: 0, pipette: 0, vortex: 0.9, spin: 0.9, heat: -0.9, gel: -0.9 };

export type LabAnim = {
  key: number;
  action: Action;
  correct: boolean;
  sourceId?: string | undefined;
  target?: string | undefined;
  fresh: boolean;
  display?: string | undefined;
  cycling: boolean;
  gelPhase: "load" | "run";
};

/* ---------- helpers ---------- */
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const seg = (p: number, a: number, b: number) => ease((p - a) / (b - a));
function path(p: number, keys: [number, THREE.Vector3][], out: THREE.Vector3) {
  if (p <= keys[0]![0]) return out.copy(keys[0]![1]);
  for (let i = 0; i < keys.length - 1; i++) {
    const [ta, a] = keys[i]!; const [tb, b] = keys[i + 1]!;
    if (p <= tb) return out.copy(a).lerp(b, ease((p - ta) / (tb - ta)));
  }
  return out.copy(keys[keys.length - 1]![1]);
}
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function slot(center: THREE.Vector3, i: number, n: number, gap: number, y: number) {
  return v(center.x + (i - (n - 1) / 2) * gap, y, center.z);
}

type World = { gloved: boolean; chilled: boolean; levels: number[]; tints: THREE.Color[]; gelLoaded: boolean; gelRan: boolean };

/* ---------- small parts ---------- */
function Label({ text, position, size = 0.042 }: { text: string; position: [number, number, number] | THREE.Vector3; size?: number }) {
  const w = text.length * size * 0.58 + 0.05;
  return (
    <Billboard position={position as [number, number, number]}>
      <RoundedBox args={[w, size * 1.7, 0.004]} radius={0.012} smoothness={3}>
        <meshBasicMaterial color="#FFFFFF" />
      </RoundedBox>
      <Text position={[0, 0, 0.004]} fontSize={size} color={INK} anchorX="center" anchorY="middle" fontWeight={700}>
        {text}
      </Text>
    </Billboard>
  );
}

function Highlight({ size, position, active, idle }: { size: [number, number, number]; position: THREE.Vector3 | [number, number, number]; active: boolean; idle: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.visible = active || idle;
    const s = idle && !active ? 1 + Math.sin(clock.elapsedTime * 3) * 0.03 : 1.02;
    ref.current.scale.setScalar(s);
  });
  return (
    <group ref={ref} position={position as [number, number, number]}>
      <mesh position={[0, size[1] / 2, 0]}>
        <boxGeometry args={size} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        <Edges color={SIGNAL} lineWidth={2} />
      </mesh>
    </group>
  );
}

function Hand({ side, matRef }: { side: 1 | -1; matRef: React.RefObject<THREE.MeshStandardMaterial | null> }) {
  return (
    <group>
      <mesh castShadow>
        <boxGeometry args={[0.13, 0.04, 0.15]} />
        <meshStandardMaterial ref={matRef} color={SKIN} roughness={0.6} />
      </mesh>
      {[-0.045, -0.015, 0.015, 0.045].map((x, i) => (
        <mesh key={i} position={[x, 0, -0.11 - (i === 1 || i === 2 ? 0.01 : 0)]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <capsuleGeometry args={[0.014, 0.06, 4, 8]} />
          <meshStandardMaterial color={SKIN} roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[-side * 0.08, 0, -0.03]} rotation={[Math.PI / 2, 0, side * 0.8]} castShadow>
        <capsuleGeometry args={[0.016, 0.05, 4, 8]} />
        <meshStandardMaterial color={SKIN} roughness={0.6} />
      </mesh>
    </group>
  );
}

/* ---------- the scene ---------- */
function Scene({ scenario, action, anim, worldRef, onReady }: {
  scenario: Scenario; action: Action; anim: LabAnim | null; worldRef: React.RefObject<World>; onReady: () => void;
}) {
  const { camera } = useThree();
  const n = scenario.reagents.length;
  const t = scenario.targets.length;
  const startRef = useRef(0);
  const readyRef = useRef(false);
  const camX = useRef(0);
  const [display, setDisplay] = useState("READY");
  const displayRef = useRef("READY");

  useEffect(() => { startRef.current = performance.now(); }, [anim?.key]);

  // refs
  const reagentRefs = useRef<(THREE.Group | null)[]>([]);
  const targetRefs = useRef<(THREE.Group | null)[]>([]);
  const liquidRefs = useRef<(THREE.Mesh | null)[]>([]);
  const pipetteRef = useRef<THREE.Group>(null);
  const plungerRef = useRef<THREE.Mesh>(null);
  const tipRef = useRef<THREE.Mesh>(null);
  const tipLiquidRef = useRef<THREE.Mesh>(null);
  const rightRef = useRef<THREE.Group>(null);
  const leftRef = useRef<THREE.Group>(null);
  const rightMat = useRef<THREE.MeshStandardMaterial>(null);
  const leftMat = useRef<THREE.MeshStandardMaterial>(null);
  const thermoLid = useRef<THREE.Group>(null);
  const thermoBlock = useRef<THREE.MeshStandardMaterial>(null);
  const fugeLid = useRef<THREE.Group>(null);
  const rotor = useRef<THREE.Group>(null);
  const wellsMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1F3B6A" }), []);
  const dyeFront = useRef<THREE.Mesh>(null);
  const redEl = useRef<THREE.MeshStandardMaterial>(null);
  const blackEl = useRef<THREE.MeshStandardMaterial>(null);
  const bubbles = useRef<THREE.Group>(null);
  const shimmer = useRef<THREE.Mesh>(null);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const tmp2 = useMemo(() => new THREE.Vector3(), []);
  const tmpC = useMemo(() => new THREE.Color(), []);

  const boxSlot = (i: number) => slot(POS.box, i, n, TUBE_GAP, 0.07);
  const iceSlot = (i: number) => slot(POS.ice, i, n, TUBE_GAP, 0.1);
  const rackSlot = (j: number) => slot(POS.rack, j, t, 0.32, 0.075);
  const pipRest = v(POS.pipette.x, 0.14, POS.pipette.z);
  const boxW = Math.max(0.4, n * TUBE_GAP + 0.1);

  useFrame(({ clock }, dt) => {
    const w = worldRef.current!;
    const now = performance.now();
    const p = anim ? clamp01((now - startRef.current) / ANIM_MS) : 1;
    const act = anim && p < 1 ? anim : null;
    const a = act?.action;

    // camera
    const targetX = STATION[(anim && p < 1 ? anim.action : action)] ?? 0;
    camX.current += (targetX - camX.current) * (1 - Math.exp(-7 * Math.min(dt, 0.05)));
    const sway = Math.sin(clock.elapsedTime * 0.8) * 0.012;
    camera.position.set(camX.current + sway, 1.32 + Math.sin(clock.elapsedTime * 0.6) * 0.01, 1.38);
    camera.lookAt(camX.current * 0.92, 0.02, -0.5);

    // reagent tubes
    const srcIdx = act?.sourceId ? scenario.reagents.findIndex((r) => r.id === act.sourceId) : -1;
    const tgtIdx = Math.max(0, act?.target ? scenario.targets.indexOf(act.target) : 0);
    for (let i = 0; i < n; i++) {
      const g = reagentRefs.current[i]; if (!g) continue;
      const base = w.chilled ? iceSlot(i) : boxSlot(i);
      if (a === "chill" && act!.correct && !w.chilled) {
        const s = seg(p, 0.15 + i * 0.07, 0.35 + i * 0.07);
        const from = boxSlot(i), to = iceSlot(i);
        g.position.copy(from).lerp(to, s);
        g.position.y += Math.sin(s * Math.PI) * 0.18;
      } else g.position.copy(base);
    }

    // targets home positions
    for (let j = 0; j < t; j++) {
      const g = targetRefs.current[j]; if (!g) continue;
      const home = rackSlot(j);
      g.position.copy(home); g.rotation.set(0, 0, 0);
      if ((a === "vortex" || a === "spin") && j === tgtIdx) {
        const dest = a === "vortex" ? v(POS.vortex.x, 0.17, POS.vortex.z) : v(POS.fuge.x, 0.1, POS.fuge.z + 0.06);
        path(p, [[0, home], [0.1, v(home.x, 0.3, home.z)], [0.25, v(dest.x, 0.35, dest.z)], [0.32, dest], [0.78, dest], [0.86, v(dest.x, 0.35, dest.z)], [0.95, v(home.x, 0.3, home.z)], [1, home]], g.position);
        if (a === "vortex" && p > 0.34 && p < 0.76) { g.position.x += Math.sin(now * 0.12) * 0.012; g.position.z += Math.cos(now * 0.15) * 0.012; }
      }
      if (a === "heat") {
        const dest = v(POS.thermo.x + (j - (t - 1) / 2) * 0.1, 0.17, POS.thermo.z + 0.02);
        path(p, [[0, home], [0.08, v(home.x, 0.35, home.z)], [0.22, v(dest.x, 0.4, dest.z)], [0.28, dest], [0.86, dest], [0.92, v(dest.x, 0.4, dest.z)], [1, home]], g.position);
      }
      // liquid
      const liq = liquidRefs.current[j];
      if (liq) {
        let lvl = w.levels[j]!;
        const mat = liq.material as THREE.MeshStandardMaterial;
        mat.color.copy(w.tints[j]!);
        if (a === "pipette" && j === tgtIdx && srcIdx >= 0) {
          const s = seg(p, 0.82, 0.92);
          lvl += 0.012 * s;
          tmpC.set(scenario.reagents[srcIdx]!.tint);
          mat.color.lerp(tmpC, 0.35 * s);
        }
        liq.scale.y = Math.max(0.05, lvl) / 0.1;
        liq.position.y = -0.045 + Math.max(0.05, lvl) / 2;
        if (a === "vortex" && j === tgtIdx && p > 0.34 && p < 0.76) liq.rotation.y += dt * 20;
      }
    }

    // pipette
    const pip = pipetteRef.current!;
    let pipOn = false;
    if (a === "pipette" || (a === "gel" && act!.gelPhase === "load")) {
      pipOn = true;
      const src = a === "gel" ? null : srcIdx >= 0 ? (w.chilled ? iceSlot(srcIdx) : boxSlot(srcIdx)) : null;
      const dst = a === "gel" ? v(POS.gel.x - 0.2, 0.06, POS.gel.z) : rackSlot(tgtIdx);
      const lift = v(pipRest.x, 0.42, pipRest.z);
      const keys: [number, THREE.Vector3][] = [[0, pipRest], [0.12, lift]];
      if (act!.fresh) keys.push([0.26, v(lift.x + 0.1, 0.4, lift.z + 0.2)]);
      if (src) keys.push([0.36, v(src.x, 0.4, src.z)], [0.44, v(src.x, 0.19, src.z)], [0.54, v(src.x, 0.4, src.z)]);
      else keys.push([0.5, v(dst.x, 0.45, dst.z)]);
      keys.push([0.74, v(dst.x, 0.42, dst.z)], [0.84, v(dst.x, dst.y + 0.13, dst.z)], [0.92, v(dst.x, 0.42, dst.z)], [1, pipRest]);
      path(p, keys, pip.position);
      const press = (p > 0.4 && p < 0.47) || (p > 0.84 && p < 0.9);
      plungerRef.current!.position.y = press ? 0.33 : 0.36;
      tipRef.current!.scale.setScalar(act!.fresh && p > 0.14 && p < 0.26 ? 0.001 : 1);
      const tl = tipLiquidRef.current!;
      tl.visible = p > 0.45 && p < 0.86;
      if (src && srcIdx >= 0) (tl.material as THREE.MeshStandardMaterial).color.set(scenario.reagents[srcIdx]!.tint);
      else (tl.material as THREE.MeshStandardMaterial).color.set("#3B6FD8");
    } else {
      pip.position.copy(pipRest);
      plungerRef.current!.position.y = 0.36;
      tipRef.current!.scale.setScalar(1);
      tipLiquidRef.current!.visible = false;
    }

    // hands
    const R = rightRef.current!, Lh = leftRef.current!;
    const rRest = v(camX.current + 0.42, 0.22, 0.42), lRest = v(camX.current - 0.42, 0.22, 0.42);
    Lh.position.copy(lRest); Lh.rotation.set(-0.35, 0, 0.15);
    R.rotation.set(-0.35, 0, -0.15);
    if (pipOn) {
      tmp.copy(pip.position).add(tmp2.set(0.07, 0.24, 0.06));
      const k = seg(p, 0, 0.08) * (1 - seg(p, 0.94, 1));
      R.position.copy(rRest).lerp(tmp, k);
      R.rotation.set(-0.35 + k * 0.2, 0, -0.15 - k * 1.2);
    } else if (a === "chill") {
      const mid = act!.correct ? v(POS.box.x * 0.5, 0.35, FRONT_Z + 0.05) : v(POS.box.x * 0.6, 0.3, FRONT_Z + 0.2);
      path(p, [[0, rRest], [0.15, v(POS.box.x, 0.3, FRONT_Z + 0.08)], [0.55, mid], [0.85, mid], [1, rRest]], R.position);
    } else if ((a === "vortex" || a === "spin" || a === "heat") && targetRefs.current[tgtIdx]) {
      tmp.copy(targetRefs.current[tgtIdx]!.position).add(tmp2.set(0.06, 0.16, 0.08));
      const k = seg(p, 0, 0.1) * (1 - seg(p, 0.9, 1));
      const hold = a === "heat" ? (p < 0.3 || p > 0.86) : (p < 0.34 || p > 0.78);
      R.position.copy(rRest).lerp(tmp, hold ? k : k * 0.4);
    } else R.position.copy(rRest);

    // gloves
    let glove = w.gloved ? 1 : 0;
    if (a === "wear") {
      const up = seg(p, 0, 0.2) * (1 - seg(p, 0.85, 1));
      R.rotation.z += up * Math.PI * 0.9; Lh.rotation.z -= up * Math.PI * 0.9;
      if (act!.correct) glove = Math.max(glove, seg(p, 0.3, 0.75));
    }
    tmpC.copy(SKIN).lerp(GLOVE, glove);
    [R, Lh].forEach((h) => h.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m && "color" in m) m.color.copy(tmpC); }));

    // thermocycler
    let lid = -1.05;
    if (a === "heat") lid = p < 0.3 ? -1.05 : p < 0.82 ? -1.05 * (1 - seg(p, 0.3, 0.38)) : -1.05 * seg(p, 0.82, 0.9);
    thermoLid.current!.rotation.x = lid;
    const warm = a === "heat" ? seg(p, 0.38, 0.5) * (1 - seg(p, 0.8, 0.88)) : 0;
    thermoBlock.current!.emissive.set("#FF7A3D"); thermoBlock.current!.emissiveIntensity = warm * 0.9;
    let disp = "READY";
    if (a === "heat") {
      if (act!.cycling && p > 0.4 && p < 0.82) {
        const temps = ["95°", "55°", "68°"]; const k = Math.floor((p - 0.4) / 0.42 * 18);
        const cyc = Math.min(30, Math.floor(((p - 0.4) / 0.42) * 30) + 1);
        disp = `${temps[k % 3]} → CYC ${cyc}`;
      } else disp = act!.display ?? "RUN";
    }
    if (disp !== displayRef.current) { displayRef.current = disp; setDisplay(disp); }

    // centrifuge
    const fl = a === "spin" ? (p < 0.33 ? 0 : p < 0.8 ? seg(p, 0.33, 0.4) : 1 - seg(p, 0.8, 0.87)) : 0;
    fugeLid.current!.rotation.x = -1.2 * (1 - fl);
    if (a === "spin" && p > 0.4 && p < 0.8) rotor.current!.rotation.y += dt * 40 * Math.sin(((p - 0.4) / 0.4) * Math.PI);

    // gel
    wellsMaterial.color.set(w.gelLoaded || (a === "gel" && act!.gelPhase === "load" && p > 0.86) ? "#2D5BD8" : "#1F3B6A");
    const running = a === "gel" && act!.gelPhase === "run" && p > 0.1 && p < 0.92;
    redEl.current!.emissiveIntensity = running ? 1.2 : 0; blackEl.current!.emissiveIntensity = running ? 0.6 : 0;
    const front = w.gelRan ? 1 : a === "gel" && act!.gelPhase === "run" ? seg(p, 0.1, 0.92) : 0;
    dyeFront.current!.visible = w.gelLoaded || (a === "gel" && act!.gelPhase === "run");
    dyeFront.current!.position.x = -0.2 + front * 0.36;
    bubbles.current!.visible = running;
    if (running) bubbles.current!.children.forEach((b, i) => { b.position.y = 0.02 + ((now * 0.0004 + i * 0.13) % 0.12); });

    // cold shimmer
    const sh = shimmer.current!;
    const shv = a === "chill" && act!.correct ? seg(p, 0.5, 0.7) * (1 - seg(p, 0.85, 1)) : w.chilled ? 0.25 + Math.sin(clock.elapsedTime * 2) * 0.1 : 0;
    (sh.material as THREE.MeshBasicMaterial).opacity = shv * 0.5;

    if (!readyRef.current) { readyRef.current = true; onReady(); }
  });

  const hl = (x: Action) => !!anim && anim.action === x;
  const idleHl = (x: Action) => !anim && action === x;
  const inUse = (x: Action) => hl(x);

  return (
    <>
      <color attach="background" args={[INK]} />
      <fog attach="fog" args={[INK, 3.5, 7]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[1.5, 3.2, 1.8]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} shadow-radius={6}
        shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} />
      <Environment resolution={64}>
        <Lightformer intensity={1.6} position={[0, 5, 0]} scale={[10, 10, 1]} rotation-x={Math.PI / 2} />
        <Lightformer intensity={0.8} color="#F4E7E2" position={[-5, 1, -1]} rotation-y={Math.PI / 2} scale={[20, 1, 1]} />
      </Environment>

      {/* back wall with soft vertical gradient */}
      <mesh position={[0, 1.2, -2.2]}>
        <planeGeometry args={[14, 5]} />
        <shaderMaterial
          uniforms={{ top: { value: new THREE.Color("#2A3050") }, bottom: { value: new THREE.Color(INK) } }}
          vertexShader="varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}"
          fragmentShader="uniform vec3 top; uniform vec3 bottom; varying vec2 vUv; void main(){ float d = distance(vUv, vec2(0.5,0.55)); vec3 c = mix(bottom, top, vUv.y); c *= 1.0 - smoothstep(0.25, 0.75, d)*0.5; gl_FragColor = vec4(c,1.0);}"
        />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.9, 0]}>
        <planeGeometry args={[14, 10]} />
        <meshStandardMaterial color="#161A2C" />
      </mesh>

      {/* bench */}
      <mesh position={[0, -0.04, -0.4]} receiveShadow>
        <boxGeometry args={[5, 0.08, 2.2]} />
        <meshStandardMaterial color={BENCH} roughness={0.8} />
      </mesh>
      <mesh position={[0, -0.05, 0.71]}>
        <boxGeometry args={[5, 0.1, 0.03]} />
        <meshStandardMaterial color={BENCH_EDGE} />
      </mesh>

      {/* ---- back row ---- */}
      {/* gel tank */}
      <group position={POS.gel}>
        <mesh position={[0, 0.09, 0]} castShadow>
          <boxGeometry args={[0.62, 0.18, 0.36]} />
          <meshPhysicalMaterial color="#E8F2FF" transparent opacity={0.3} roughness={0.1} />
        </mesh>
        <mesh position={[0, 0.06, 0]}>
          <boxGeometry args={[0.58, 0.1, 0.32]} />
          <meshStandardMaterial color="#7FB5F0" transparent opacity={0.55} />
        </mesh>
        <mesh position={[0, 0.1, 0]}>
          <boxGeometry args={[0.44, 0.015, 0.24]} />
          <meshStandardMaterial color="#EEF3F8" transparent opacity={0.9} />
        </mesh>
        {[-0.075, -0.025, 0.025, 0.075].map((z, i) => (
          <mesh key={i} position={[-0.2, 0.109, z]} material={wellsMaterial}>
            <boxGeometry args={[0.012, 0.004, 0.035]} />
          </mesh>
        ))}
        <mesh ref={dyeFront} position={[-0.2, 0.109, 0]}>
          <boxGeometry args={[0.012, 0.003, 0.2]} />
          <meshStandardMaterial color="#3D6BE0" transparent opacity={0.7} />
        </mesh>
        <mesh position={[-0.33, 0.12, 0.14]}>
          <cylinderGeometry args={[0.018, 0.018, 0.06]} />
          <meshStandardMaterial ref={blackEl} color="#222" emissive="#8FA0FF" emissiveIntensity={0} />
        </mesh>
        <mesh position={[0.33, 0.12, 0.14]}>
          <cylinderGeometry args={[0.018, 0.018, 0.06]} />
          <meshStandardMaterial ref={redEl} color="#D33" emissive="#FF3B3B" emissiveIntensity={0} />
        </mesh>
        <group ref={bubbles} position={[0, 0.04, 0]}>
          {[-0.25, -0.2, 0.22, 0.26, 0.24].map((x, i) => (
            <mesh key={i} position={[x, 0.05, -0.12 + i * 0.05]}>
              <sphereGeometry args={[0.006, 6, 6]} />
              <meshBasicMaterial color="#FFFFFF" transparent opacity={0.8} />
            </mesh>
          ))}
        </group>
        <Highlight size={[0.7, 0.24, 0.44]} position={[0, 0, 0]} active={inUse("gel")} idle={idleHl("gel")} />
      </group>

      {/* thermocycler */}
      <group position={POS.thermo}>
        <mesh position={[0, 0.11, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.46, 0.22, 0.42]} />
          <meshStandardMaterial color={GREY} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.222, 0.02]}>
          <boxGeometry args={[0.3, 0.006, 0.26]} />
          <meshStandardMaterial ref={thermoBlock} color="#9AA3B2" metalness={0.5} roughness={0.4} />
        </mesh>
        <group ref={thermoLid} position={[0, 0.225, -0.21]}>
          <mesh position={[0, 0.03, 0.21]} castShadow>
            <boxGeometry args={[0.46, 0.06, 0.42]} />
            <meshStandardMaterial color={WHITE} roughness={0.5} />
          </mesh>
        </group>
        <mesh position={[0, 0.11, 0.212]}>
          <planeGeometry args={[0.3, 0.09]} />
          <meshBasicMaterial color="#0E1426" />
        </mesh>
        <Text position={[0, 0.11, 0.214]} fontSize={0.035} color="#7CF2D8" anchorX="center" anchorY="middle">{display}</Text>
        <Highlight size={[0.52, 0.32, 0.48]} position={[0, 0, 0]} active={inUse("heat")} idle={idleHl("heat")} />
      </group>

      {/* pipette stand */}
      <group position={POS.pipette}>
        <mesh position={[0, 0.01, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[0.1, 0.11, 0.02, 24]} />
          <meshStandardMaterial color={GREY} />
        </mesh>
        <mesh position={[0, 0.2, -0.06]} castShadow>
          <boxGeometry args={[0.03, 0.4, 0.03]} />
          <meshStandardMaterial color={GREY} />
        </mesh>
      </group>
      <group ref={pipetteRef} position={pipRest}>
        <mesh ref={tipRef} position={[0, 0.03, 0]} castShadow>
          <coneGeometry args={[0.012, 0.07, 12]} />
          <meshStandardMaterial color="#F2F2F2" transparent opacity={0.85} />
        </mesh>
        <mesh ref={tipLiquidRef} position={[0, 0.018, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.007, 0.03, 10]} />
          <meshStandardMaterial color="#93C5FD" />
        </mesh>
        <mesh position={[0, 0.18, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.016, 0.24, 16]} />
          <meshStandardMaterial color={WHITE} roughness={0.4} />
        </mesh>
        <mesh ref={plungerRef} position={[0, 0.36, 0]} castShadow>
          <cylinderGeometry args={[0.016, 0.016, 0.06, 12]} />
          <meshStandardMaterial color="#E8ECF2" />
        </mesh>
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 0.02, 16]} />
          <meshStandardMaterial color="#F59E0B" />
        </mesh>
        <Highlight size={[0.1, 0.46, 0.1]} position={[0, -0.02, 0]} active={inUse("pipette")} idle={idleHl("pipette")} />
      </group>

      {/* vortex */}
      <group position={POS.vortex}>
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.22, 0.12, 0.24]} />
          <meshStandardMaterial color={WHITE} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.13, 0]}>
          <cylinderGeometry args={[0.05, 0.06, 0.03, 20]} />
          <meshStandardMaterial color="#3A3F55" roughness={0.9} />
        </mesh>
        <Highlight size={[0.28, 0.2, 0.3]} position={[0, 0, 0]} active={inUse("vortex")} idle={idleHl("vortex")} />
      </group>

      {/* centrifuge */}
      <group position={POS.fuge}>
        <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.17, 0.18, 0.14, 32]} />
          <meshStandardMaterial color={WHITE} roughness={0.5} />
        </mesh>
        <group ref={rotor} position={[0, 0.142, 0]}>
          {[0, Math.PI / 2].map((r) => (
            <mesh key={r} rotation={[0, r, 0]}>
              <boxGeometry args={[0.26, 0.01, 0.03]} />
              <meshStandardMaterial color="#8A93A6" />
            </mesh>
          ))}
        </group>
        <group ref={fugeLid} position={[0, 0.14, -0.17]}>
          <mesh position={[0, 0.012, 0.17]} castShadow>
            <cylinderGeometry args={[0.17, 0.17, 0.024, 32]} />
            <meshPhysicalMaterial color="#DCE6F2" transparent opacity={0.65} />
          </mesh>
        </group>
        <Highlight size={[0.4, 0.22, 0.4]} position={[0, 0, 0]} active={inUse("spin")} idle={idleHl("spin")} />
      </group>

      {/* ---- front row ---- */}
      {/* freezer box */}
      <group position={POS.box}>
        <mesh position={[0, 0.005, 0]} receiveShadow>
          <boxGeometry args={[boxW, 0.01, 0.2]} />
          <meshStandardMaterial color="#C9A87C" roughness={1} />
        </mesh>
        {[[0, 0.05, -0.1, boxW, 0.1, 0.01], [0, 0.04, 0.1, boxW, 0.08, 0.01], [-boxW / 2, 0.05, 0, 0.01, 0.1, 0.2], [boxW / 2, 0.05, 0, 0.01, 0.1, 0.2]].map((b, i) => (
          <mesh key={i} position={[b[0]!, b[1]!, b[2]!]} castShadow>
            <boxGeometry args={[b[3]!, b[4]!, b[5]!]} />
            <meshStandardMaterial color="#D8B98D" roughness={1} />
          </mesh>
        ))}
        <Highlight size={[boxW + 0.06, 0.16, 0.26]} position={[0, 0, 0]} active={inUse("chill")} idle={idleHl("chill")} />
      </group>

      {/* ice bucket */}
      <group position={POS.ice}>
        <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
          <boxGeometry args={[boxW, 0.09, 0.22]} />
          <meshStandardMaterial color="#5B8FD6" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.092, 0]}>
          <boxGeometry args={[boxW - 0.03, 0.01, 0.19]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
        </mesh>
        {Array.from({ length: Math.ceil(boxW / 0.05) }).map((_, i) => (
          <mesh key={i} position={[-boxW / 2 + 0.03 + i * 0.05, 0.1, ((i * 37) % 7) * 0.02 - 0.06]} rotation={[i, i * 2, 0]}>
            <boxGeometry args={[0.03, 0.025, 0.03]} />
            <meshStandardMaterial color="#F3F8FF" roughness={0.2} />
          </mesh>
        ))}
        <mesh ref={shimmer} position={[0, 0.2, 0]}>
          <boxGeometry args={[boxW, 0.2, 0.22]} />
          <meshBasicMaterial color="#BFE4FF" transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>

      {/* rack */}
      <group position={POS.rack}>
        <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
          <boxGeometry args={[Math.max(0.4, t * 0.32 + 0.1), 0.06, 0.12]} />
          <meshStandardMaterial color={WHITE} />
        </mesh>
      </group>

      {/* reagent tubes */}
      {scenario.reagents.map((r, i) => (
        <group key={r.id} ref={(el) => { reagentRefs.current[i] = el; }}>
          <Tube tint={r.tint} />
          <Label text={r.short} position={[0, i % 2 ? 0.25 : 0.16, 0.07]} />
        </group>
      ))}

      {/* target tubes */}
      {scenario.targets.map((label, j) => (
        <group key={label} ref={(el) => { targetRefs.current[j] = el; }}>
          <Tube tint="#FFFFFF" big>
            <mesh ref={(el) => { liquidRefs.current[j] = el; }} position={[0, -0.02, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.1, 16]} />
              <meshStandardMaterial color="#E5E7EB" transparent opacity={0.85} />
            </mesh>
          </Tube>
          <Label text={label} position={[0, 0.2, 0.07]} size={0.046} />
        </group>
      ))}

      {/* hands */}
      <group ref={leftRef}><Hand side={-1} matRef={leftMat} /></group>
      <group ref={rightRef}><Hand side={1} matRef={rightMat} /></group>
      <Highlight size={[1.2, 0.2, 0.3]} position={[0, 0.12, 0.42]} active={inUse("wear")} idle={idleHl("wear")} />
    </>
  );
}

function Tube({ tint, big = false, children }: { tint: string; big?: boolean; children?: ReactNode }) {
  const r = big ? 0.036 : 0.026, h = big ? 0.11 : 0.085;
  return (
    <group>
      <mesh castShadow>
        <cylinderGeometry args={[r, r * 0.8, h, 16]} />
        <meshPhysicalMaterial color="#FFFFFF" transparent opacity={0.45} roughness={0.15} />
      </mesh>
      <mesh position={[0, -h / 2 - 0.015, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[r * 0.8, 0.03, 16]} />
        <meshPhysicalMaterial color="#FFFFFF" transparent opacity={0.45} />
      </mesh>
      <mesh position={[0, h / 2 + 0.008, 0]} castShadow>
        <cylinderGeometry args={[r * 1.12, r * 1.12, 0.018, 16]} />
        <meshStandardMaterial color={tint} roughness={0.5} />
      </mesh>
      {!big && (
        <mesh position={[0, -0.015, 0]}>
          <cylinderGeometry args={[r * 0.85, r * 0.7, h * 0.55, 12]} />
          <meshStandardMaterial color={tint} transparent opacity={0.8} />
        </mesh>
      )}
      {children}
    </group>
  );
}

/* ---------- public component ---------- */
const ACTION_ICON: Record<Action, string> = { wear: "🧤", chill: "🧊", pipette: "💧", vortex: "🌀", spin: "🔄", heat: "🔥", gel: "🧫" };

export function Lab3D({ scenario, action, anim, onDone }: { scenario: Scenario; action: Action; anim: LabAnim | null; onDone: () => void }) {
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const worldRef = useRef<World>({
    gloved: false, chilled: false,
    levels: scenario.targets.map(() => 0.05),
    tints: scenario.targets.map(() => new THREE.Color("#E5E7EB")),
    gelLoaded: false, gelRan: false,
  });
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    try {
      const c = document.createElement("canvas");
      setWebgl(!!(c.getContext("webgl2") || c.getContext("webgl")));
    } catch { setWebgl(false); }
  }, []);

  useEffect(() => {
    if (!anim) return;
    const t = setTimeout(() => {
      const w = worldRef.current;
      if (anim.action === "wear") w.gloved = anim.correct;
      if (anim.action === "chill") w.chilled = anim.correct;
      if (anim.action === "pipette" && anim.sourceId) {
        const src = scenario.reagents.find((r) => r.id === anim.sourceId);
        const j = Math.max(0, anim.target ? scenario.targets.indexOf(anim.target) : 0);
        if (src) { w.levels[j] = Math.min(0.1, w.levels[j]! + 0.012); w.tints[j]!.lerp(new THREE.Color(src.tint), 0.35); }
      }
      if (anim.action === "gel") { if (anim.gelPhase === "load") w.gelLoaded = true; else w.gelRan = true; }
      onDoneRef.current();
    }, ANIM_MS);
    return () => clearTimeout(t);
  }, [anim, scenario]);

  if (webgl === false) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-ink">
        <div className="rounded-[20px] border border-paper/15 bg-paper/5 px-10 py-8 text-center text-paper">
          <div className="text-6xl" aria-hidden="true">{ACTION_ICON[anim?.action ?? action]}</div>
          <p className="label-mono mt-3 text-paper/70">{anim ? "In progress" : "Next action"}</p>
          <p className="mt-1 font-display text-2xl font-semibold capitalize">{anim?.action ?? action}</p>
        </div>
      </div>
    );
  }
  if (webgl === null) return <div className="h-full w-full bg-ink" />;

  return (
    <div className="h-full w-full bg-ink" data-scene-ready={ready ? "" : undefined}>
      <Canvas shadows dpr={[1, 1.5]} camera={{ fov: 50, position: [0, 1.32, 1.38], near: 0.05, far: 30 }}>
        <Scene scenario={scenario} action={action} anim={anim} worldRef={worldRef} onReady={() => setReady(true)} />
      </Canvas>
    </div>
  );
}

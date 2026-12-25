import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, type JSX } from "react";
import { Vector3, type Mesh, type MeshBasicMaterial } from "three";
import { buildArena } from "../game/arena";
import { EYE_HEIGHT, PLAYER_COLORS } from "../game/constants";
import { getGame } from "../game/controller";
import { useGame } from "../game/store";
import { isPaused } from "../platform";
import { Arena } from "./Arena";
import { Enemies } from "./Enemies";
import { useModels } from "./models";
import { Rival } from "./Rival";
import { Weapon } from "./Weapon";

const TRACER_POOL = 12;
const from = new Vector3();
const to = new Vector3();

function World(): JSX.Element {
  const me = useGame((s) => s.me);
  const mode = useGame((s) => s.mode);
  const seed = useGame((s) => s.seed);
  const arena = useMemo(() => buildArena(seed), [seed]);
  const models = useModels();
  const tracers = useRef<(Mesh | null)[]>([]);

  useEffect(() => {
    useGame.setState({ ready: true });
    return () => useGame.setState({ ready: false });
  }, []);

  useFrame(({ camera }, delta) => {
    const game = getGame();
    if (!game) return;
    // A duel cannot pause, but AI mode waits until you are ready.
    if (!(mode === "solo" && isPaused())) game.step(Math.min(delta, 0.05));
    const { pose } = game;

    camera.position.set(pose.x, EYE_HEIGHT, pose.z);
    camera.rotation.set(pose.pitch, pose.yaw, 0, "YXZ");

    tracers.current.forEach((mesh, i) => {
      if (!mesh) return;
      const tracer = game.tracers[i];
      mesh.visible = tracer !== undefined;
      if (!tracer) return;
      from.set(...tracer.from);
      to.set(...tracer.to);
      mesh.position.copy(from).lerp(to, 0.5);
      mesh.scale.z = from.distanceTo(to);
      mesh.lookAt(to);
      (mesh.material as MeshBasicMaterial).color.set(PLAYER_COLORS[tracer.by]);
    });
  });

  return (
    <>
      <Arena arena={arena} />
      {mode === "duel" ? <Rival rival={models.rival} /> : <Enemies models={models.enemies} />}
      <Weapon model={models.blaster} color={PLAYER_COLORS[me]} />
      {Array.from({ length: TRACER_POOL }, (_, i) => (
        <mesh key={i} ref={(mesh) => void (tracers.current[i] = mesh)} visible={false}>
          <boxGeometry args={[0.04, 0.04, 1]} />
          <meshBasicMaterial />
        </mesh>
      ))}
    </>
  );
}

export function GameScene(): JSX.Element {
  return (
    <Canvas camera={{ fov: 75, near: 0.05, far: 120 }} dpr={[1, 1.5]}>
      <color attach="background" args={["#070a18"]} />
      <fog attach="fog" args={["#070a18", 25, 75]} />
      <hemisphereLight args={["#cfe0ff", "#2a1a45", 1.8]} />
      <directionalLight position={[10, 18, 6]} intensity={1.6} />
      <Suspense fallback={null}>
        <World />
      </Suspense>
    </Canvas>
  );
}

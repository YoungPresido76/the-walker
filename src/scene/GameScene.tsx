import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, useMemo, useRef, type JSX } from "react";
import { Vector3, type Group, type Mesh, type MeshBasicMaterial } from "three";
import { buildArena } from "../game/arena";
import { EYE_HEIGHT, PLAYER_COLORS } from "../game/constants";
import { getSession } from "../game/controller";
import { useGame } from "../game/store";
import { Arena } from "./Arena";
import { Robot } from "./Robot";

const TRACER_POOL = 12;
const from = new Vector3();
const to = new Vector3();

function World(): JSX.Element {
  const me = useGame((s) => s.me);
  const enemy = me === 0 ? 1 : 0;
  const enemyAlive = useGame((s) => s.hp[enemy] > 0);
  const seed = useGame((s) => s.seed);
  const arena = useMemo(() => buildArena(seed), [seed]);
  const robot = useRef<Group>(null);
  const blaster = useRef<Group>(null);
  const tracers = useRef<(Mesh | null)[]>([]);

  useFrame(({ camera }, delta) => {
    const session = getSession();
    if (!session) return;
    session.step(Math.min(delta, 0.05));
    const { pose, remote } = session;

    camera.position.set(pose.x, EYE_HEIGHT, pose.z);
    camera.rotation.set(pose.pitch, pose.yaw, 0, "YXZ");
    blaster.current?.position.copy(camera.position);
    blaster.current?.quaternion.copy(camera.quaternion);
    robot.current?.position.set(remote.x, 0, remote.z);
    robot.current?.rotation.set(0, remote.yaw, 0);
    // Hidden while waiting to respawn.
    if (robot.current) robot.current.visible = enemyAlive;

    tracers.current.forEach((mesh, i) => {
      if (!mesh) return;
      const tracer = session.tracers[i];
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
      <Robot ref={robot} color={PLAYER_COLORS[enemy]} />
      <group ref={blaster}>
        <mesh position={[0.24, -0.22, -0.55]}>
          <boxGeometry args={[0.1, 0.13, 0.45]} />
          <meshStandardMaterial color="#8894bd" flatShading metalness={0.6} />
        </mesh>
        <mesh position={[0.24, -0.14, -0.62]}>
          <boxGeometry args={[0.04, 0.03, 0.28]} />
          <meshBasicMaterial color={PLAYER_COLORS[me]} />
        </mesh>
      </group>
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
      <hemisphereLight args={["#9fc4ff", "#1a1030", 1.4]} />
      <directionalLight position={[10, 18, 6]} intensity={1.6} />
      <Suspense fallback={null}>
        <World />
      </Suspense>
    </Canvas>
  );
}

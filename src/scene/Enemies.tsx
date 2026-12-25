import { useFrame } from "@react-three/fiber";
import { useRef, type JSX } from "react";
import type { Group, Mesh } from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { getSolo } from "../game/controller";
import { useGame } from "../game/store";
import type { EnemyKind } from "../game/types";
import { useAnimatedClone } from "./useAnimatedClone";

const BOLT_POOL = 24;

function EnemyView({ id, kind, model }: { id: number; kind: EnemyKind; model: GLTF }): JSX.Element {
  const ref = useRef<Group>(null);
  const animated = useAnimatedClone(model.scene);

  useFrame((_, delta) => {
    const enemy = getSolo()?.enemies.find((e) => e.id === id);
    const group = ref.current;
    if (!enemy || !group) return;
    const hover = kind === "drone" ? 1.4 + Math.sin(performance.now() / 250 + id) * 0.08 : 0;
    const dead = enemy.deadFor >= 0;
    group.position.set(enemy.x, dead && kind === "drone" ? Math.max(0.3, hover - enemy.deadFor * 2) : hover, enemy.z);
    group.rotation.y = enemy.yaw;
    group.scale.setScalar(dead ? Math.max(0.01, 1 - Math.max(0, enemy.deadFor - 0.6) / 0.4) : 1);

    const named = (...names: string[]) => model.animations.find((a) => names.includes(a.name));
    if (dead) animated.play(named("TurnOff") ?? named("Hit"), true);
    else if (enemy.windup >= 0) animated.play(named("Attack"));
    else if (enemy.moving) animated.play(named("Run") ?? named("Walk", "Idle"));
    else animated.play(named("Idle"));
    animated.update(delta);
  });

  return (
    <group ref={ref}>
      <primitive object={animated.object} />
    </group>
  );
}

export function Enemies({ models }: { models: Record<EnemyKind, GLTF> }): JSX.Element {
  const enemies = useGame((s) => s.enemies);
  const bolts = useRef<(Mesh | null)[]>([]);

  useFrame(() => {
    const live = getSolo()?.bolts ?? [];
    bolts.current.forEach((mesh, i) => {
      if (!mesh) return;
      const bolt = live[i];
      mesh.visible = bolt !== undefined;
      if (bolt) mesh.position.set(...bolt.position);
    });
  });

  return (
    <>
      {enemies.map((e) => (
        <EnemyView key={e.id} id={e.id} kind={e.kind} model={models[e.kind]} />
      ))}
      {Array.from({ length: BOLT_POOL }, (_, i) => (
        <mesh key={i} ref={(mesh) => void (bolts.current[i] = mesh)} visible={false}>
          <icosahedronGeometry args={[0.14, 0]} />
          <meshBasicMaterial color="#ffb13d" />
        </mesh>
      ))}
    </>
  );
}

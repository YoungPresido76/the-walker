import { useFrame } from "@react-three/fiber";
import { useRef, type JSX } from "react";
import { Vector3, type Mesh, type MeshBasicMaterial } from "three";
import { BOLT_SPEED } from "../game/config";
import { getGame, getSolo } from "../game/controller";

const TRACER_POOL = 40;
const BOLT_POOL = 24;
const from = new Vector3();
const to = new Vector3();
const head = new Vector3();
const tail = new Vector3();

/** Travelling bolts from gun tips, their impacts and the robots' shots. */
export function Effects(): JSX.Element {
  const beams = useRef<(Mesh | null)[]>([]);
  const sparks = useRef<(Mesh | null)[]>([]);
  const bolts = useRef<(Mesh | null)[]>([]);

  useFrame(() => {
    const game = getGame();
    for (let i = 0; i < TRACER_POOL; i += 1) {
      const beam = beams.current[i];
      const spark = sparks.current[i];
      if (!beam || !spark) continue;
      const tracer = game?.tracers[i];
      beam.visible = false;
      spark.visible = false;
      if (!game || !tracer) continue;
      from.set(...tracer.from);
      to.set(...tracer.to);
      const length = Math.max(0.01, from.distanceTo(to));
      const travelled = (game.time - tracer.born) * BOLT_SPEED;
      const front = Math.min(length, travelled + 0.6);
      const back = Math.max(0, front - 1.8);
      if (travelled < length) {
        head.copy(from).lerp(to, front / length);
        tail.copy(from).lerp(to, back / length);
        beam.visible = true;
        beam.position.copy(head).add(tail).multiplyScalar(0.5);
        beam.scale.z = Math.max(0.05, head.distanceTo(tail));
        beam.lookAt(to);
        (beam.material as MeshBasicMaterial).color.set(tracer.color);
      }
      if (front >= length) {
        spark.visible = true;
        spark.position.copy(to);
        spark.rotation.set(game.time * 9, game.time * 7, 0);
        (spark.material as MeshBasicMaterial).color.set(tracer.color);
      }
    }
    const enemyShots = getSolo()?.bolts ?? [];
    bolts.current.forEach((mesh, i) => {
      if (!mesh) return;
      const bolt = enemyShots[i];
      mesh.visible = bolt !== undefined;
      if (bolt) mesh.position.set(...bolt.position);
    });
  });

  return (
    <>
      {Array.from({ length: TRACER_POOL }, (_, i) => (
        <group key={i}>
          <mesh ref={(mesh) => void (beams.current[i] = mesh)} visible={false}>
            <boxGeometry args={[0.04, 0.04, 1]} />
            <meshBasicMaterial />
          </mesh>
          <mesh ref={(mesh) => void (sparks.current[i] = mesh)} visible={false}>
            <octahedronGeometry args={[0.18]} />
            <meshBasicMaterial />
          </mesh>
        </group>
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

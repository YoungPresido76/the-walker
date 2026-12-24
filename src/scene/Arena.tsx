import { useLoader } from "@react-three/fiber";
import { useLayoutEffect, useRef, type JSX } from "react";
import { InstancedMesh, Mesh, Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { ARENA_HALF, type Arena as ArenaData, type Wall } from "../game/arena";

const BASE = `${import.meta.env.BASE_URL}assets/kaykit/`;
const INNER_URL = `${BASE}barrier_4x1x4_blue.gltf`;
const OUTER_URL = `${BASE}barrier_4x1x4_red.gltf`;
const SIZE = ARENA_HALF * 2;

/** Draws every wall of one kind in a single draw call. */
function Walls({ url, walls }: { url: string; walls: Wall[] }): JSX.Element | null {
  const gltf = useLoader(GLTFLoader, url);
  const ref = useRef<InstancedMesh>(null);
  let source: Mesh | undefined;
  gltf.scene.traverse((child) => {
    if (!source && child instanceof Mesh) source = child;
  });

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const dummy = new Object3D();
    walls.forEach((wall, i) => {
      dummy.position.set(wall.x, 0, wall.z);
      dummy.rotation.set(0, wall.alongX ? 0 : Math.PI / 2, 0);
      // A hair shorter in one direction stops flickering where walls cross.
      dummy.scale.set(1, wall.alongX ? 1 : 0.995, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [walls]);

  if (!source) return null;
  return <instancedMesh key={walls.length} ref={ref} args={[source.geometry, source.material, walls.length]} />;
}

export function Arena({ arena }: { arena: ArenaData }): JSX.Element {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[SIZE, SIZE]} />
        <meshStandardMaterial color="#121a33" roughness={0.9} />
      </mesh>
      <gridHelper args={[SIZE, 18, "#2f6bff", "#223a70"]} position={[0, 0.01, 0]} />
      <Walls url={INNER_URL} walls={arena.walls.filter((w) => !w.outer)} />
      <Walls url={OUTER_URL} walls={arena.walls.filter((w) => w.outer)} />
    </group>
  );
}

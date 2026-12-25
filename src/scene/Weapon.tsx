import { useFrame } from "@react-three/fiber";
import { useRef, type JSX } from "react";
import type { Group, Mesh } from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { getGame } from "../game/controller";

const RECOIL_SECONDS = 0.14;

/** First-person blaster. Kept small and close so it never pokes through walls. */
export function Weapon({ model, color }: { model: GLTF; color: string }): JSX.Element {
  const rig = useRef<Group>(null);
  const gun = useRef<Group>(null);
  const flash = useRef<Mesh>(null);

  useFrame(({ camera }) => {
    const game = getGame();
    if (!game || !rig.current || !gun.current || !flash.current) return;
    rig.current.position.copy(camera.position);
    rig.current.quaternion.copy(camera.quaternion);
    const since = game.lastShot < 0 ? Infinity : game.time - game.lastShot;
    const kick = Math.max(0, 1 - since / RECOIL_SECONDS);
    gun.current.position.set(0.11, -0.11, -0.23 + kick * 0.04);
    gun.current.rotation.set(kick * 0.14, 0.04, 0);
    flash.current.visible = since < 0.06;
    flash.current.rotation.z = game.time * 40;
  });

  return (
    <group ref={rig}>
      <group ref={gun}>
        <primitive object={model.scene} scale={0.24} />
        <mesh ref={flash} position={[0, 0.012, -0.135]} visible={false}>
          <octahedronGeometry args={[0.03]} />
          <meshBasicMaterial color={color} />
        </mesh>
      </group>
    </group>
  );
}

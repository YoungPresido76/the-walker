import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type JSX } from "react";
import type { Group, Mesh } from "three";
import { getGame } from "../game/controller";
import { VIEW_GUN, viewGunZ } from "../game/gun";
import type { GunId } from "../game/types";
import { GUNS } from "../game/config";
import type { Models } from "./models";

const RECOIL_SECONDS = 0.14;

/** First-person blaster with recoil, muzzle flash and reload motion. */
export function Weapon({ models, gun, color }: { models: Models; gun: GunId; color: string }): JSX.Element {
  const spec = GUNS[gun];
  const object = useMemo(() => models.guns[gun].clone(), [models, gun]);
  const rig = useRef<Group>(null);
  const body = useRef<Group>(null);
  const flash = useRef<Mesh>(null);

  // Runs after the game loop has moved the camera, so the gun never lags behind.
  useFrame(({ camera }) => {
    const game = getGame();
    if (!game || !rig.current || !body.current || !flash.current) return;
    rig.current.position.copy(camera.position);
    rig.current.quaternion.copy(camera.quaternion);
    const since = game.lastShot < 0 ? Infinity : game.time - game.lastShot;
    const kick = Math.max(0, 1 - since / RECOIL_SECONDS);
    const left = game.gun.reloadLeft;
    const dip = left > 0 ? Math.sin((1 - left / game.gun.spec.reload) * Math.PI) : 0;
    body.current.position.set(VIEW_GUN.x, VIEW_GUN.y - dip * 0.09, viewGunZ(spec) + kick * 0.03);
    body.current.rotation.set(kick * 0.1 - dip * 0.7, 0, dip * 0.5);
    flash.current.visible = since < 0.05;
    flash.current.rotation.z = game.time * 40;
  });

  return (
    <group ref={rig}>
      <group ref={body}>
        <primitive object={object} scale={spec.scale} />
        <mesh ref={flash} position={[0, spec.muzzleY * spec.scale, spec.muzzleZ * spec.scale - 0.02]} visible={false}>
          <octahedronGeometry args={[0.028]} />
          <meshBasicMaterial color={color} />
        </mesh>
      </group>
    </group>
  );
}

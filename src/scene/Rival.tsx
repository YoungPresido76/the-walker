import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, type JSX } from "react";
import { Mesh, MeshStandardMaterial, type Group } from "three";
import { getSession } from "../game/controller";
import { useGame } from "../game/store";
import type { RivalModel } from "./models";
import { useAnimatedClone } from "./useAnimatedClone";

/** The other player: an animated cyborg about 1.8 units tall. */
export function Rival({ rival }: { rival: RivalModel }): JSX.Element {
  const ref = useRef<Group>(null);
  const last = useRef({ x: 0, z: 0, movedAt: 0 });
  const animated = useAnimatedClone(rival.model.scene);

  useEffect(() => {
    const material = new MeshStandardMaterial({ map: rival.skin, roughness: 0.7 });
    animated.object.traverse((child) => {
      if (child instanceof Mesh) child.material = material;
    });
    return () => material.dispose();
  }, [animated, rival.skin]);

  useFrame((_, delta) => {
    const session = getSession();
    const group = ref.current;
    if (!session || !group) return;
    const { remote, time } = session;
    group.position.set(remote.x, 0, remote.z);
    // The model faces +Z while the camera looks down -Z.
    group.rotation.y = remote.yaw + Math.PI;

    if (Math.hypot(remote.x - last.current.x, remote.z - last.current.z) > delta) last.current.movedAt = time;
    last.current.x = remote.x;
    last.current.z = remote.z;

    const { hp, me } = useGame.getState();
    const { clips } = rival;
    if (hp[me === 0 ? 1 : 0] <= 0) animated.play(clips.death, true);
    else if (session.remoteShot >= 0 && time - session.remoteShot < 0.25) animated.play(clips.shoot);
    else if (time - last.current.movedAt < 0.15) animated.play(clips.run);
    else animated.play(clips.idle);
    animated.update(delta);
  });

  return (
    <group ref={ref}>
      <primitive object={animated.object} scale={0.48} />
    </group>
  );
}

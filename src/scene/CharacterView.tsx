import { useCallback, useEffect, useMemo, type JSX, type Ref } from "react";
import { Mesh, MeshStandardMaterial, Quaternion, Vector3, type Group, type Object3D } from "three";
import { GUNS } from "../game/config";
import type { GunId } from "../game/types";
import type { CharacterModel, Models } from "./models";
import { useAnimatedClone, type AnimatedClone } from "./useAnimatedClone";

/** A skinned character model with its own material and animation. */
export function useCharacter(model: CharacterModel): AnimatedClone {
  const animated = useAnimatedClone(model.scene);
  useEffect(() => {
    const material = new MeshStandardMaterial({ map: model.skin, roughness: 0.7 });
    animated.object.traverse((child) => {
      if (child instanceof Mesh) child.material = material;
    });
    return () => material.dispose();
  }, [animated, model.skin]);
  return animated;
}

/** Directions in the character's own space. It faces +Z and its right is -X. */
const UPPER_ARM = new Vector3(-0.05, -0.45, 1).normalize();
const FOREARM = new Vector3(0.05, 0, 1).normalize();

const start = new Vector3();
const end = new Vector3();
const wanted = new Vector3();
const turn = new Quaternion();
const facing = new Quaternion();
const world = new Quaternion();

/** Rotates a bone so that the segment towards its child points along `direction`. */
function pointBone(bone: Object3D, child: Object3D, direction: Vector3): void {
  bone.getWorldPosition(start);
  child.getWorldPosition(end);
  turn.setFromUnitVectors(end.sub(start).normalize(), direction);
  bone.getWorldQuaternion(world).premultiply(turn);
  bone.parent?.getWorldQuaternion(turn);
  bone.quaternion.copy(turn.invert().multiply(world));
  bone.updateWorldMatrix(false, true);
}

/**
 * Raises the gun arm over whatever animation is playing and puts the gun in the hand.
 * Call it after the animation has been updated.
 */
export function useAimPose(object: Object3D, gun: GunId): (root: Group, held: Group | null) => void {
  const bones = useMemo(
    () => ({
      arm: object.getObjectByName("RightArm"),
      forearm: object.getObjectByName("RightForeArm"),
      hand: object.getObjectByName("RightHand"),
    }),
    [object],
  );

  return useCallback(
    (root: Group, held: Group | null) => {
      const { arm, forearm, hand } = bones;
      if (!arm || !forearm || !hand || !held) return;
      root.updateWorldMatrix(true, true);
      root.getWorldQuaternion(facing);
      pointBone(arm, forearm, wanted.copy(UPPER_ARM).applyQuaternion(facing));
      pointBone(forearm, hand, wanted.copy(FOREARM).applyQuaternion(facing));
      root.worldToLocal(hand.getWorldPosition(held.position));
      const spec = GUNS[gun];
      held.position.y += 0.07;
      held.position.z += 0.12 + spec.centreZ * spec.scale * 2.2;
    },
    [bones, gun],
  );
}

/** The gun a character carries, positioned each frame by useAimPose. */
export function HeldGun({ models, gun, ref }: { models: Models; gun: GunId; ref: Ref<Group> }): JSX.Element {
  const object = useMemo(() => models.guns[gun].clone(), [models, gun]);
  return (
    <group ref={ref} rotation={[0, Math.PI, 0]}>
      <primitive object={object} scale={GUNS[gun].scale * 2.2} />
    </group>
  );
}

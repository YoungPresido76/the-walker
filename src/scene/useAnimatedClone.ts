import { useEffect, useMemo, useRef } from "react";
import { AnimationMixer, LoopOnce, LoopRepeat, Mesh, type AnimationAction, type AnimationClip, type Object3D } from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

export interface AnimatedClone {
  object: Object3D;
  play(clip: AnimationClip | undefined, once?: boolean): void;
  update(dt: number): void;
}

/** An independent copy of a skinned model with its own animation state. */
export function useAnimatedClone(source: Object3D): AnimatedClone {
  const current = useRef<AnimationAction | null>(null);
  const animated = useMemo(() => {
    const object = clone(source);
    object.traverse((child) => {
      // Skinned bounds lag behind the animation, so culling would hide limbs.
      if (child instanceof Mesh) child.frustumCulled = false;
    });
    const mixer = new AnimationMixer(object);
    current.current = null;
    return {
      object,
      mixer,
      play(clip: AnimationClip | undefined, once = false): void {
        if (!clip) return;
        const next = mixer.clipAction(clip);
        if (next === current.current) return;
        current.current?.fadeOut(0.12);
        next.reset().setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity);
        next.clampWhenFinished = once;
        next.fadeIn(0.12).play();
        current.current = next;
      },
      update(dt: number): void {
        mixer.update(dt);
      },
    };
  }, [source]);

  useEffect(() => () => void animated.mixer.stopAllAction(), [animated]);
  return animated;
}

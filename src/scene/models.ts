import { useLoader } from "@react-three/fiber";
import { useMemo } from "react";
import { SRGBColorSpace, TextureLoader, type AnimationClip, type Texture } from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { EnemyKind } from "../game/types";

const BASE = `${import.meta.env.BASE_URL}assets/`;
const URLS = [
  "blaster/blaster-d.glb",
  "enemies/Enemy_EyeDrone.gltf",
  "enemies/Enemy_QuadShell.gltf",
  "enemies/Enemy_Trilobite.gltf",
  "characters/character-medium.glb",
  "characters/idle.glb",
  "characters/run.glb",
  "characters/shoot.glb",
  "characters/death.glb",
].map((path) => BASE + path);

export interface RivalModel {
  model: GLTF;
  skin: Texture;
  clips: Record<"idle" | "run" | "shoot" | "death", AnimationClip | undefined>;
}

export interface Models {
  blaster: GLTF;
  enemies: Record<EnemyKind, GLTF>;
  rival: RivalModel;
}

/** Loads everything up front so nothing pops in during a fight. */
export function useModels(): Models {
  const loaded = useLoader(GLTFLoader, URLS);
  const skin = useLoader(TextureLoader, `${BASE}characters/cyborg.png`);

  return useMemo(() => {
    const [blaster, drone, walker, heavy, body, idle, run, shoot, death] = loaded as unknown as [
      GLTF, GLTF, GLTF, GLTF, GLTF, GLTF, GLTF, GLTF, GLTF,
    ];
    skin.flipY = false;
    skin.colorSpace = SRGBColorSpace;
    // Each animation file also carries a reference pose, which is skipped.
    const clip = (file: GLTF): AnimationClip | undefined =>
      file.animations.find((a) => !a.name.includes("Targeting"));
    return {
      blaster,
      enemies: { drone, walker, heavy },
      rival: { model: body, skin, clips: { idle: clip(idle), run: clip(run), shoot: clip(shoot), death: clip(death) } },
    };
  }, [loaded, skin]);
}

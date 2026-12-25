import { useLoader } from "@react-three/fiber";
import { useMemo } from "react";
import { Box3, SRGBColorSpace, TextureLoader, Vector3, type AnimationClip, type Object3D, type Texture } from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { CHARACTERS, GUNS, keysOf } from "../game/config";
import type { CharacterId, EnemyKind, GunId } from "../game/types";

const BASE = `${import.meta.env.BASE_URL}assets/`;
const CHARACTER_IDS = keysOf(CHARACTERS);
const GUN_IDS = keysOf(GUNS);
const ENEMY_FILES: Record<EnemyKind, string> = {
  drone: "enemies/Enemy_EyeDrone.gltf",
  walker: "enemies/Enemy_QuadShell.gltf",
  heavy: "enemies/Enemy_Trilobite.gltf",
};
const ENEMY_IDS = keysOf(ENEMY_FILES);
const BODIES = ["medium", "large", "small", "feminine"] as const;
const CLIPS = ["idle", "run", "shoot", "death"] as const;

export type ClipName = (typeof CLIPS)[number];
export type Clips = Record<ClipName, AnimationClip | undefined>;

export interface CharacterModel {
  scene: Object3D;
  skin: Texture;
  scale: number;
}

export interface Models {
  guns: Record<GunId, Object3D>;
  enemies: Record<EnemyKind, GLTF>;
  characters: Record<CharacterId, CharacterModel>;
  clips: Clips;
}

const URLS = [
  ...GUN_IDS.map((id) => `blaster/${GUNS[id].file}.glb`),
  ...ENEMY_IDS.map((id) => ENEMY_FILES[id]),
  ...BODIES.map((body) => `characters/character-${body}.glb`),
  ...CLIPS.map((clip) => `characters/${clip}.glb`),
].map((path) => BASE + path);

const SKINS = CHARACTER_IDS.map((id) => `${BASE}characters/${CHARACTERS[id].skin}.png`);

/** Loads everything up front so nothing pops in during a fight. */
export function useModels(): Models {
  const files = useLoader(GLTFLoader, URLS) as unknown as GLTF[];
  const skins = useLoader(TextureLoader, SKINS) as unknown as Texture[];

  return useMemo(() => {
    let at = 0;
    const take = (): GLTF => files[at++] as GLTF;
    const guns = Object.fromEntries(GUN_IDS.map((id) => [id, take().scene])) as unknown as Record<GunId, Object3D>;
    const enemies = Object.fromEntries(ENEMY_IDS.map((id) => [id, take()])) as unknown as Record<EnemyKind, GLTF>;
    const bodies = new Map(BODIES.map((body) => [body, take().scene]));
    const clips = Object.fromEntries(
      // Each animation file also carries a reference pose, which is skipped.
      CLIPS.map((name) => [name, take().animations.find((a) => !a.name.includes("Targeting"))]),
    ) as unknown as Clips;
    const characters = Object.fromEntries(
      CHARACTER_IDS.map((id, i) => {
        const scene = bodies.get(CHARACTERS[id].body) as Object3D;
        const skin = skins[i] as Texture;
        skin.flipY = false;
        skin.colorSpace = SRGBColorSpace;
        const height = new Box3().setFromObject(scene).getSize(new Vector3()).y;
        return [id, { scene, skin, scale: height > 0 ? 1.8 / height : 1 }];
      }),
    ) as unknown as Record<CharacterId, CharacterModel>;
    return { guns, enemies, characters, clips };
  }, [files, skins]);
}

import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, useMemo, useRef, type JSX } from "react";
import type { Group } from "three";
import { buildArena } from "../game/arena";
import { TEAM_COLORS } from "../game/config";
import { useGame } from "../game/store";
import { Arena } from "./Arena";
import { HeldGun, useAimPose, useCharacter } from "./CharacterView";
import { useModels, type Models } from "./models";

/** A slow flight over the selected maze. */
function Flyover(): JSX.Element {
  const map = useGame((s) => s.map);
  const arena = useMemo(() => buildArena(map, 2026), [map]);
  useFrame(({ camera, clock }) => {
    const angle = clock.elapsedTime * 0.07;
    camera.position.set(Math.cos(angle) * 24, 17, Math.sin(angle) * 24);
    camera.lookAt(0, 0, 0);
  });
  return <Arena arena={arena} />;
}

function Hero({ models }: { models: Models }): JSX.Element {
  const character = useGame((s) => s.character);
  const gun = useGame((s) => s.gun);
  const ref = useRef<Group>(null);
  const animated = useCharacter(models.characters[character]);
  const held = useRef<Group>(null);
  const aim = useAimPose(animated.object, gun);

  useFrame(({ camera, clock, size }, delta) => {
    camera.position.set(0, 1.35, 3.6);
    // Aim right of the hero so it sits in the left part of the screen.
    camera.lookAt(size.width > size.height ? 1.3 : 0, 0.95, 0);
    if (ref.current) ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.6) * 0.8;
    animated.play(models.clips.idle);
    animated.update(delta);
    if (ref.current) aim(ref.current, held.current);
  });

  return (
    <>
      <color attach="background" args={["#0a0f22"]} />
      <group ref={ref}>
        <primitive object={animated.object} scale={models.characters[character].scale} />
        <HeldGun ref={held} models={models} gun={gun} />
      </group>
      <mesh position={[0, -0.06, 0]}>
        <cylinderGeometry args={[0.9, 1.05, 0.12, 6]} />
        <meshStandardMaterial color="#1c2a55" flatShading />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.72, 0.8, 6]} />
        <meshBasicMaterial color={TEAM_COLORS[0]} />
      </mesh>
    </>
  );
}

function Content(): JSX.Element {
  const preview = useGame((s) => s.screen === "loadout");
  // Loading here means the models are already cached when a match starts.
  const models = useModels();
  return preview ? <Hero models={models} /> : <Flyover />;
}

export function MenuScene(): JSX.Element {
  return (
    <Canvas camera={{ fov: 50, near: 0.1, far: 160 }} dpr={[1, 1.5]}>
      <hemisphereLight args={["#d6e4ff", "#35254f", 2.1]} />
      <directionalLight position={[4, 8, 6]} intensity={1.8} />
      <Suspense fallback={null}>
        <Content />
      </Suspense>
    </Canvas>
  );
}

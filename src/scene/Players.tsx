import { useFrame } from "@react-three/fiber";
import { useRef, type JSX } from "react";
import type { Group } from "three";
import { TEAM_COLORS } from "../game/config";
import { getVersus } from "../game/controller";
import { useGame } from "../game/store";
import type { PlayerState } from "../game/types";
import { HeldGun, useAimPose, useCharacter } from "./CharacterView";
import type { Models } from "./models";

function PlayerView({ player, models }: { player: PlayerState; models: Models }): JSX.Element {
  const ref = useRef<Group>(null);
  const animated = useCharacter(models.characters[player.character]);
  const held = useRef<Group>(null);
  const aim = useAimPose(animated.object, player.gun);
  const color = TEAM_COLORS[player.team % TEAM_COLORS.length];

  useFrame((_, delta) => {
    const game = getVersus();
    const actor = game?.actors.find((a) => a.id === player.id);
    const group = ref.current;
    if (!game || !actor || !group) return;
    group.position.set(actor.view.x, 0, actor.view.z);
    // Characters face +Z while the camera looks down -Z.
    group.rotation.y = actor.view.yaw + Math.PI;

    const { clips } = models;
    if (actor.hp <= 0) animated.play(clips.death, true);
    else if (game.time - actor.movedAt < 0.15) animated.play(clips.run);
    else if (actor.lastShotAt >= 0 && game.time - actor.lastShotAt < 0.3) animated.play(clips.shoot);
    else animated.play(clips.idle);
    animated.update(delta);
    if (held.current) held.current.visible = actor.hp > 0;
    if (actor.hp > 0) aim(group, held.current);
  });

  return (
    <group ref={ref}>
      <primitive object={animated.object} scale={models.characters[player.character].scale} />
      <HeldGun ref={held} models={models} gun={player.gun} />
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.5, 0.64, 24]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh position={[0, 2.25, 0]}>
        <octahedronGeometry args={[0.12]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
}

export function Players({ models }: { models: Models }): JSX.Element {
  const board = useGame((s) => s.board);
  const myId = useGame((s) => s.myId);
  return (
    <>
      {board
        .filter((p) => p.id !== myId)
        .map((p) => (
          <PlayerView key={p.id} player={p} models={models} />
        ))}
    </>
  );
}

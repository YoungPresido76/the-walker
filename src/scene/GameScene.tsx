import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, type JSX } from "react";
import { buildArena } from "../game/arena";
import { EYE_HEIGHT, TEAM_COLORS } from "../game/config";
import { getGame } from "../game/controller";
import { useGame } from "../game/store";
import { isPaused } from "../platform";
import { Arena } from "./Arena";
import { Effects } from "./Effects";
import { Enemies } from "./Enemies";
import { useModels } from "./models";
import { Players } from "./Players";
import { Weapon } from "./Weapon";

/** Negative priority: the simulation and camera update before anything is drawn. */
function GameLoop(): null {
  useFrame(({ camera }, delta) => {
    const game = getGame();
    if (!game) return;
    // A live match cannot pause, but AI mode waits until you are ready.
    if (!(useGame.getState().mode === "solo" && isPaused())) game.step(Math.min(delta, 0.05));
    const { pose } = game;
    camera.position.set(pose.x, EYE_HEIGHT, pose.z);
    camera.rotation.set(pose.pitch, pose.yaw, 0, "YXZ");
  }, -1);
  return null;
}

function World(): JSX.Element {
  const mode = useGame((s) => s.mode);
  const map = useGame((s) => s.map);
  const seed = useGame((s) => s.seed);
  const myId = useGame((s) => s.myId);
  const board = useGame((s) => s.board);
  const loadoutGun = useGame((s) => s.gun);
  const arena = useMemo(() => buildArena(map, seed), [map, seed]);
  const models = useModels();
  const me = mode === "solo" ? undefined : board.find((p) => p.id === myId);

  useEffect(() => {
    useGame.setState({ ready: true });
    return () => useGame.setState({ ready: false });
  }, []);

  return (
    <>
      <GameLoop />
      <Arena arena={arena} />
      {mode === "solo" ? <Enemies models={models.enemies} /> : <Players models={models} />}
      <Effects />
      <Weapon models={models} gun={me?.gun ?? loadoutGun} color={TEAM_COLORS[(me?.team ?? 0) % TEAM_COLORS.length] as string} />
    </>
  );
}

export function GameScene(): JSX.Element {
  return (
    <Canvas camera={{ fov: 75, near: 0.05, far: 160 }} dpr={[1, 1.5]}>
      <color attach="background" args={["#070a18"]} />
      <hemisphereLight args={["#d6e4ff", "#35254f", 2.1]} />
      <directionalLight position={[10, 18, 6]} intensity={1.8} />
      <Suspense fallback={null}>
        <World />
      </Suspense>
    </Canvas>
  );
}

import type { JSX } from "react";
import { BOXES, type Box } from "../game/arena";
import { ARENA_HALF } from "../game/constants";

const SIZE = ARENA_HALF * 2;
const WALLS: Box[] = [
  { x: 0, z: -ARENA_HALF - 0.5, w: SIZE + 2, d: 1, h: 4 },
  { x: 0, z: ARENA_HALF + 0.5, w: SIZE + 2, d: 1, h: 4 },
  { x: -ARENA_HALF - 0.5, z: 0, w: 1, d: SIZE, h: 4 },
  { x: ARENA_HALF + 0.5, z: 0, w: 1, d: SIZE, h: 4 },
];

function Block({ box, color, trim }: { box: Box; color: string; trim: string }): JSX.Element {
  return (
    <group position={[box.x, 0, box.z]}>
      <mesh position={[0, box.h / 2, 0]}>
        <boxGeometry args={[box.w, box.h, box.d]} />
        <meshStandardMaterial color={color} flatShading roughness={0.7} metalness={0.4} />
      </mesh>
      <mesh position={[0, box.h + 0.05, 0]}>
        <boxGeometry args={[box.w + 0.08, 0.1, box.d + 0.08]} />
        <meshBasicMaterial color={trim} />
      </mesh>
    </group>
  );
}

export function Arena(): JSX.Element {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[SIZE, SIZE]} />
        <meshStandardMaterial color="#121a33" roughness={0.9} />
      </mesh>
      <gridHelper args={[SIZE, 20, "#2f6bff", "#223a70"]} position={[0, 0.01, 0]} />
      {WALLS.map((box, i) => (
        <Block key={`wall-${i}`} box={box} color="#18213f" trim="#7b5cff" />
      ))}
      {BOXES.map((box, i) => (
        <Block key={`cover-${i}`} box={box} color="#2b3a66" trim="#38e8ff" />
      ))}
      {[-28, 28].flatMap((x) =>
        [-28, 0, 28].map((z) => (
          <mesh key={`${x}:${z}`} position={[x, 6, z]} rotation={[0, x + z, 0]}>
            <coneGeometry args={[3, 14, 5]} />
            <meshStandardMaterial color="#1b2450" emissive="#1c1450" flatShading />
          </mesh>
        )),
      )}
    </group>
  );
}

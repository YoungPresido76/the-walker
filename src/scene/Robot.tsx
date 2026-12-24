import { forwardRef, type JSX } from "react";
import type { Group } from "three";

/** Low-poly opponent, about 1.8 units tall, facing -Z. */
export const Robot = forwardRef<Group, { color: string }>(function Robot({ color }, ref): JSX.Element {
  const armor = <meshStandardMaterial color="#c7d2f0" flatShading metalness={0.5} roughness={0.4} />;
  return (
    <group ref={ref}>
      {[-0.2, 0.2].map((x) => (
        <mesh key={x} position={[x, 0.4, 0]}>
          <boxGeometry args={[0.24, 0.8, 0.3]} />
          {armor}
        </mesh>
      ))}
      <mesh position={[0, 1.12, 0]}>
        <cylinderGeometry args={[0.42, 0.28, 0.68, 6]} />
        {armor}
      </mesh>
      <mesh position={[0, 1.2, -0.34]}>
        <octahedronGeometry args={[0.13]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh position={[0, 1.63, 0]}>
        <icosahedronGeometry args={[0.2, 0]} />
        {armor}
      </mesh>
      <mesh position={[0, 1.65, -0.17]}>
        <boxGeometry args={[0.26, 0.07, 0.06]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh position={[0.4, 1.12, -0.28]}>
        <boxGeometry args={[0.14, 0.16, 0.7]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} flatShading />
      </mesh>
    </group>
  );
});

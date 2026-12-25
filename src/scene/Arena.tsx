import { useLoader } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type JSX } from "react";
import { CanvasTexture, InstancedMesh, Mesh, Object3D, RepeatWrapping, SRGBColorSpace } from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { CELL, WALL_HEIGHT, type Arena as ArenaData, type Wall } from "../game/arena";
import { MAPS } from "../game/config";
import { random } from "../game/maze";

const BASE = `${import.meta.env.BASE_URL}assets/`;
const PROP_URLS = [`${BASE}props/Prop_Crate.gltf`, `${BASE}props/Prop_Barrel1.gltf`];

function placeWalls(mesh: InstancedMesh | null, walls: Wall[], y: number): void {
  if (!mesh) return;
  const dummy = new Object3D();
  walls.forEach((wall, i) => {
    dummy.position.set(wall.x, y, wall.z);
    dummy.rotation.set(0, wall.alongX ? 0 : Math.PI / 2, 0);
    // A hair shorter in one direction stops flickering where walls cross.
    dummy.scale.set(1, wall.alongX ? 1 : 0.995, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

/** Every wall in one draw call, topped with a glowing strip. */
function Walls({ url, walls, glow }: { url: string; walls: Wall[]; glow: string }): JSX.Element | null {
  const gltf = useLoader(GLTFLoader, url) as unknown as GLTF;
  const blocks = useRef<InstancedMesh>(null);
  const strips = useRef<InstancedMesh>(null);
  const source = useMemo(() => {
    let found: Mesh | null = null;
    gltf.scene.traverse((child) => {
      if (!found && child instanceof Mesh) found = child;
    });
    return found as Mesh | null;
  }, [gltf]);

  useLayoutEffect(() => {
    placeWalls(blocks.current, walls, 0);
    placeWalls(strips.current, walls, WALL_HEIGHT + 0.04);
  }, [walls, source]);

  if (!source) return null;
  return (
    <>
      <instancedMesh key={`b${walls.length}`} ref={blocks} args={[source.geometry, source.material, walls.length]} />
      <instancedMesh key={`s${walls.length}`} ref={strips} args={[undefined, undefined, walls.length]}>
        <boxGeometry args={[CELL, 0.08, 0.3]} />
        <meshBasicMaterial color={glow} />
      </instancedMesh>
    </>
  );
}

function useFloorTexture(fill: string, line: string, cells: number): CanvasTexture {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext("2d");
    if (context) {
      context.fillStyle = fill;
      context.fillRect(0, 0, 256, 256);
      context.strokeStyle = line;
      context.globalAlpha = 0.55;
      context.lineWidth = 6;
      context.strokeRect(0, 0, 256, 256);
      context.globalAlpha = 0.18;
      context.lineWidth = 3;
      context.strokeRect(36, 36, 184, 184);
      context.beginPath();
      context.moveTo(128, 0);
      context.lineTo(128, 256);
      context.moveTo(0, 128);
      context.lineTo(256, 128);
      context.stroke();
    }
    const result = new CanvasTexture(canvas);
    result.wrapS = RepeatWrapping;
    result.wrapT = RepeatWrapping;
    result.repeat.set(cells, cells);
    result.colorSpace = SRGBColorSpace;
    result.anisotropy = 4;
    return result;
  }, [fill, line, cells]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

function Sky({ half, glow }: { half: number; glow: string }): JSX.Element {
  const stars = useMemo(() => {
    const next = random(7);
    const points = new Float32Array(600 * 3);
    for (let i = 0; i < 600; i += 1) {
      const angle = next() * Math.PI * 2;
      const radius = 40 + next() * 40;
      points.set([Math.cos(angle) * radius, 8 + next() * 45, Math.sin(angle) * radius], i * 3);
    }
    return points;
  }, []);
  return (
    <group>
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[stars, 3]} />
        </bufferGeometry>
        <pointsMaterial color="#cfe6ff" size={0.35} fog={false} />
      </points>
      {Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * Math.PI * 2;
        const radius = half + 12 + (i % 3) * 4;
        return (
          <mesh key={i} position={[Math.cos(angle) * radius, 7, Math.sin(angle) * radius]} rotation={[0, angle, 0]}>
            <coneGeometry args={[3 + (i % 2) * 2, 16 + (i % 4) * 4, 5]} />
            <meshStandardMaterial color="#1b2450" emissive={glow} emissiveIntensity={0.12} flatShading />
          </mesh>
        );
      })}
      {/* A floating landmark that shows where the middle of the maze is. */}
      <group position={[0, 11, 0]}>
        <mesh>
          <octahedronGeometry args={[1.4]} />
          <meshBasicMaterial color={glow} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.6, 0.08, 6, 32]} />
          <meshBasicMaterial color={glow} />
        </mesh>
      </group>
    </group>
  );
}

export function Arena({ arena }: { arena: ArenaData }): JSX.Element {
  const spec = MAPS[arena.map];
  const [crate, barrel] = useLoader(GLTFLoader, PROP_URLS) as unknown as [GLTF, GLTF];
  const floor = useFloorTexture(spec.floor, spec.grid, arena.maze.size);
  const size = arena.half * 2;
  const props = useMemo(
    () => arena.props.map((p) => ({ prop: p, object: (p.kind === "crate" ? crate : barrel).scene.clone() })),
    [arena, crate, barrel],
  );

  return (
    <group>
      <color attach="background" args={[spec.sky]} />
      <fog attach="fog" args={[spec.sky, 18, 85]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[size, size]} />
        <meshStandardMaterial map={floor} roughness={0.85} metalness={0.2} />
      </mesh>
      <Walls url={`${BASE}kaykit/barrier_4x1x4_${spec.wall}.gltf`} walls={arena.walls} glow={spec.glow} />
      {props.map(({ prop, object }, i) => (
        <primitive
          key={`${arena.map}-${i}`}
          object={object}
          position={[prop.x, 0, prop.z]}
          rotation={[0, prop.yaw, 0]}
          scale={prop.kind === "crate" ? 0.78 : 1}
        />
      ))}
      <Sky half={arena.half} glow={spec.glow} />
    </group>
  );
}

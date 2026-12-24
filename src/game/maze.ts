export const MAZE_SIZE = 9;
/** Share of the remaining walls removed to create loops and flanking routes. */
const LOOP_CHANCE = 0.18;

export interface Maze {
  isOpen(ax: number, az: number, bx: number, bz: number): boolean;
}

type Edge = [number, number];

/** mulberry32: both devices build the same maze from the same seed. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFrom(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  }
  return hash >>> 0;
}

const key = (a: number, b: number): string => (a < b ? `${a}:${b}` : `${b}:${a}`);

/** A connected maze with 180° symmetry, so neither side has an advantage. */
export function generateMaze(seed: number): Maze {
  const next = random(seed);
  const total = MAZE_SIZE * MAZE_SIZE;
  const parent = Array.from({ length: total }, (_, i) => i);
  const find = (i: number): number => {
    let node = i;
    while (parent[node] !== node) node = parent[node] ?? node;
    parent[i] = node;
    return node;
  };
  const join = ([a, b]: Edge): boolean => {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA === rootB) return false;
    parent[rootA] = rootB;
    return true;
  };

  const edges: Edge[] = [];
  for (let z = 0; z < MAZE_SIZE; z += 1) {
    for (let x = 0; x < MAZE_SIZE; x += 1) {
      const cell = z * MAZE_SIZE + x;
      if (x + 1 < MAZE_SIZE) edges.push([cell, cell + 1]);
      if (z + 1 < MAZE_SIZE) edges.push([cell, cell + MAZE_SIZE]);
    }
  }
  const keyed = edges.map((edge) => ({ edge, order: next() }));
  keyed.sort((a, b) => a.order - b.order);

  const open = new Set<string>();
  for (const { edge } of keyed) {
    const mirror: Edge = [total - 1 - edge[0], total - 1 - edge[1]];
    const first = join(edge);
    const second = join(mirror);
    if (first || second || next() < LOOP_CHANCE) {
      open.add(key(...edge));
      open.add(key(...mirror));
    }
  }

  const inside = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < MAZE_SIZE && z < MAZE_SIZE;
  return {
    isOpen: (ax, az, bx, bz) =>
      inside(ax, az) && inside(bx, bz) && open.has(key(az * MAZE_SIZE + ax, bz * MAZE_SIZE + bx)),
  };
}

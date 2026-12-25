/** Both devices build the same maze from the same seed. */
export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Maze {
  size: number;
  isOpen(ax: number, az: number, bx: number, bz: number): boolean;
}

type Edge = [number, number];

const key = (a: number, b: number): string => (a < b ? `${a}:${b}` : `${b}:${a}`);

/** A connected maze with 180° symmetry. `size` must be odd. */
export function generateMaze(seed: number, size: number, loops: number, plaza: number): Maze {
  const next = random(seed);
  const total = size * size;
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
  for (let z = 0; z < size; z += 1) {
    for (let x = 0; x < size; x += 1) {
      const cell = z * size + x;
      if (x + 1 < size) edges.push([cell, cell + 1]);
      if (z + 1 < size) edges.push([cell, cell + size]);
    }
  }

  const middle = (size - 1) / 2;
  const inPlaza = (cell: number): boolean =>
    plaza > 0 && Math.abs((cell % size) - middle) <= plaza && Math.abs(Math.floor(cell / size) - middle) <= plaza;

  const open = new Set<string>();
  const keyed = edges.map((edge) => ({ edge, order: next() }));
  keyed.sort((a, b) => a.order - b.order);
  // The plaza is joined first so the maze grows around it.
  keyed.sort((a, b) => Number(b.edge.every(inPlaza)) - Number(a.edge.every(inPlaza)));

  for (const { edge } of keyed) {
    const mirror: Edge = [total - 1 - edge[0], total - 1 - edge[1]];
    const first = join(edge);
    const second = join(mirror);
    if (first || second || edge.every(inPlaza) || next() < loops) {
      open.add(key(...edge));
      open.add(key(...mirror));
    }
  }

  const inside = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < size && z < size;
  return {
    size,
    isOpen: (ax, az, bx, bz) => inside(ax, az) && inside(bx, bz) && open.has(key(az * size + ax, bz * size + bx)),
  };
}

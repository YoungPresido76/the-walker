import { direction, pointAlong } from "./arena";
import { BOLT_SPEED, EYE_HEIGHT, GUNS, type GunSpec } from "./config";
import type { GunId, Pose, Tracer, Vec3 } from "./types";

/** Ammunition, fire rate and reloading for one weapon. */
export class Gun {
  readonly spec: GunSpec;
  ammo: number;
  reloadLeft = 0;
  private cooldown = 0;

  constructor(readonly id: GunId) {
    this.spec = GUNS[id];
    this.ammo = this.spec.magazine;
  }

  tick(dt: number): void {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.reloadLeft === 0) return;
    this.reloadLeft = Math.max(0, this.reloadLeft - dt);
    if (this.reloadLeft === 0) this.ammo = this.spec.magazine;
  }

  /** Returns true when a reload actually starts. */
  reload(): boolean {
    if (this.reloadLeft > 0 || this.ammo === this.spec.magazine) return false;
    this.reloadLeft = this.spec.reload;
    return true;
  }

  fire(): boolean {
    if (this.cooldown > 0 || this.reloadLeft > 0 || this.ammo === 0) return false;
    this.cooldown = this.spec.interval;
    this.ammo -= 1;
    return true;
  }

  refill(): void {
    this.ammo = this.spec.magazine;
    this.reloadLeft = 0;
  }
}

/** Aim directions for one trigger pull, including pellet spread. */
export function spreadDirections(pose: Pose, spec: GunSpec): Vec3[] {
  return Array.from({ length: spec.pellets }, () =>
    direction(pose.yaw + (Math.random() - 0.5) * spec.spread * 2, pose.pitch + (Math.random() - 0.5) * spec.spread * 2),
  );
}

/** Converts a camera-space offset (x right, y up, z back) into the world. */
export function fromEye(pose: Pose, x: number, y: number, z: number): Vec3 {
  const forward = direction(pose.yaw, pose.pitch);
  const right: Vec3 = [Math.cos(pose.yaw), 0, -Math.sin(pose.yaw)];
  const up: Vec3 = [
    Math.sin(pose.pitch) * Math.sin(pose.yaw),
    Math.cos(pose.pitch),
    Math.sin(pose.pitch) * Math.cos(pose.yaw),
  ];
  return [
    pose.x + right[0] * x + up[0] * y - forward[0] * z,
    EYE_HEIGHT + up[1] * y - forward[1] * z,
    pose.z + right[2] * x + up[2] * y - forward[2] * z,
  ];
}

/** Where the first-person gun sits, shared by the renderer and the bolts. */
export const VIEW_GUN = { x: 0.11, y: -0.11, z: -0.23 } as const;

export const viewGunZ = (spec: GunSpec): number => VIEW_GUN.z - spec.centreZ * spec.scale;

export function viewMuzzle(pose: Pose, spec: GunSpec): Vec3 {
  return fromEye(pose, VIEW_GUN.x, VIEW_GUN.y + spec.muzzleY * spec.scale, viewGunZ(spec) + spec.muzzleZ * spec.scale);
}

/** Gun tip of a character seen from outside. */
export function worldMuzzle(pose: Pose): Vec3 {
  const flat = { ...pose, pitch: 0 };
  const point = fromEye(flat, 0.28, 0, -0.75);
  return [point[0], 1.05, point[2]];
}

export function makeTracer(from: Vec3, to: Vec3, color: string, born: number): Tracer {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  return { from, to, color, born, life: length / BOLT_SPEED + 0.04 };
}

export const hitPoint = (origin: Vec3, dir: Vec3, distance: number): Vec3 => pointAlong(origin, dir, distance);

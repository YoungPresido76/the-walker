import { moveWithCollision, type Arena } from "./arena";
import { MOVE_SPEED, PITCH_LIMIT } from "./constants";
import type { InputSample } from "./input";
import type { Pose } from "./types";

export function applyInput(arena: Arena, pose: Pose, input: InputSample, dt: number, canMove: boolean): void {
  pose.yaw += input.lookYaw;
  pose.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pose.pitch + input.lookPitch));
  if (!canMove) return;
  const sin = Math.sin(pose.yaw);
  const cos = Math.cos(pose.yaw);
  const distance = MOVE_SPEED * dt;
  const next = moveWithCollision(
    arena,
    pose.x,
    pose.z,
    (input.moveX * cos - input.moveY * sin) * distance,
    (-input.moveX * sin - input.moveY * cos) * distance,
  );
  pose.x = next.x;
  pose.z = next.z;
}

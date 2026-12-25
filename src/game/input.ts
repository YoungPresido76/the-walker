import { MOUSE_SENSITIVITY, TOUCH_SENSITIVITY } from "./config";

export interface InputSample {
  moveX: number;
  moveY: number;
  lookYaw: number;
  lookPitch: number;
  firing: boolean;
  reload: boolean;
}

export class GameInput {
  private keys = new Set<string>();
  private yaw = 0;
  private pitch = 0;
  private mouseDown = false;
  private stickX = 0;
  private stickY = 0;
  private touchFire = false;
  private wantsReload = false;

  attach(): () => void {
    const onKeyDown = (e: KeyboardEvent): void => {
      this.keys.add(e.code);
      if (e.code === "KeyR") this.wantsReload = true;
      if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent): void => {
      this.keys.delete(e.code);
    };
    const onMouseMove = (e: MouseEvent): void => {
      if (!document.pointerLockElement) return;
      this.yaw -= e.movementX * MOUSE_SENSITIVITY;
      this.pitch -= e.movementY * MOUSE_SENSITIVITY;
    };
    const onMouseDown = (e: MouseEvent): void => {
      if (e.button === 0 && document.pointerLockElement) this.mouseDown = true;
    };
    const onMouseUp = (): void => {
      this.mouseDown = false;
    };
    const clear = (): void => {
      this.keys.clear();
      this.mouseDown = false;
      this.touchFire = false;
      this.stickX = 0;
      this.stickY = 0;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("blur", clear);
      clear();
    };
  }

  setStick(x: number, y: number): void {
    this.stickX = x;
    this.stickY = y;
  }

  addTouchLook(dx: number, dy: number): void {
    this.yaw -= dx * TOUCH_SENSITIVITY;
    this.pitch -= dy * TOUCH_SENSITIVITY;
  }

  setTouchFire(firing: boolean): void {
    this.touchFire = firing;
  }

  requestReload(): void {
    this.wantsReload = true;
  }

  sample(): InputSample {
    const down = (...codes: string[]): number => (codes.some((c) => this.keys.has(c)) ? 1 : 0);
    let moveX = down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft") + this.stickX;
    let moveY = down("KeyW", "ArrowUp") - down("KeyS", "ArrowDown") + this.stickY;
    const length = Math.hypot(moveX, moveY);
    if (length > 1) {
      moveX /= length;
      moveY /= length;
    }
    const sample: InputSample = {
      moveX,
      moveY,
      lookYaw: this.yaw,
      lookPitch: this.pitch,
      firing: this.mouseDown || this.touchFire || this.keys.has("Space"),
      reload: this.wantsReload,
    };
    this.yaw = 0;
    this.pitch = 0;
    this.wantsReload = false;
    return sample;
  }
}

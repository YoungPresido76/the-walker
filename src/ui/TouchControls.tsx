import { useRef, useState, type JSX, type PointerEvent } from "react";
import { getSession } from "../game/controller";

const STICK_RADIUS = 52;

export function TouchControls(): JSX.Element {
  const stickId = useRef<number | null>(null);
  const look = useRef<{ id: number; x: number; y: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const moveStick = (e: PointerEvent<HTMLDivElement>): void => {
    if (stickId.current !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    let x = e.clientX - (rect.left + rect.width / 2);
    let y = e.clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(x, y);
    if (length > STICK_RADIUS) {
      x = (x / length) * STICK_RADIUS;
      y = (y / length) * STICK_RADIUS;
    }
    setKnob({ x, y });
    getSession()?.input.setStick(x / STICK_RADIUS, -y / STICK_RADIUS);
  };

  const endStick = (e: PointerEvent<HTMLDivElement>): void => {
    if (stickId.current !== e.pointerId) return;
    stickId.current = null;
    setKnob({ x: 0, y: 0 });
    getSession()?.input.setStick(0, 0);
  };

  const moveLook = (e: PointerEvent<HTMLDivElement>): void => {
    const last = look.current;
    if (!last || last.id !== e.pointerId) return;
    getSession()?.input.addTouchLook(e.clientX - last.x, e.clientY - last.y);
    look.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };

  const endLook = (e: PointerEvent<HTMLDivElement>): void => {
    if (look.current?.id === e.pointerId) look.current = null;
  };

  return (
    <div className="absolute inset-0">
      <div
        className="absolute inset-y-0 right-0 w-1/2"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          look.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        onPointerMove={moveLook}
        onPointerUp={endLook}
        onPointerCancel={endLook}
      />
      <div
        className="absolute bottom-8 left-8 grid h-32 w-32 place-items-center rounded-full border border-cyan-300/50 bg-cyan-300/10"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          stickId.current = e.pointerId;
          moveStick(e);
        }}
        onPointerMove={moveStick}
        onPointerUp={endStick}
        onPointerCancel={endStick}
      >
        <div
          className="h-14 w-14 rounded-full bg-cyan-200/70"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>
      <button
        type="button"
        className="absolute bottom-10 right-8 h-24 w-24 rounded-full border-2 border-pink-300 bg-pink-500/30 font-bold uppercase"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          // Dragging from the fire button also aims.
          look.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
          getSession()?.input.setTouchFire(true);
        }}
        onPointerMove={moveLook}
        onPointerUp={(e) => {
          endLook(e);
          getSession()?.input.setTouchFire(false);
        }}
        onPointerCancel={(e) => {
          endLook(e);
          getSession()?.input.setTouchFire(false);
        }}
      >
        Fire
      </button>
    </div>
  );
}

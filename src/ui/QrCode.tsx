import qrcode from "qrcode-generator";
import { useMemo, type JSX } from "react";

export function QrCode({ value }: { value: string }): JSX.Element {
  const { size, path } = useMemo(() => {
    const qr = qrcode(0, "L");
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    let d = "";
    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (qr.isDark(row, col)) d += `M${col} ${row}h1v1h-1z`;
      }
    }
    return { size: count, path: d };
  }, [value]);

  return (
    <svg
      viewBox={`-4 -4 ${size + 8} ${size + 8}`}
      className="aspect-square w-full max-w-[min(20rem,70vh)] bg-white"
      shapeRendering="crispEdges"
      role="img"
      aria-label="Connection QR code"
    >
      <path d={path} fill="#000" />
    </svg>
  );
}

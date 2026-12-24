import jsQR from "jsqr";
import { useEffect, useRef, useState, type JSX } from "react";

export function QrScanner({ onCode }: { onCode: (code: string) => void }): JSX.Element {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const callback = useRef(onCode);
  callback.current = onCode;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let cancelled = false;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });

    const scan = (): void => {
      const video = videoRef.current;
      if (cancelled || !video || !context) return;
      if (video.readyState >= video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0);
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        const found = jsQR(image.data, image.width, image.height);
        if (found?.data) {
          callback.current(found.data);
          return;
        }
      }
      timer = window.setTimeout(scan, 150);
    };

    const start = async (): Promise<void> => {
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 } },
        });
        if (cancelled || !videoRef.current) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = media;
        videoRef.current.srcObject = media;
        await videoRef.current.play();
        scan();
      } catch {
        if (!cancelled) setError("Camera unavailable. Paste the code below instead.");
      }
    };
    void start();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (error) return <p className="text-center text-amber-300">{error}</p>;
  return (
    <video
      ref={videoRef}
      muted
      playsInline
      className="aspect-square w-full max-w-[min(20rem,70vh)] border border-cyan-400/60 object-cover"
    />
  );
}

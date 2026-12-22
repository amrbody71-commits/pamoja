"use client";

// Blurs every face in a photo on the device, before it is uploaded anywhere.
// Runs MediaPipe's BlazeFace detector from files bundled in /public/mediapipe.

type Detector = { detect: (img: HTMLImageElement) => { detections: { boundingBox?: { originX: number; originY: number; width: number; height: number } }[] } };

let detectorPromise: Promise<Detector> | null = null;

async function getDetector(): Promise<Detector> {
  if (!detectorPromise) {
    detectorPromise = (async () => {
      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await vision.FilesetResolver.forVisionTasks("/mediapipe/wasm");
      return (await vision.FaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: "/mediapipe/face.tflite" },
        runningMode: "IMAGE",
        minDetectionConfidence: 0.4,
      })) as unknown as Detector;
    })();
  }
  return detectorPromise;
}

function load(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

export async function blurFaces(url: string): Promise<{ url: string; faces: number }> {
  try {
    const [detector, img] = await Promise.all([getDetector(), load(url)]);
    const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * scale);
    const h = Math.round(img.naturalHeight * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, w, h);
    const { detections } = detector.detect(img);
    for (const d of detections) {
      const b = d.boundingBox;
      if (!b) continue;
      const pad = 0.35;
      const x = Math.max(0, (b.originX - b.width * pad) * scale);
      const y = Math.max(0, (b.originY - b.height * pad * 1.4) * scale);
      const bw = Math.min(w - x, b.width * (1 + pad * 2) * scale);
      const bh = Math.min(h - y, b.height * (1 + pad * 2.4) * scale);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(x + bw / 2, y + bh / 2, bw / 2, bh / 2, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.filter = `blur(${Math.max(14, bw / 6)}px)`;
      ctx.drawImage(canvas, 0, 0);
      ctx.drawImage(canvas, 0, 0);
      ctx.restore();
    }
    return { url: canvas.toDataURL("image/jpeg", 0.86), faces: detections.length };
  } catch (e) {
    console.warn("[pamoja] face blur unavailable", e);
    return { url, faces: 0 };
  }
}

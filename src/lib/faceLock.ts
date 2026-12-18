/**
 * Lightweight browser-native Face Lock descriptor extractor & matcher.
 * Uses Chrome's FaceDetector API when available to tightly bound the face,
 * falling back to a centered portrait crop, then extracts a 96-dim
 * illumination-normalized spatial + color descriptor for cosine matching.
 */

interface DetectedFaceBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface NativeFaceDetector {
  detect(input: CanvasImageSource): Promise<Array<{ boundingBox: DetectedFaceBox }>>;
}

export interface FaceCaptureResult {
  descriptor: number[];
  previewDataUrl: string;
  faceBoxDetected: boolean;
}

export async function extractFaceDescriptor(
  video: HTMLVideoElement
): Promise<FaceCaptureResult> {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) {
    throw new Error("Camera stream is not ready yet. Please wait a moment.");
  }

  // Draw full frame once for optional native face detection
  const fullCanvas = document.createElement("canvas");
  fullCanvas.width = vw;
  fullCanvas.height = vh;
  const fullCtx = fullCanvas.getContext("2d");
  if (!fullCtx) throw new Error("Canvas context unavailable.");
  fullCtx.drawImage(video, 0, 0, vw, vh);

  let cropX = vw * 0.26;
  let cropY = vh * 0.16;
  let cropW = vw * 0.48;
  let cropH = vh * 0.64;
  let faceBoxDetected = false;

  const win = window as unknown as {
    FaceDetector?: new (opts?: { fastMode?: boolean; maxDetectedFaces?: number }) => NativeFaceDetector;
  };
  if (typeof win.FaceDetector === "function") {
    try {
      const detector = new win.FaceDetector({ fastMode: true, maxDetectedFaces: 1 });
      const faces = await detector.detect(fullCanvas);
      if (faces.length > 0 && faces[0].boundingBox.width > 32) {
        const b = faces[0].boundingBox;
        cropX = Math.max(0, b.x);
        cropY = Math.max(0, b.y);
        cropW = Math.min(vw - cropX, b.width);
        cropH = Math.min(vh - cropY, b.height);
        faceBoxDetected = true;
      }
    } catch {
      // Fall back to centered portrait region
    }
  }

  // Resize cropped face region to 16x16 for descriptor computation
  const grid = 16;
  const faceCanvas = document.createElement("canvas");
  faceCanvas.width = grid;
  faceCanvas.height = grid;
  const faceCtx = faceCanvas.getContext("2d");
  if (!faceCtx) throw new Error("Face canvas unavailable.");
  faceCtx.drawImage(fullCanvas, cropX, cropY, cropW, cropH, 0, 0, grid, grid);

  const { data } = faceCtx.getImageData(0, 0, grid, grid);
  const luma: number[] = [];
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    luma.push(y);
    sum += y;
  }

  const mean = sum / luma.length;
  let variance = 0;
  for (const y of luma) variance += (y - mean) * (y - mean);
  const std = Math.sqrt(variance / luma.length);

  if (mean < 18) {
    throw new Error("Camera frame is too dark. Please ensure your face is well lit.");
  }
  if (std < 5) {
    throw new Error("No clear facial contrast detected. Center your face in the frame.");
  }

  // Normalized luminance grid + 4x4 block gradients + RGB chromaticity features = 96 dims
  const normLuma = luma.map((y) => (y - mean) / (std || 1));
  const descriptor: number[] = [];

  for (let by = 0; by < 4; by++) {
    for (let bx = 0; bx < 4; bx++) {
      let blockSum = 0;
      let gxSum = 0;
      let gySum = 0;
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;

      for (let dy = 0; dy < 4; dy++) {
        for (let dx = 0; dx < 4; dx++) {
          const px = bx * 4 + dx;
          const py = by * 4 + dy;
          const idx = py * grid + px;
          const cIdx = idx * 4;

          blockSum += normLuma[idx];
          const right = px + 1 < grid ? normLuma[py * grid + (px + 1)] : normLuma[idx];
          const down = py + 1 < grid ? normLuma[(py + 1) * grid + px] : normLuma[idx];
          gxSum += right - normLuma[idx];
          gySum += down - normLuma[idx];

          const rgbTotal = data[cIdx] + data[cIdx + 1] + data[cIdx + 2] + 1;
          rSum += data[cIdx] / rgbTotal;
          gSum += data[cIdx + 1] / rgbTotal;
          bSum += data[cIdx + 2] / rgbTotal;
        }
      }

      descriptor.push(
        Number((blockSum / 16).toFixed(4)),
        Number((gxSum / 16).toFixed(4)),
        Number((gySum / 16).toFixed(4)),
        Number((rSum / 16).toFixed(4)),
        Number((gSum / 16).toFixed(4)),
        Number((bSum / 16).toFixed(4))
      );
    }
  }

  // L2-normalize final descriptor
  const mag = Math.sqrt(descriptor.reduce((acc, v) => acc + v * v, 0)) || 1;
  const normalized = descriptor.map((v) => Number((v / mag).toFixed(5)));

  // Generate compact preview thumbnail of captured face
  const thumbCanvas = document.createElement("canvas");
  thumbCanvas.width = 160;
  thumbCanvas.height = 160;
  const thumbCtx = thumbCanvas.getContext("2d");
  if (thumbCtx) {
    thumbCtx.drawImage(fullCanvas, cropX, cropY, cropW, cropH, 0, 0, 160, 160);
  }

  return {
    descriptor: normalized,
    previewDataUrl: thumbCanvas.toDataURL("image/jpeg", 0.8),
    faceBoxDetected,
  };
}

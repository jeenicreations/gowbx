import * as faceapi from 'face-api.js';
import { hasUploadedFacePhoto } from '../utils/format';

const MODEL_CDN = 'https://justadudewhohacks.github.io/face-api.js/models';
const MATCH_THRESHOLD = 0.58;
const TINY_OPTIONS = new faceapi.TinyFaceDetectorOptions({
  inputSize: 320,
  scoreThreshold: 0.4,
});

let modelsLoaded = false;
let modelsLoadingPromise: Promise<void> | null = null;
const descriptorCache = new Map<string, Float32Array>();

/** Load lightweight face-api.js models once (`tinyFaceDetector`, `faceLandmark68Net`, `faceRecognitionNet`). */
export async function loadFaceMatchModels(): Promise<void> {
  if (modelsLoaded) return;
  if (modelsLoadingPromise) return modelsLoadingPromise;

  modelsLoadingPromise = Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_CDN),
    faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_CDN),
    faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_CDN),
  ])
    .then(() => {
      modelsLoaded = true;
    })
    .catch((err) => {
      modelsLoadingPromise = null;
      throw new Error(
        `Could not load face recognition models (${err instanceof Error ? err.message : 'network error'}).`
      );
    });

  return modelsLoadingPromise;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          'Could not load registered staff photo (CORS or network issue). Check Firebase Storage CORS settings.'
        )
      );
    img.src = src;
  });
}

export interface FaceMatchResult {
  matched: boolean;
  distance?: number;
  message: string;
}

export interface LiveFrameResult {
  matched: boolean;
  distance: number;
  reason: 'matched' | 'dark' | 'no-face' | 'mismatch';
  hint: string;
}

export const FACE_MISMATCH_MESSAGE =
  'Error: Attendance Not Done! Face does not match registered staff photo.';

/** Extract & cache a 128-d face descriptor ONCE per photo URL. */
export async function extractFaceDescriptor(src: string): Promise<Float32Array | null> {
  const cached = descriptorCache.get(src);
  if (cached) return cached;

  await loadFaceMatchModels();
  const img = await loadImageElement(src);
  const det = await faceapi
    .detectSingleFace(img, TINY_OPTIONS)
    .withFaceLandmarks()
    .withFaceDescriptor();
  if (det) {
    descriptorCache.set(src, det.descriptor);
    return det.descriptor;
  }
  return null;
}

/** Measure rough brightness (0..255) on an un-mirrored canvas frame to detect dim lighting. */
function measureBrightness(canvas: HTMLCanvasElement): number {
  const ctx = canvas.getContext('2d');
  if (!ctx) return 128;
  try {
    const sampleW = 48;
    const sampleH = 48;
    const tmp = document.createElement('canvas');
    tmp.width = sampleW;
    tmp.height = sampleH;
    const tctx = tmp.getContext('2d');
    if (!tctx) return 128;
    tctx.drawImage(canvas, 0, 0, sampleW, sampleH);
    const data = tctx.getImageData(0, 0, sampleW, sampleH).data;
    let total = 0;
    for (let i = 0; i < data.length; i += 4) {
      total += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    return total / (sampleW * sampleH);
  } catch {
    return 128;
  }
}

/**
 * Draw the RAW UN-MIRRORED video frame to an offscreen canvas (so CSS scaleX(-1) stays visual only)
 * and compare it against the cached 128-d reference descriptor (threshold < 0.58).
 */
export async function compareVideoFrameToDescriptor(
  video: HTMLVideoElement,
  refDescriptor: Float32Array
): Promise<LiveFrameResult> {
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth || 480;
  canvas.height = video.videoHeight || 640;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      matched: false,
      distance: 1,
      reason: 'no-face',
      hint: 'Center your face inside the box',
    };
  }
  // Draw raw un-mirrored frame
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  const brightness = measureBrightness(canvas);
  if (brightness < 45) {
    return {
      matched: false,
      distance: 1,
      reason: 'dark',
      hint: 'Move to brighter light',
    };
  }

  const det = await faceapi
    .detectSingleFace(canvas, TINY_OPTIONS)
    .withFaceLandmarks()
    .withFaceDescriptor();

  if (!det) {
    return {
      matched: false,
      distance: 1,
      reason: 'no-face',
      hint: 'Center your face inside the box',
    };
  }

  const distance = faceapi.euclideanDistance(refDescriptor, det.descriptor);
  const matched = distance < MATCH_THRESHOLD;
  return {
    matched,
    distance: Number(distance.toFixed(3)),
    reason: matched ? 'matched' : 'mismatch',
    hint: matched
      ? 'Face Matched! Tap Submit'
      : 'Hold steady and look straight at the camera',
  };
}

/**
 * Strictly verify a live camera selfie snapshot against the employee's registered Staff Face Photo
 * using `tinyFaceDetector` (320 / 0.4) and Euclidean Distance (threshold < 0.58).
 */
export async function verifyFaceMatch(
  registeredPhotoUrl: string,
  liveCaptureDataUrl: string
): Promise<FaceMatchResult> {
  if (!hasUploadedFacePhoto(registeredPhotoUrl)) {
    return {
      matched: false,
      message: 'Face photo not uploaded. Please upload staff face photo in Staff Details first.',
    };
  }

  try {
    await loadFaceMatchModels();
    const refDesc = await extractFaceDescriptor(registeredPhotoUrl);
    if (!refDesc) {
      return {
        matched: false,
        message: 'No clear face detected in registered staff photo. Please re-upload a clear front-facing photo.',
      };
    }

    const liveImg = await loadImageElement(liveCaptureDataUrl);
    const liveDetection = await faceapi
      .detectSingleFace(liveImg, TINY_OPTIONS)
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!liveDetection) {
      return {
        matched: false,
        message: 'Center your face inside the box',
      };
    }

    const distance = faceapi.euclideanDistance(refDesc, liveDetection.descriptor);
    const matched = distance < MATCH_THRESHOLD;

    return {
      matched,
      distance: Number(distance.toFixed(3)),
      message: matched
        ? `Face Matched! Tap Submit`
        : FACE_MISMATCH_MESSAGE,
    };
  } catch (err) {
    return {
      matched: false,
      message:
        err instanceof Error
          ? `${FACE_MISMATCH_MESSAGE} (${err.message})`
          : FACE_MISMATCH_MESSAGE,
    };
  }
}

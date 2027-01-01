import * as faceapi from 'face-api.js';
import { hasUploadedFacePhoto } from '../utils/format';

const MODEL_CDN = 'https://justadudewhohacks.github.io/face-api.js/models';
const STRICT_MATCH_THRESHOLD = 0.48;
const TINY_OPTIONS = new faceapi.TinyFaceDetectorOptions({
  inputSize: 224,
  scoreThreshold: 0.45,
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
    img.onerror = () => reject(new Error('Could not load image for face verification.'));
    img.src = src;
  });
}

export interface FaceMatchResult {
  matched: boolean;
  distance?: number;
  message: string;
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

/** Compare a live video frame directly against a cached 128-d reference descriptor (lightweight TinyFaceDetector). */
export async function compareVideoFrameToDescriptor(
  video: HTMLVideoElement,
  refDescriptor: Float32Array
): Promise<{ matched: boolean; distance: number }> {
  const det = await faceapi
    .detectSingleFace(video, TINY_OPTIONS)
    .withFaceLandmarks()
    .withFaceDescriptor();
  if (!det) return { matched: false, distance: 1 };
  const distance = faceapi.euclideanDistance(refDescriptor, det.descriptor);
  return {
    matched: distance <= STRICT_MATCH_THRESHOLD,
    distance: Number(distance.toFixed(3)),
  };
}

/**
 * Strictly verify that a live camera selfie matches the employee's registered Staff Face Photo
 * using `tinyFaceDetector` + 128-d embeddings and Euclidean Distance (threshold <= 0.48).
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
        message: 'No clear face detected in live camera capture. Please look straight into the camera.',
      };
    }

    const distance = faceapi.euclideanDistance(refDesc, liveDetection.descriptor);
    const matched = distance <= STRICT_MATCH_THRESHOLD;

    return {
      matched,
      distance: Number(distance.toFixed(3)),
      message: matched
        ? `Face matched (score ${(1 - Math.min(1, distance)).toFixed(2)}).`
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

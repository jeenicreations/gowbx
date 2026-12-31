import * as faceapi from 'face-api.js';
import { hasUploadedFacePhoto } from '../utils/format';

const MODEL_CDN = 'https://justadudewhohacks.github.io/face-api.js/models';
const STRICT_MATCH_THRESHOLD = 0.48;

let modelsLoaded = false;
let modelsLoadingPromise: Promise<void> | null = null;

/** Load face-api.js neural models once (`ssdMobilenetv1`, `faceLandmark68Net`, `faceRecognitionNet`). */
export async function loadFaceMatchModels(): Promise<void> {
  if (modelsLoaded) return;
  if (modelsLoadingPromise) return modelsLoadingPromise;

  modelsLoadingPromise = Promise.all([
    faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_CDN),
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

/** Extract a 128-d face descriptor once for caching in live camera scanners. */
export async function extractFaceDescriptor(src: string): Promise<Float32Array | null> {
  await loadFaceMatchModels();
  const img = await loadImageElement(src);
  const det = await faceapi.detectSingleFace(img).withFaceLandmarks().withFaceDescriptor();
  return det ? det.descriptor : null;
}

/** Compare a live video frame directly against a cached 128-d reference descriptor. */
export async function compareVideoFrameToDescriptor(
  video: HTMLVideoElement,
  refDescriptor: Float32Array
): Promise<{ matched: boolean; distance: number }> {
  const det = await faceapi.detectSingleFace(video).withFaceLandmarks().withFaceDescriptor();
  if (!det) return { matched: false, distance: 1 };
  const distance = faceapi.euclideanDistance(refDescriptor, det.descriptor);
  return {
    matched: distance <= STRICT_MATCH_THRESHOLD,
    distance: Number(distance.toFixed(3)),
  };
}

/**
 * Strictly verify that a live camera selfie matches the employee's registered Staff Face Photo
 * using `face-api.js` 128-d embeddings and Euclidean Distance (threshold <= 0.48).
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
    const [refImg, liveImg] = await Promise.all([
      loadImageElement(registeredPhotoUrl),
      loadImageElement(liveCaptureDataUrl),
    ]);

    const refDetection = await faceapi
      .detectSingleFace(refImg)
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!refDetection) {
      return {
        matched: false,
        message: 'No clear face detected in registered staff photo. Please re-upload a clear front-facing photo.',
      };
    }

    const liveDetection = await faceapi
      .detectSingleFace(liveImg)
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!liveDetection) {
      return {
        matched: false,
        message: 'No clear face detected in live camera capture. Please look straight into the camera.',
      };
    }

    const distance = faceapi.euclideanDistance(refDetection.descriptor, liveDetection.descriptor);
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

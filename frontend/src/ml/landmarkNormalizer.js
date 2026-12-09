/**
 * Landmark Normalization & Feature Extraction Pipeline
 * 
 * Standardizes 21 3D hand keypoints into an invariant 63-element feature vector:
 * 1. Translation Invariance: Shift all coordinates relative to Landmark 0 (Wrist).
 * 2. Scale Invariance: Divide by the maximum Euclidean distance to the wrist.
 * 
 * The resulting 63 floats are strictly bounded in [-1.0, 1.0].
 */

/**
 * Normalizes 21 hand landmarks into a 63-element 1D feature array.
 * 
 * @param {Array<{x: number, y: number, z: number}>} landmarks 
 * @returns {Float32Array | null} 63-element normalized array
 */
export function normalizeLandmarks(landmarks) {
  if (!landmarks || landmarks.length < 21) {
    return null;
  }

  const wrist = landmarks[0];
  const relativePoints = [];
  let maxDistance = 0.00001; // Avoid divide by zero

  // Step 1: Calculate wrist-relative coordinates and find max distance
  for (let i = 0; i < 21; i++) {
    const pt = landmarks[i];
    const dx = pt.x - wrist.x;
    const dy = pt.y - wrist.y;
    const dz = (pt.z !== undefined ? pt.z : 0) - (wrist.z !== undefined ? wrist.z : 0);

    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist > maxDistance) {
      maxDistance = dist;
    }

    relativePoints.push(dx, dy, dz);
  }

  // Step 2: Scale-normalize by maxDistance into a flat 63-element array
  const normalizedVector = new Float32Array(63);
  for (let i = 0; i < 63; i++) {
    normalizedVector[i] = relativePoints[i] / maxDistance;
  }

  return normalizedVector;
}

/**
 * Extracts 42-element 2D (x, y) vector for hand landmark features (21 points * 2).
 * 
 * @param {Array<{x: number, y: number}>} landmarks 
 * @returns {Float32Array} 42-element array
 */
export function extractHand42(landmarks) {
  const feat = new Float32Array(42);
  if (!landmarks || landmarks.length < 21) return feat;
  for (let i = 0; i < 21; i++) {
    feat[i * 2] = landmarks[i].x;
    feat[i * 2 + 1] = landmarks[i].y;
  }
  return feat;
}

/**
 * Extracts 44-element 2D (x, y) vector for upper-body pose features (22 points * 2).
 * 
 * @param {Array<{x: number, y: number}>} poseLandmarks 
 * @returns {Float32Array} 44-element array
 */
export function extractPose44(poseLandmarks) {
  const feat = new Float32Array(44);
  if (!poseLandmarks || poseLandmarks.length === 0) return feat;
  const count = Math.min(22, poseLandmarks.length);
  for (let i = 0; i < count; i++) {
    feat[i * 2] = poseLandmarks[i].x;
    feat[i * 2 + 1] = poseLandmarks[i].y;
  }
  // Fill remaining if poseLandmarks has fewer than 22 points
  for (let i = count; i < 22; i++) {
    feat[i * 2] = poseLandmarks[0].x;
    feat[i * 2 + 1] = poseLandmarks[0].y;
  }
  return feat;
}

/**
 * Computes shoulder-midpoint center and shoulder-width scale from MediaPipe Pose landmarks.
 *
 * @param {Array<{x: number, y: number}> | null} poseLandmarks
 * @returns {{ cx: number, cy: number, scale: number }}
 */
export function getBodyFrame(poseLandmarks) {
  if (!poseLandmarks || poseLandmarks.length <= 12) {
    return { cx: 0.5, cy: 0.5, scale: 0.25 };
  }
  const ls = poseLandmarks[11];
  const rs = poseLandmarks[12];
  const cx = (ls.x + rs.x) * 0.5;
  const cy = (ls.y + rs.y) * 0.5;
  const scale = Math.hypot(ls.x - rs.x, ls.y - rs.y);
  return { cx, cy, scale: Math.max(scale, 0.1) };
}

/**
 * Extracts 84-element body-normalized 2D (x, y) vector for both hands (Left: 0..41, Right: 42..83).
 *
 * @param {Object | null} handResults - MediaPipe HandLandmarker result
 * @param {{ cx: number, cy: number, scale: number }} bodyFrame
 * @returns {Float32Array}
 */
export function extractBodyNormalizedHands84(handResults, bodyFrame) {
  const feat = new Float32Array(84);
  if (!handResults || !handResults.landmarks || handResults.landmarks.length === 0) {
    return feat;
  }
  const { cx, cy, scale } = bodyFrame;
  const count = Math.min(2, handResults.landmarks.length);
  for (let idx = 0; idx < count; idx++) {
    const lms = handResults.landmarks[idx];
    if (!lms || lms.length < 21) continue;
    const label = handResults.handednesses?.[idx]?.[0]?.categoryName || 'Left';
    const offset = label === 'Left' ? 0 : 42;
    for (let i = 0; i < 21; i++) {
      feat[offset + i * 2] = (lms[i].x - cx) / scale;
      feat[offset + i * 2 + 1] = (lms[i].y - cy) / scale;
    }
  }
  return feat;
}

/**
 * Extracts 44-element body-normalized 2D (x, y) vector for upper-body pose (22 points * 2).
 *
 * @param {Array<{x: number, y: number}> | null} poseLandmarks
 * @param {{ cx: number, cy: number, scale: number }} bodyFrame
 * @returns {Float32Array}
 */
export function extractBodyNormalizedPose44(poseLandmarks, bodyFrame) {
  const feat = new Float32Array(44);
  if (!poseLandmarks || poseLandmarks.length === 0) return feat;
  const { cx, cy, scale } = bodyFrame;
  const count = Math.min(22, poseLandmarks.length);
  for (let i = 0; i < count; i++) {
    feat[i * 2] = (poseLandmarks[i].x - cx) / scale;
    feat[i * 2 + 1] = (poseLandmarks[i].y - cy) / scale;
  }
  for (let i = count; i < 22; i++) {
    feat[i * 2] = (poseLandmarks[0].x - cx) / scale;
    feat[i * 2 + 1] = (poseLandmarks[0].y - cy) / scale;
  }
  return feat;
}

/**
 * Analyzes whether each of the 5 fingers is extended or curled.
 * Useful for debugging and heuristics.
 * 
 * @param {Array<{x: number, y: number, z: number}>} landmarks 
 * @returns {{thumb: boolean, index: boolean, middle: boolean, ring: boolean, pinky: boolean}}
 */
export function getFingerExtensionStates(landmarks) {
  if (!landmarks || landmarks.length < 21) {
    return { thumb: false, index: false, middle: false, ring: false, pinky: false };
  }

  const wrist = landmarks[0];

  const getDistance = (p1, p2) => {
    const dx = p1.x - p2.x;
    const dy = p1.y - p2.y;
    const dz = (p1.z || 0) - (p2.z || 0);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  };

  // Finger is extended if TIP is further from wrist than PIP/MCP joint
  const isThumbExtended = getDistance(landmarks[4], wrist) > getDistance(landmarks[2], wrist) * 1.15;
  const isIndexExtended = getDistance(landmarks[8], wrist) > getDistance(landmarks[6], wrist);
  const isMiddleExtended = getDistance(landmarks[12], wrist) > getDistance(landmarks[10], wrist);
  const isRingExtended = getDistance(landmarks[16], wrist) > getDistance(landmarks[14], wrist);
  const isPinkyExtended = getDistance(landmarks[20], wrist) > getDistance(landmarks[18], wrist);

  return {
    thumb: isThumbExtended,
    index: isIndexExtended,
    middle: isMiddleExtended,
    ring: isRingExtended,
    pinky: isPinkyExtended
  };
}

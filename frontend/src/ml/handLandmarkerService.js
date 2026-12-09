import { FilesetResolver, HandLandmarker, PoseLandmarker } from '@mediapipe/tasks-vision';

/**
 * HandLandmarkerService
 * 
 * Manages the lifecycle of MediaPipe Hands & Pose vision tasks:
 * - Lazy initialization of WASM binaries and neural network task files
 * - Real-time video frame detection for hands and upper-body pose
 */
class HandLandmarkerService {
  constructor() {
    this.handLandmarker = null;
    this.poseLandmarker = null;
    this.isLoading = false;
    this.initPromise = null;
    this.error = null;
  }

  /**
   * Initializes the HandLandmarker and PoseLandmarker models if not already loaded.
   */
  async initialize() {
    if (this.handLandmarker && this.poseLandmarker) {
      return { handLandmarker: this.handLandmarker, poseLandmarker: this.poseLandmarker };
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.isLoading = true;
    this.error = null;

    this.initPromise = (async () => {
      try {
        console.log('[MediaPipe] Initializing FilesetResolver...');
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );

        console.log('[MediaPipe] Loading HandLandmarker and PoseLandmarker models...');
        
        let handLandmarker;
        let poseLandmarker;
        try {
          // Attempt GPU delegate first for optimal FPS
          handLandmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath:
                'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
              delegate: 'GPU'
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.3,
            minHandPresenceConfidence: 0.3,
            minTrackingConfidence: 0.3
          });

          poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath:
                'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
              delegate: 'GPU'
            },
            runningMode: 'VIDEO',
            numPoses: 1,
            minPoseDetectionConfidence: 0.3,
            minPosePresenceConfidence: 0.3,
            minTrackingConfidence: 0.3
          });
          console.log('[MediaPipe] Landmarkers initialized with GPU delegate.');
        } catch (gpuError) {
          console.warn('[MediaPipe] GPU delegate failed, falling back to CPU:', gpuError);
          handLandmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath:
                'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
              delegate: 'CPU'
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.3,
            minHandPresenceConfidence: 0.3,
            minTrackingConfidence: 0.3
          });

          poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath:
                'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
              delegate: 'CPU'
            },
            runningMode: 'VIDEO',
            numPoses: 1,
            minPoseDetectionConfidence: 0.3,
            minPosePresenceConfidence: 0.3,
            minTrackingConfidence: 0.3
          });
          console.log('[MediaPipe] Landmarkers initialized with CPU delegate.');
        }

        this.handLandmarker = handLandmarker;
        this.poseLandmarker = poseLandmarker;
        this.isLoading = false;
        return { handLandmarker, poseLandmarker };
      } catch (err) {
        console.error('[MediaPipe] Failed to initialize Landmarkers:', err);
        this.error = err;
        this.isLoading = false;
        this.initPromise = null;
        throw err;
      }
    })();

    return this.initPromise;
  }

  /**
   * Detects hand landmarks in a single video frame.
   * 
   * @param {HTMLVideoElement} videoElement 
   * @param {number} timestampMs 
   * @returns {HandLandmarkerResult | null}
   */
  detectForVideo(videoElement, timestampMs) {
    if (!this.handLandmarker || !videoElement || videoElement.readyState < 2) {
      return null;
    }

    try {
      return this.handLandmarker.detectForVideo(videoElement, timestampMs);
    } catch (err) {
      console.warn('[MediaPipe] detectForVideo frame skipped:', err.message);
      return null;
    }
  }

  /**
   * Detects pose landmarks in a single video frame.
   * 
   * @param {HTMLVideoElement} videoElement 
   * @param {number} timestampMs 
   * @returns {PoseLandmarkerResult | null}
   */
  detectPoseForVideo(videoElement, timestampMs) {
    if (!this.poseLandmarker || !videoElement || videoElement.readyState < 2) {
      return null;
    }

    try {
      return this.poseLandmarker.detectForVideo(videoElement, timestampMs);
    } catch (err) {
      console.warn('[MediaPipe] detectPoseForVideo frame skipped:', err.message);
      return null;
    }
  }

  isReady() {
    return !!this.handLandmarker && !!this.poseLandmarker;
  }

  close() {
    if (this.handLandmarker) {
      try { this.handLandmarker.close(); } catch (e) {}
      this.handLandmarker = null;
    }
    if (this.poseLandmarker) {
      try { this.poseLandmarker.close(); } catch (e) {}
      this.poseLandmarker = null;
    }
    this.initPromise = null;
  }
}

// Export singleton instance
export const handLandmarkerService = new HandLandmarkerService();

const ML_SERVER_URL = '/ml';
const CAPTURE_INTERVAL_MS = 280; // ~3.5 fps -> 7 frames covers ~2.0s of signing
const MIN_BURST_FRAMES = 3;
const MAX_BURST_FRAMES = 7;
const INIT_RETRY_INTERVAL_MS = 3000;

/**
 * SignClassifierService (MediaPipe Motion Trigger + Gemini Vision)
 *
 * Buffers 3-7 webcam keyframes (320x240 JPEG) while MediaPipe detects hands,
 * then sends the burst to /ml/predict_frames for Gemini Vision ISL translation.
 */
class SignClassifierService {
  constructor() {
    this.isReady = false;
    this.inFlight = false;
    this.lastCaptureAt = 0;
    this.lastInitAttemptAt = 0;
    this.frameBuffer = [];
    this.offscreenCanvas = null;
  }

  async initialize() {
    if (this.isReady) return true;

    console.log('[ML Client] Checking Gemini Vision ML server at', ML_SERVER_URL);
    const response = await fetch(`${ML_SERVER_URL}/health`);
    if (!response.ok) {
      throw new Error(`[ML Client] ML server returned HTTP ${response.status} on /health`);
    }

    const data = await response.json();
    if (!data.modelLoaded) {
      throw new Error('[ML Client] ML server is running but Gemini Vision is not ready.');
    }

    console.log(`[ML Client] ✅ ${data.modelType} ready (${data.mode})`);
    this.isReady = true;
    return true;
  }

  _captureFrame(videoElement) {
    if (!videoElement || videoElement.readyState < 2) return null;
    if (!this.offscreenCanvas) {
      this.offscreenCanvas = document.createElement('canvas');
      this.offscreenCanvas.width = 320;
      this.offscreenCanvas.height = 240;
    }
    const ctx = this.offscreenCanvas.getContext('2d');
    ctx.drawImage(videoElement, 0, 0, 320, 240);
    return this.offscreenCanvas.toDataURL('image/jpeg', 0.72);
  }

  /**
   * Buffers keyframes while hands are visible and sends a burst to Gemini Vision
   * either when MAX_BURST_FRAMES is reached or when the user lowers their hands.
   *
   * @param {HTMLVideoElement | null} videoElement
   * @param {boolean} hasHands
   * @returns {Promise<{ signId, label, displayText, ttsText, confidence } | null>}
   */
  async predictFromVideo(videoElement, hasHands) {
    if (!this.isReady) {
      const nowInit = performance.now();
      if (nowInit - this.lastInitAttemptAt < INIT_RETRY_INTERVAL_MS) {
        return null;
      }
      this.lastInitAttemptAt = nowInit;
      try {
        await this.initialize();
      } catch {
        return null;
      }
    }

    if (this.inFlight) {
      return null;
    }

    const now = performance.now();

    if (hasHands) {
      if (now - this.lastCaptureAt >= CAPTURE_INTERVAL_MS) {
        const frame = this._captureFrame(videoElement);
        if (frame) {
          this.frameBuffer.push(frame);
          this.lastCaptureAt = now;
        }
      }
      if (this.frameBuffer.length < MAX_BURST_FRAMES) {
        return null;
      }
    } else if (this.frameBuffer.length < MIN_BURST_FRAMES) {
      this.frameBuffer = [];
      return null;
    }

    const framesToSend = this.frameBuffer.slice(0, MAX_BURST_FRAMES);
    this.frameBuffer = [];
    this.inFlight = true;

    try {
      const response = await fetch(`${ML_SERVER_URL}/predict_frames`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ frames: framesToSend })
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(`[ML Client] /predict_frames failed HTTP ${response.status}: ${errorBody.error || 'Unknown error'}`);
      }

      const result = await response.json();
      if (!result.ttsText) {
        return null;
      }

      return {
        signId: result.signId,
        label: result.label,
        displayText: result.displayText,
        ttsText: result.ttsText,
        confidence: result.confidence
      };
    } finally {
      this.inFlight = false;
    }
  }
}

export const signClassifierService = new SignClassifierService();

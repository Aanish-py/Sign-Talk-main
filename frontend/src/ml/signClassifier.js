import { getISLLabel } from './islVocabulary';

const ML_SERVER_URL = 'http://localhost:5001';

/**
 * SignClassifierService
 *
 * Thin client for the PyTorch ISL inference server (server/ml_server.py).
 * Sends a 63-element normalized hand landmark vector to POST /predict
 * and returns the classified ISL sign with label and confidence.
 *
 * No training, no canonical datasets, no fallbacks.
 * Errors are surfaced directly to the caller.
 */
class SignClassifierService {
  constructor() {
    this.isReady = false;
  }

  /**
   * Verifies the Python ML server is running and model.pt is loaded.
   * Throws an error if the server is unreachable or model is not loaded.
   * Must be called once before using predict().
   */
  async initialize() {
    if (this.isReady) return true;

    console.log('[ML Client] Checking PyTorch ML server at', ML_SERVER_URL);

    const response = await fetch(`${ML_SERVER_URL}/health`);

    if (!response.ok) {
      throw new Error(`[ML Client] ML server returned HTTP ${response.status} on /health`);
    }

    const data = await response.json();

    if (!data.modelLoaded) {
      throw new Error('[ML Client] ML server is running but model.pt is not loaded. Check server logs.');
    }

    console.log(`[ML Client] ✅ PyTorch model ready. Classes: ${data.outputClasses}, Device: ${data.device}`);
    this.isReady = true;
    return true;
  }

  /**
   * Runs ISL sign inference on a normalized 63-element landmark vector.
   *
   * @param {Float32Array|number[]} normalizedVector — 63 floats from landmarkNormalizer
   * @returns {Promise<{ signId, label, displayText, ttsText, confidence, probabilities }>}
   * @throws if server is unreachable, vector is wrong length, or server returns an error
   */
  async predict(normalizedVector) {
    if (!this.isReady) {
      throw new Error('[ML Client] SignClassifierService not initialized. Call initialize() first.');
    }

    if (!normalizedVector || normalizedVector.length !== 63) {
      throw new Error(`[ML Client] predict() requires a 63-element vector, got ${normalizedVector?.length}`);
    }

    const response = await fetch(`${ML_SERVER_URL}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vector: Array.from(normalizedVector) })
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(`[ML Client] /predict failed HTTP ${response.status}: ${errorBody.error || 'Unknown error'}`);
    }

    const result = await response.json();

    if (result.error) {
      throw new Error(`[ML Client] Server prediction error: ${result.error}`);
    }

    const vocabEntry = getISLLabel(result.signId);

    return {
      signId:       result.signId,
      label:        vocabEntry.label,
      displayText:  vocabEntry.displayText,
      ttsText:      vocabEntry.ttsText,
      confidence:   result.confidence,
      probabilities: result.probabilities
    };
  }
}

export const signClassifierService = new SignClassifierService();

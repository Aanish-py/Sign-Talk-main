/**
 * Insignia 24-Class Medical ISL Adapter
 *
 * Connects to the local Python Insignia Bi-LSTM + Attention service via /insignia-api.
 * Inference is clip-based (samples 60 frames from a recorded short clip and extracts
 * 1,662 raw MediaPipe Holistic features per frame).
 */

export const INSIGNIA_CLASSES = [
  'Baby', 'Bill', 'Boy', 'Brother', 'cold', 'Daughter', 'Deaf', 'Doctor',
  'dry', 'Family', 'Father', 'Girl', 'healthy', 'Heavy', 'High', 'Hospital',
  'Medicine', 'Money', 'Mother', 'Patient', 'sick', 'Sister', 'Son', 'Weak'
];

export const INSIGNIA_ATTRIBUTION = {
  modelSource: 'exotic123567/Insignia (MIT License)',
  datasetSource: 'INCLUDE 24 Medical Modified (CC-BY 4.0) / INCLUDE-50 (Sridhar et al., Zenodo 4010759)'
};

export async function checkInsigniaHealth() {
  const res = await fetch('/insignia-api/health');
  if (!res.ok) {
    throw new Error(`Insignia service returned ${res.status}`);
  }
  return res.json();
}

export async function predictInsigniaVideo(videoBlob, filename = 'insignia_clip.webm') {
  const formData = new FormData();
  formData.append('file', videoBlob, filename);

  const res = await fetch('/insignia-api/predict_video', {
    method: 'POST',
    body: formData
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Insignia prediction failed (${res.status}): ${errText}`);
  }
  return res.json();
}

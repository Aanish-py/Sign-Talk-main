/**
 * SignSpeak Medical ISL (24-Class) Adapter
 *
 * Connects to the local Python Medical ISL Bi-LSTM + Attention service via /medical-api.
 * Inference is clip-based (samples 60 frames from a recorded short clip and extracts
 * 1,662 raw MediaPipe Holistic features per frame).
 */

export const MEDICAL_ISL_CLASSES = [
  'Baby', 'Bill', 'Boy', 'Brother', 'cold', 'Daughter', 'Deaf', 'Doctor',
  'dry', 'Family', 'Father', 'Girl', 'healthy', 'Heavy', 'High', 'Hospital',
  'Medicine', 'Money', 'Mother', 'Patient', 'sick', 'Sister', 'Son', 'Weak'
];

export const MEDICAL_ISL_ATTRIBUTION = {
  modelSource: 'exotic123567/Insignia (MIT License)',
  datasetSource: 'INCLUDE 24 Medical Modified (CC-BY 4.0) / INCLUDE-50 (Sridhar et al., Zenodo 4010759)'
};

export async function checkMedicalIslHealth() {
  const res = await fetch('/medical-api/health');
  if (!res.ok) {
    throw new Error(`Medical ISL service returned ${res.status}`);
  }
  return res.json();
}

export async function predictMedicalIslVideo(videoBlob, filename = 'medical_isl_clip.webm') {
  const formData = new FormData();
  formData.append('file', videoBlob, filename);

  const res = await fetch('/medical-api/predict_video', {
    method: 'POST',
    body: formData
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Medical ISL prediction failed (${res.status}): ${errText}`);
  }
  return res.json();
}

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  INSIGNIA_CLASSES,
  INSIGNIA_ATTRIBUTION,
  checkInsigniaHealth,
  predictInsigniaVideo
} from '../src/ml/insigniaAdapter.js';

const EXPECTED_24 = [
  'Baby', 'Bill', 'Boy', 'Brother', 'cold', 'Daughter', 'Deaf', 'Doctor',
  'dry', 'Family', 'Father', 'Girl', 'healthy', 'Heavy', 'High', 'Hospital',
  'Medicine', 'Money', 'Mother', 'Patient', 'sick', 'Sister', 'Son', 'Weak'
];

test('INSIGNIA_CLASSES has exact 24 medical classes in checkpoint order', () => {
  assert.equal(INSIGNIA_CLASSES.length, 24);
  assert.deepEqual(INSIGNIA_CLASSES, EXPECTED_24);
  assert.ok(INSIGNIA_ATTRIBUTION.modelSource.includes('Insignia'));
  assert.ok(INSIGNIA_ATTRIBUTION.datasetSource.includes('INCLUDE'));
});

test('checkInsigniaHealth and predictInsigniaVideo handle errors and responses', async () => {
  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({ ok: false, status: 503, text: async () => 'Unavailable' });
    await assert.rejects(() => checkInsigniaHealth(), /503/);
    await assert.rejects(() => predictInsigniaVideo(new Blob(['x'])), /503/);

    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ label: 'sick', class_index: 20, confidence: 0.99, top_k: [], frames_read: 60 })
    });
    const res = await predictInsigniaVideo(new Blob(['x']));
    assert.equal(res.label, 'sick');
    assert.equal(res.class_index, 20);
    assert.equal(res.confidence, 0.99);
  } finally {
    globalThis.fetch = origFetch;
  }
});

/**
 * ISL Vocabulary — 76 Class Label Map
 *
 * Matches the sorted class ordering of the trained ISLSequenceModel (model.pt)
 * built from `kaushikyh/indian-sign-language-words-with-landmarks` (ProcessedData_vivit).
 *
 * Each entry: { id, label, ttsText, displayText }
 *   label       — canonical ISL gloss name (uppercase)
 *   ttsText     — spoken English text for Text-to-Speech output
 *   displayText — short label shown on screen HUD
 */

const RAW_CLASSES = [
  'afternoon', 'animal', 'bad', 'beautiful', 'big', 'bird', 'blind', 'cat',
  'cheap', 'clothing', 'cold', 'cow', 'curved', 'deaf', 'dog', 'dress',
  'dry', 'evening', 'expensive', 'famous', 'fast', 'female', 'fish', 'flat',
  'friday', 'good', 'happy', 'hat', 'healthy', 'horse', 'hot', 'hour',
  'light', 'long', 'loose', 'loud', 'minute', 'monday', 'month', 'morning',
  'mouse', 'narrow', 'new', 'night', 'old', 'pant', 'pocket', 'quiet',
  'sad', 'saturday', 'second', 'shirt', 'shoes', 'short', 'sick', 'skirt',
  'slow', 'small', 'suit', 'sunday', 't_shirt', 'tall', 'thursday', 'time',
  'today', 'tomorrow', 'tuesday', 'ugly', 'warm', 'wednesday', 'week', 'wet',
  'wide', 'year', 'yesterday', 'young'
];

const EMOJI_MAP = {
  afternoon: '☀️', animal: '🐾', bad: '👎', beautiful: '✨', big: '🐘',
  bird: '🐦', blind: '🦯', cat: '🐱', cheap: '🏷️', clothing: '👕',
  cold: '❄️', cow: '🐄', curved: '〰️', deaf: '🦻', dog: '🐕',
  dress: '👗', dry: '🏜️', evening: '🌆', expensive: '💎', famous: '⭐',
  fast: '⚡', female: '👩', fish: '🐟', flat: '➖', friday: '📅',
  good: '👌', happy: '😄', hat: '🎩', healthy: '💪', horse: '🐴',
  hot: '🔥', hour: '⏰', light: '💡', long: '📏', loose: '🧥',
  loud: '🔊', minute: '⏱️', monday: '📅', month: '🗓️', morning: '🌅',
  mouse: '🐭', narrow: '↔️', new: '🆕', night: '🌙', old: '👴',
  pant: '👖', pocket: '👝', quiet: '🤫', sad: '😢', saturday: '📅',
  second: '⏲️', shirt: '👔', shoes: '👟', short: '📐', sick: '🤒',
  skirt: '👗', slow: '🐢', small: '🔬', suit: '🤵', sunday: '📅',
  t_shirt: '👕', tall: '🦒', thursday: '📅', time: '🕒', today: '📆',
  tomorrow: '⏭️', tuesday: '📅', ugly: '😣', warm: '🌡️', wednesday: '📅',
  week: '📆', wet: '💧', wide: '↔️', year: '🗓️', yesterday: '⏮️',
  young: '🧒'
};

function formatWord(raw) {
  return raw
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export const ISL_VOCABULARY = RAW_CLASSES.map((raw, id) => {
  const pretty = formatWord(raw);
  const emoji = EMOJI_MAP[raw] || '🤟';
  return {
    id,
    label: pretty.toUpperCase(),
    ttsText: pretty,
    displayText: `${emoji} ${pretty}`
  };
});

/**
 * Look up vocabulary entry by class ID returned from model.pt
 * Throws an error if classId is out of range — no silent fallback.
 *
 * @param {number} classId
 * @returns {{ id, label, ttsText, displayText }}
 */
export function getISLLabel(classId) {
  const entry = ISL_VOCABULARY[classId];
  if (!entry) {
    throw new Error(`[ISL Vocabulary] Unknown classId: ${classId}. Model returned an out-of-range class.`);
  }
  return entry;
}

export const ISL_VOCAB_SIZE = ISL_VOCABULARY.length;

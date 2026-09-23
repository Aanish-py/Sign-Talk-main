/**
 * ISL Vocabulary — 114 Class Label Map
 *
 * Matches the output class ordering of the thebrownkidd/ISL-to-text
 * PyTorch Attention Transformer (model.pt).
 *
 * Each entry: { label, ttsText, displayText }
 *   label       — canonical ISL gloss name (uppercase)
 *   ttsText     — spoken English text for Text-to-Speech output
 *   displayText — short label shown on screen HUD
 */

export const ISL_VOCABULARY = [
  { id: 0,   label: 'AFTER',        ttsText: 'After',           displayText: '⏭️ After' },
  { id: 1,   label: 'AGAIN',        ttsText: 'Again',           displayText: '🔄 Again' },
  { id: 2,   label: 'AGAINST',      ttsText: 'Against',         displayText: '⚔️ Against' },
  { id: 3,   label: 'AGE',          ttsText: 'Age',             displayText: '🎂 Age' },
  { id: 4,   label: 'ALL',          ttsText: 'All',             displayText: '🌐 All' },
  { id: 5,   label: 'ALONE',        ttsText: 'Alone',           displayText: '🧍 Alone' },
  { id: 6,   label: 'AND',          ttsText: 'And',             displayText: '➕ And' },
  { id: 7,   label: 'ASK',          ttsText: 'Ask',             displayText: '❓ Ask' },
  { id: 8,   label: 'AT',           ttsText: 'At',              displayText: '📍 At' },
  { id: 9,   label: 'BE CAREFUL',   ttsText: 'Be careful',      displayText: '⚠️ Be Careful' },
  { id: 10,  label: 'BEAUTIFUL',    ttsText: 'Beautiful',       displayText: '✨ Beautiful' },
  { id: 11,  label: 'BEFORE',       ttsText: 'Before',          displayText: '⏮️ Before' },
  { id: 12,  label: 'BETTER',       ttsText: 'Better',          displayText: '📈 Better' },
  { id: 13,  label: 'BIG',          ttsText: 'Big',             displayText: '🐘 Big' },
  { id: 14,  label: 'BIRD',         ttsText: 'Bird',            displayText: '🐦 Bird' },
  { id: 15,  label: 'BROTHER',      ttsText: 'Brother',         displayText: '👦 Brother' },
  { id: 16,  label: 'BUY',          ttsText: 'Buy',             displayText: '🛒 Buy' },
  { id: 17,  label: 'CAN',          ttsText: 'Can',             displayText: '✅ Can' },
  { id: 18,  label: 'CANNOT',       ttsText: 'Cannot',          displayText: '🚫 Cannot' },
  { id: 19,  label: 'CHANGE',       ttsText: 'Change',          displayText: '🔁 Change' },
  { id: 20,  label: 'CITY',         ttsText: 'City',            displayText: '🏙️ City' },
  { id: 21,  label: 'CLEAN',        ttsText: 'Clean',           displayText: '🧹 Clean' },
  { id: 22,  label: 'COLLEGE',      ttsText: 'College',         displayText: '🏫 College' },
  { id: 23,  label: 'COLOR',        ttsText: 'Color',           displayText: '🎨 Color' },
  { id: 24,  label: 'COME',         ttsText: 'Come',            displayText: '🚶 Come' },
  { id: 25,  label: 'COMPUTER',     ttsText: 'Computer',        displayText: '💻 Computer' },
  { id: 26,  label: 'DANGER',       ttsText: 'Danger',          displayText: '☠️ Danger' },
  { id: 27,  label: 'DARK',         ttsText: 'Dark',            displayText: '🌑 Dark' },
  { id: 28,  label: 'DAY',          ttsText: 'Day',             displayText: '☀️ Day' },
  { id: 29,  label: 'DEAF',         ttsText: 'Deaf',            displayText: '🦻 Deaf' },
  { id: 30,  label: 'DIFFERENT',    ttsText: 'Different',       displayText: '↔️ Different' },
  { id: 31,  label: 'DIFFICULT',    ttsText: 'Difficult',       displayText: '😓 Difficult' },
  { id: 32,  label: 'DIRTY',        ttsText: 'Dirty',           displayText: '🗑️ Dirty' },
  { id: 33,  label: 'DO NOT',       ttsText: 'Do not',          displayText: '🚫 Do Not' },
  { id: 34,  label: 'DOCTOR',       ttsText: 'Doctor',          displayText: '🩺 Doctor' },
  { id: 35,  label: 'DOES NOT',     ttsText: 'Does not',        displayText: '❌ Does Not' },
  { id: 36,  label: 'DOG',          ttsText: 'Dog',             displayText: '🐕 Dog' },
  { id: 37,  label: 'DRINK',        ttsText: 'Drink',           displayText: '🥤 Drink' },
  { id: 38,  label: 'EAT',          ttsText: 'Eat',             displayText: '🍽️ Eat' },
  { id: 39,  label: 'ENGINEER',     ttsText: 'Engineer',        displayText: '⚙️ Engineer' },
  { id: 40,  label: 'ENJOY',        ttsText: 'Enjoy',           displayText: '😊 Enjoy' },
  { id: 41,  label: 'FAMILY',       ttsText: 'Family',          displayText: '👨‍👩‍👧‍👦 Family' },
  { id: 42,  label: 'FAST',         ttsText: 'Fast',            displayText: '⚡ Fast' },
  { id: 43,  label: 'FATHER',       ttsText: 'Father',          displayText: '👨 Father' },
  { id: 44,  label: 'FEEL',         ttsText: 'Feel',            displayText: '💛 Feel' },
  { id: 45,  label: 'FINE',         ttsText: 'Fine',            displayText: '👍 Fine' },
  { id: 46,  label: 'FISH',         ttsText: 'Fish',            displayText: '🐟 Fish' },
  { id: 47,  label: 'FLOWER',       ttsText: 'Flower',          displayText: '🌸 Flower' },
  { id: 48,  label: 'FOOD',         ttsText: 'Food',            displayText: '🍛 Food' },
  { id: 49,  label: 'FORGET',       ttsText: 'Forget',          displayText: '🤔 Forget' },
  { id: 50,  label: 'FRIEND',       ttsText: 'Friend',          displayText: '🤝 Friend' },
  { id: 51,  label: 'FROM',         ttsText: 'From',            displayText: '📨 From' },
  { id: 52,  label: 'FRUIT',        ttsText: 'Fruit',           displayText: '🍎 Fruit' },
  { id: 53,  label: 'GO',           ttsText: 'Go',              displayText: '🚶 Go' },
  { id: 54,  label: 'GOD',          ttsText: 'God',             displayText: '🙏 God' },
  { id: 55,  label: 'GOOD',         ttsText: 'Good',            displayText: '👌 Good' },
  { id: 56,  label: 'HAPPY',        ttsText: 'Happy',           displayText: '😄 Happy' },
  { id: 57,  label: 'HELLO',        ttsText: 'Hello',           displayText: '👋 Hello' },
  { id: 58,  label: 'HELP',         ttsText: 'Help',            displayText: '🆘 Help' },
  { id: 59,  label: 'HOME',         ttsText: 'Home',            displayText: '🏠 Home' },
  { id: 60,  label: 'HOSPITAL',     ttsText: 'Hospital',        displayText: '🏥 Hospital' },
  { id: 61,  label: 'HOW',          ttsText: 'How',             displayText: '❓ How' },
  { id: 62,  label: 'HURT',         ttsText: 'Hurt',            displayText: '🤕 Hurt' },
  { id: 63,  label: 'I',            ttsText: 'I',               displayText: '👤 I' },
  { id: 64,  label: 'IN',           ttsText: 'In',              displayText: '📥 In' },
  { id: 65,  label: 'INSIDE',       ttsText: 'Inside',          displayText: '🔲 Inside' },
  { id: 66,  label: 'IT',           ttsText: 'It',              displayText: '🔵 It' },
  { id: 67,  label: 'KEEP',         ttsText: 'Keep',            displayText: '🔒 Keep' },
  { id: 68,  label: 'KNOW',         ttsText: 'Know',            displayText: '💡 Know' },
  { id: 69,  label: 'LANGUAGE',     ttsText: 'Language',        displayText: '🗣️ Language' },
  { id: 70,  label: 'LIKE',         ttsText: 'Like',            displayText: '❤️ Like' },
  { id: 71,  label: 'LISTEN',       ttsText: 'Listen',          displayText: '👂 Listen' },
  { id: 72,  label: 'LIVE',         ttsText: 'Live',            displayText: '🏡 Live' },
  { id: 73,  label: 'LOVE',         ttsText: 'I love you',      displayText: '🤟 Love' },
  { id: 74,  label: 'MAKE',         ttsText: 'Make',            displayText: '🔨 Make' },
  { id: 75,  label: 'MANY',         ttsText: 'Many',            displayText: '📊 Many' },
  { id: 76,  label: 'ME',           ttsText: 'Me',              displayText: '👤 Me' },
  { id: 77,  label: 'MEDICINE',     ttsText: 'Medicine',        displayText: '💊 Medicine' },
  { id: 78,  label: 'MEET',         ttsText: 'Meet',            displayText: '🤝 Meet' },
  { id: 79,  label: 'MORE',         ttsText: 'More',            displayText: '➕ More' },
  { id: 80,  label: 'MORNING',      ttsText: 'Morning',         displayText: '🌅 Morning' },
  { id: 81,  label: 'MOTHER',       ttsText: 'Mother',          displayText: '👩 Mother' },
  { id: 82,  label: 'MY',           ttsText: 'My',              displayText: '🙋 My' },
  { id: 83,  label: 'NAME',         ttsText: 'Name',            displayText: '🏷️ Name' },
  { id: 84,  label: 'NEED',         ttsText: 'Need',            displayText: '🙏 Need' },
  { id: 85,  label: 'NEW',          ttsText: 'New',             displayText: '🆕 New' },
  { id: 86,  label: 'NEXT',         ttsText: 'Next',            displayText: '▶️ Next' },
  { id: 87,  label: 'NIGHT',        ttsText: 'Night',           displayText: '🌙 Night' },
  { id: 88,  label: 'NO',           ttsText: 'No',              displayText: '👎 No' },
  { id: 89,  label: 'NOT',          ttsText: 'Not',             displayText: '❌ Not' },
  { id: 90,  label: 'NOW',          ttsText: 'Now',             displayText: '⏱️ Now' },
  { id: 91,  label: 'OLD',          ttsText: 'Old',             displayText: '👴 Old' },
  { id: 92,  label: 'OPEN',         ttsText: 'Open',            displayText: '🔓 Open' },
  { id: 93,  label: 'OR',           ttsText: 'Or',              displayText: '⁉️ Or' },
  { id: 94,  label: 'OUT',          ttsText: 'Out',             displayText: '📤 Out' },
  { id: 95,  label: 'OUTSIDE',      ttsText: 'Outside',         displayText: '🔳 Outside' },
  { id: 96,  label: 'PLEASE',       ttsText: 'Please',          displayText: '🤲 Please' },
  { id: 97,  label: 'POLICEMAN',    ttsText: 'Policeman',       displayText: '👮 Policeman' },
  { id: 98,  label: 'PRAY',         ttsText: 'Pray',            displayText: '🙏 Pray' },
  { id: 99,  label: 'PUT',          ttsText: 'Put',             displayText: '📌 Put' },
  { id: 100, label: 'REAL',         ttsText: 'Real',            displayText: '✅ Real' },
  { id: 101, label: 'RIGHT',        ttsText: 'Right',           displayText: '➡️ Right' },
  { id: 102, label: 'SAD',          ttsText: 'Sad',             displayText: '😢 Sad' },
  { id: 103, label: 'SAFE',         ttsText: 'Safe',            displayText: '🛡️ Safe' },
  { id: 104, label: 'SCHOOL',       ttsText: 'School',          displayText: '🏫 School' },
  { id: 105, label: 'SISTER',       ttsText: 'Sister',          displayText: '👧 Sister' },
  { id: 106, label: 'SLOW',         ttsText: 'Slow',            displayText: '🐢 Slow' },
  { id: 107, label: 'SMALL',        ttsText: 'Small',           displayText: '🔬 Small' },
  { id: 108, label: 'SORRY',        ttsText: 'Sorry',           displayText: '✊ Sorry' },
  { id: 109, label: 'STOP',         ttsText: 'Stop',            displayText: '🛑 Stop' },
  { id: 110, label: 'TAKE',         ttsText: 'Take',            displayText: '🫳 Take' },
  { id: 111, label: 'THANK YOU',    ttsText: 'Thank you',       displayText: '🙏 Thank You' },
  { id: 112, label: 'THEIR',        ttsText: 'Their',           displayText: '👥 Their' },
  { id: 113, label: 'THERE',        ttsText: 'There',           displayText: '📍 There' },
];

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

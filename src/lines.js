// Shout lines. `en` = Hinglish subtitle (also used by English TTS voices),
// `hi` = Devanagari for Hindi text-to-speech voices.
// All lines are original writing - no dialogue copied from any TV show.

export const START_LINES = [
  { en: 'Aura farming karega?! RUK JA!', hi: 'ऑरा फार्मिंग करेगा?! रुक जा!' },
];

// When you hit something and Ma'am closes in
export const HIT_LINES = [
  { en: 'NALLA!', hi: 'नल्ला!' },
  { en: 'NAKAARA!', hi: 'नकारा!' },
  { en: 'Nalla nakaara kahin ka!', hi: 'नल्ला नकारा कहीं का!' },
  { en: 'Dekh ke chal, nalle!', hi: 'देख के चल, नल्ले!' },
  { en: 'Gaay se takra gaya? NAKAARA!', hi: 'गाय से टकरा गया? नकारा!' },
];

// Constant yelling while she is close behind you
export const CHASE_LINES = [
  { en: 'NALLA! NAKAARA!', hi: 'नल्ला! नकारा!' },
  { en: 'Ruk ja! Tere papa ko bataungi!', hi: 'रुक जा! तेरे पापा को बताऊंगी!' },
  { en: 'Rizz se pet nahi bharta!', hi: 'रिज़ से पेट नहीं भरता!' },
  { en: 'No cap ka matlab bata pehle!', hi: 'नो कैप का मतलब बता पहले!' },
  { en: 'Homework kaun karega, tera aura?', hi: 'होमवर्क कौन करेगा, तेरा ऑरा?' },
  { en: 'Chappal dekhi hai meri?!', hi: 'चप्पल देखी है मेरी?!' },
  { en: 'Bhaag kahan raha hai, nalle?!', hi: 'भाग कहाँ रहा है, नल्ले?!' },
  { en: 'Sigma-wigma sab nikal dungi!', hi: 'सिग्मा विग्मा सब निकाल दूंगी!' },
];

// Faint shouts from far behind
export const FAR_LINES = [
  { en: '...nallaaaa...', hi: 'नल्लाआआ' },
  { en: '...main aa rahi hoon...', hi: 'मैं आ रही हूँ' },
  { en: '...nakaaraaa...', hi: 'नकाराआआ' },
];

export const OVERDOSE_LINES = [
  { en: 'Aura overdose ho raha hai tera!', hi: 'ऑरा ओवरडोज़ हो रहा है तेरा!' },
];

export const CAUGHT_LINES = [
  { en: 'PAKAD LIYA! Ab bata, kitna aura hai?', hi: 'पकड़ लिया! अब बता, कितना ऑरा है?' },
  { en: 'Mil gaya nalla! Chal class mein!', hi: 'मिल गया नल्ला! चल क्लास में!' },
  { en: 'Bas! Ab sirf chappal ka aura!', hi: 'बस! अब सिर्फ चप्पल का ऑरा!' },
];

export const PHONE_LINE = { en: 'Haan ji... haan... ek minute...', hi: 'हाँ जी... हाँ... एक मिनट' };

// Result titles by distance (metres)
export const TITLES = [
  [0, 'Certified Nalla'],
  [300, 'Nakaara No. 1'],
  [700, 'Thoda Theek Hai'],
  [1200, 'Sanskaari Beta'],
  [2000, 'Aura God 👑'],
];

export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Recorded voice clips (put the files in public/audio/).
// `text` is the subtitle shown while that clip plays - set it to what the clip actually says.
// When these load, they replace the text-to-speech voice for all of Ma'am's shouts.
export const VOICE_CLIPS = [
  { file: 'audio1.mp3', text: 'NALLA!' },
  { file: 'audio2.mp3', text: 'NAKAARA!' },
  { file: 'audio3.mp3', text: 'Nalla nakaara kahin ka!' },
  { file: 'audio4.mp3', text: 'Ruk ja! Tere papa ko bataungi!' },
  { file: 'audio5.mp3', text: 'Aura farming karega?!' },
];

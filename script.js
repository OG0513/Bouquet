/* ============================================================================
   I LOVE YOU x 117 LANGUAGES  -  A BOUQUET MADE ENTIRELY OF TEXT
   ----------------------------------------------------------------------------
   Vanilla JavaScript + Three.js (loaded from a CDN). No build step, no backend.
   Every petal, leaf and stem particle is a real piece of text ("I love you" in
   one of 117 languages) drawn from a canvas-generated texture atlas and
   rendered with GPU instancing (one draw call for all text particles).

   Sections
     1. Configuration & quality presets
     2. Multilingual dataset (117 languages)
     3. Small math helpers
     4. Procedural bouquet geometry (flower species, stems, leaves, band, floaters)
     5. Text atlas (canvas) & shaders
     6. Renderer, bloom, camera, timeline
     7. Interface, touch controls, main loop
   ============================================================================ */

// ---------------------------------------------------------------------------
// 1. CONFIGURATION
// ---------------------------------------------------------------------------
const THREE_VERSION = '0.160.0';
// Optional override (e.g. to self-host Three.js): set window.ROSE_THREE_URLS before loading this file.
const THREE_SOURCES = (window.ROSE_THREE_URLS && window.ROSE_THREE_URLS.length)
  ? window.ROSE_THREE_URLS
  : [
      `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.js`,
      `https://unpkg.com/three@${THREE_VERSION}/build/three.module.js`,
      'https://cdnjs.cloudflare.com/ajax/libs/three.js/r160/three.module.min.js'
    ];

const END_TIME = 30;           // seconds - length of the cinematic sequence
const REF_ASPECT = 9 / 16;     // camera framing is authored for a 9:16 portrait screen

// Quality presets. "high" keeps ~22,000 text particles; "ultra" doubles it to ~44,000.
const QUALITY = {
  low:    { label: 'Low',    count: 8000,  maxDpr: 1.0, maxPixels: 0.95e6, msaa: 0, bloom: 0, cell: [256, 32], aniso: 2, scatter: 0.9 },
  medium: { label: 'Medium', count: 14000, maxDpr: 1.5, maxPixels: 2.0e6,  msaa: 2, bloom: 1, cell: [512, 64], aniso: 4, scatter: 1.0 },
  high:   { label: 'High',   count: 22000, maxDpr: 2.0, maxPixels: 3.6e6,  msaa: 4, bloom: 2, cell: [512, 64], aniso: 8, scatter: 1.0 },
  // Ultra doubles the text: smaller phrases, finer petal rows and a sharper silhouette. Same pixel budget as High.
  ultra:  { label: 'Ultra',  count: 44000, maxDpr: 2.0, maxPixels: 3.6e6,  msaa: 4, bloom: 2, cell: [512, 64], aniso: 8, scatter: 1.0 }
};

// ---------------------------------------------------------------------------
// 2. MULTILINGUAL DATASET  -  "I love you" in 117 languages
//    [language name, native text, script key]
// ---------------------------------------------------------------------------
const LANGS = [
  ['English', 'I love you', 'latin'],
  ['Spanish', 'Te amo', 'latin'],
  ['French', "Je t'aime", 'latin'],
  ['German', 'Ich liebe dich', 'latin'],
  ['Italian', 'Ti amo', 'latin'],
  ['Portuguese', 'Eu te amo', 'latin'],
  ['Dutch', 'Ik hou van jou', 'latin'],
  ['Swedish', 'Jag älskar dig', 'latin'],
  ['Norwegian', 'Jeg elsker deg', 'latin'],
  ['Danish', 'Jeg elsker dig', 'latin'],
  ['Finnish', 'Minä rakastan sinua', 'latin'],
  ['Icelandic', 'Ég elska þig', 'latin'],
  ['Faroese', 'Eg elski teg', 'latin'],
  ['Polish', 'Kocham cię', 'latin'],
  ['Czech', 'Miluji tě', 'latin'],
  ['Slovak', 'Ľúbim ťa', 'latin'],
  ['Slovenian', 'Ljubim te', 'latin'],
  ['Croatian', 'Volim te', 'latin'],
  ['Serbian', 'Волим те', 'cyrillic'],
  ['Hungarian', 'Szeretlek', 'latin'],
  ['Romanian', 'Te iubesc', 'latin'],
  ['Albanian', 'Të dua', 'latin'],
  ['Estonian', 'Ma armastan sind', 'latin'],
  ['Latvian', 'Es tevi mīlu', 'latin'],
  ['Lithuanian', 'Aš tave myliu', 'latin'],
  ['Maltese', 'Inħobbok', 'latin'],
  ['Catalan', "T'estimo", 'latin'],
  ['Galician', 'Quérote', 'latin'],
  ['Basque', 'Maite zaitut', 'latin'],
  ['Occitan', "T'aimi", 'latin'],
  ['Corsican', 'Ti tengu caru', 'latin'],
  ['Luxembourgish', 'Ech hunn dech gär', 'latin'],
  ['Frisian', 'Ik hâld fan dy', 'latin'],
  ['Afrikaans', 'Ek is lief vir jou', 'latin'],
  ['Irish', 'Tá grá agam duit', 'latin'],
  ['Scottish Gaelic', 'Tha gaol agam ort', 'latin'],
  ['Welsh', "Rwy'n dy garu di", 'latin'],
  ['Breton', 'Da garout a ran', 'latin'],
  ['Cornish', "My a'th kar", 'latin'],
  ['Manx', 'Ta graih aym ort', 'latin'],
  ['Esperanto', 'Mi amas vin', 'latin'],
  ['Russian', 'Я тебя люблю', 'cyrillic'],
  ['Ukrainian', 'Я тебе кохаю', 'cyrillic'],
  ['Belarusian', 'Я цябе кахаю', 'cyrillic'],
  ['Bulgarian', 'Обичам те', 'cyrillic'],
  ['Macedonian', 'Те сакам', 'cyrillic'],
  ['Greek', "Σ' αγαπώ", 'greek'],
  ['Armenian', 'Ես քեզ սիրում եմ', 'armenian'],
  ['Georgian', 'მიყვარხარ', 'georgian'],
  ['Turkish', 'Seni seviyorum', 'latin'],
  ['Azerbaijani', 'Mən səni sevirəm', 'latin'],
  ['Kazakh', 'Мен сені жақсы көремін', 'cyrillic'],
  ['Kyrgyz', 'Мен сени сүйөм', 'cyrillic'],
  ['Mongolian', 'Би чамд хайртай', 'cyrillic'],
  ['Tajik', 'Ман туро дӯст медорам', 'cyrillic'],
  ['Uzbek', 'Men seni sevaman', 'latin'],
  ['Turkmen', 'Men seni söýýärin', 'latin'],
  ['Arabic', 'أحبك', 'arabic'],
  ['Persian', 'دوستت دارم', 'arabic'],
  ['Urdu', 'میں تم سے محبت کرتا ہوں', 'arabic'],
  ['Uyghur', 'مەن سېنى ياخشى كۆرىمەن', 'arabic'],
  ['Kurdish', 'Ez te hez dikim', 'latin'],
  ['Hebrew', 'אני אוהב אותך', 'hebrew'],
  ['Yiddish', 'איך האב דיך ליב', 'hebrew'],
  ['Hindi', 'मैं तुमसे प्यार करता हूँ', 'devanagari'],
  ['Marathi', 'मी तुझ्यावर प्रेम करतो', 'devanagari'],
  ['Nepali', 'म तिमीलाई माया गर्छु', 'devanagari'],
  ['Bengali', 'আমি তোমাকে ভালোবাসি', 'bengali'],
  ['Assamese', 'মই তোমাক ভাল পাওঁ', 'bengali'],
  ['Gujarati', 'હું તને પ્રેમ કરું છું', 'gujarati'],
  ['Punjabi', 'ਮੈਂ ਤੈਨੂੰ ਪਿਆਰ ਕਰਦਾ ਹਾਂ', 'gurmukhi'],
  ['Odia', 'ମୁଁ ତୁମକୁ ଭଲ ପାଏ', 'oriya'],
  ['Tamil', 'நான் உன்னை காதலிக்கிறேன்', 'tamil'],
  ['Telugu', 'నేను నిన్ను ప్రేమిస్తున్నాను', 'telugu'],
  ['Kannada', 'ನಾನು ನಿನ್ನನ್ನು ಪ್ರೀತಿಸುತ್ತೇನೆ', 'kannada'],
  ['Malayalam', 'ഞാൻ നിന്നെ സ്നേഹിക്കുന്നു', 'malayalam'],
  ['Sinhala', 'මම ඔබට ආදරෙයි', 'sinhala'],
  ['Thai', 'ฉันรักคุณ', 'thai'],
  ['Lao', 'ຂ້ອຍຮັກເຈົ້າ', 'lao'],
  ['Khmer', 'ខ្ញុំស្រលាញ់អ្នក', 'khmer'],
  ['Burmese', 'ငါ မင်းကို ချစ်တယ်', 'myanmar'],
  ['Vietnamese', 'Anh yêu em', 'latin'],
  ['Indonesian', 'Aku cinta kamu', 'latin'],
  ['Malay', 'Saya cintakan awak', 'latin'],
  ['Filipino', 'Mahal kita', 'latin'],
  ['Cebuano', 'Gihigugma tika', 'latin'],
  ['Ilocano', 'Ay-ayaten ka', 'latin'],
  ['Javanese', 'Aku tresna kowe', 'latin'],
  ['Sundanese', 'Abdi bogoh ka anjeun', 'latin'],
  ['Chinese (Mandarin)', '我爱你', 'hans'],
  ['Cantonese', '我愛你', 'hant'],
  ['Japanese', '愛してる', 'jp'],
  ['Korean', '사랑해', 'kr'],
  ['Swahili', 'Nakupenda', 'latin'],
  ['Zulu', 'Ngiyakuthanda', 'latin'],
  ['Xhosa', 'Ndiyakuthanda', 'latin'],
  ['Shona', 'Ndinokuda', 'latin'],
  ['Yoruba', 'Mo nifẹ rẹ', 'latin'],
  ['Igbo', "Ahụrụ m gị n'anya", 'latin'],
  ['Hausa', 'Ina son ka', 'latin'],
  ['Twi', 'Me dɔ wo', 'latin'],
  ['Wolof', 'Dama la bëgg', 'latin'],
  ['Lingala', 'Nalingi yo', 'latin'],
  ['Amharic', 'እወድሃለሁ', 'ethiopic'],
  ['Somali', 'Waan ku jeclahay', 'latin'],
  ['Malagasy', 'Tiako ianao', 'latin'],
  ['Sesotho', 'Kea u rata', 'latin'],
  ['Setswana', 'Ke a go rata', 'latin'],
  ['Chichewa', 'Ndimakukonda', 'latin'],
  ['Kinyarwanda', 'Ndagukunda', 'latin'],
  ['Luganda', 'Nkwagala', 'latin'],
  ['Haitian Creole', 'Mwen renmen ou', 'latin'],
  ['Quechua', 'Munayki', 'latin'],
  ['Guarani', 'Rohayhu', 'latin'],
  ['Māori', 'Aroha ahau ki a koe', 'latin'],
  ['Hawaiian', 'Aloha au iā ʻoe', 'latin'],
  ['Samoan', 'Ou te alofa ia te oe', 'latin']
];
if (LANGS.length !== 117) console.warn('Expected 117 languages, found', LANGS.length);
const LANG_COUNT = LANGS.length;

// Font stacks per script. "web" = Google Fonts family that is loaded on demand;
// scripts without "web" rely on the fonts built into the device (CJK etc.).
const SERIF = "'Cormorant Garamond', 'Noto Serif', Georgia, 'Times New Roman', serif";
const SANS = "'Noto Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const SCRIPT_FONT = {
  latin:      { fam: SERIF, w: 600, web: 'Cormorant Garamond' },
  cyrillic:   { fam: SERIF, w: 600, web: 'Cormorant Garamond' },
  greek:      { fam: SANS,  w: 500, web: 'Noto Sans' },
  arabic:     { fam: "'Noto Naskh Arabic', 'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif", w: 600, web: 'Noto Naskh Arabic', rtl: true },
  hebrew:     { fam: "'Noto Sans Hebrew', 'Arial Hebrew', Arial, sans-serif", w: 500, web: 'Noto Sans Hebrew', rtl: true },
  devanagari: { fam: "'Noto Sans Devanagari', 'Nirmala UI', 'Kohinoor Devanagari', sans-serif", w: 500, web: 'Noto Sans Devanagari' },
  bengali:    { fam: "'Noto Sans Bengali', 'Nirmala UI', 'Kohinoor Bangla', sans-serif", w: 500, web: 'Noto Sans Bengali' },
  gujarati:   { fam: "'Noto Sans Gujarati', 'Nirmala UI', 'Kohinoor Gujarati', sans-serif", w: 500, web: 'Noto Sans Gujarati' },
  gurmukhi:   { fam: "'Noto Sans Gurmukhi', 'Nirmala UI', 'Gurmukhi MN', sans-serif", w: 500, web: 'Noto Sans Gurmukhi' },
  oriya:      { fam: "'Noto Sans Oriya', 'Nirmala UI', 'Oriya Sangam MN', sans-serif", w: 500, web: 'Noto Sans Oriya' },
  tamil:      { fam: "'Noto Sans Tamil', 'Nirmala UI', 'Tamil Sangam MN', sans-serif", w: 500, web: 'Noto Sans Tamil' },
  telugu:     { fam: "'Noto Sans Telugu', 'Nirmala UI', 'Telugu Sangam MN', sans-serif", w: 500, web: 'Noto Sans Telugu' },
  kannada:    { fam: "'Noto Sans Kannada', 'Nirmala UI', 'Kannada Sangam MN', sans-serif", w: 500, web: 'Noto Sans Kannada' },
  malayalam:  { fam: "'Noto Sans Malayalam', 'Nirmala UI', 'Malayalam Sangam MN', sans-serif", w: 500, web: 'Noto Sans Malayalam' },
  sinhala:    { fam: "'Noto Sans Sinhala', 'Nirmala UI', 'Sinhala Sangam MN', sans-serif", w: 500, web: 'Noto Sans Sinhala' },
  thai:       { fam: "'Noto Sans Thai', 'Leelawadee UI', 'Thonburi', sans-serif", w: 500, web: 'Noto Sans Thai' },
  lao:        { fam: "'Noto Sans Lao', 'Leelawadee UI', 'Lao Sangam MN', sans-serif", w: 500, web: 'Noto Sans Lao' },
  khmer:      { fam: "'Noto Sans Khmer', 'Leelawadee UI', 'Khmer Sangam MN', sans-serif", w: 500, web: 'Noto Sans Khmer' },
  myanmar:    { fam: "'Noto Sans Myanmar', 'Myanmar Text', 'Myanmar Sangam MN', sans-serif", w: 500, web: 'Noto Sans Myanmar' },
  ethiopic:   { fam: "'Noto Sans Ethiopic', 'Nyala', 'Kefa', sans-serif", w: 500, web: 'Noto Sans Ethiopic' },
  georgian:   { fam: "'Noto Sans Georgian', 'Sylfaen', sans-serif", w: 500, web: 'Noto Sans Georgian' },
  armenian:   { fam: "'Noto Sans Armenian', 'Sylfaen', sans-serif", w: 500, web: 'Noto Sans Armenian' },
  hans:       { fam: "'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif", w: 500 },
  hant:       { fam: "'Noto Sans CJK TC', 'PingFang TC', 'Microsoft JhengHei', 'Noto Sans TC', sans-serif", w: 500 },
  jp:         { fam: "'Noto Sans CJK JP', 'Hiragino Sans', 'Yu Gothic', 'Meiryo', 'Noto Sans JP', sans-serif", w: 500 },
  kr:         { fam: "'Noto Sans CJK KR', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif", w: 500 }
};

// ---------------------------------------------------------------------------
// 3. MATH HELPERS
// ---------------------------------------------------------------------------
const TAU = Math.PI * 2;
const GOLDEN = 2.399963229728653;               // golden angle (radians) - petal phyllotaxis
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smoother = (x) => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const v3add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const v3sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const v3mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const v3dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const v3cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const v3len = (a) => Math.hypot(a[0], a[1], a[2]);
const v3norm = (a) => { const l = v3len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// Quaternion [x,y,z,w] from an orthonormal basis (text direction T, glyph-up B, facing N).
function quatFromBasis(T, B, N) {
  const m11 = T[0], m21 = T[1], m31 = T[2];
  const m12 = B[0], m22 = B[1], m32 = B[2];
  const m13 = N[0], m23 = N[1], m33 = N[2];
  const tr = m11 + m22 + m33;
  let x, y, z, w;
  if (tr > 0) {
    const s = 0.5 / Math.sqrt(tr + 1);
    w = 0.25 / s; x = (m32 - m23) * s; y = (m13 - m31) * s; z = (m21 - m12) * s;
  } else if (m11 > m22 && m11 > m33) {
    const s = 2 * Math.sqrt(1 + m11 - m22 - m33);
    w = (m32 - m23) / s; x = 0.25 * s; y = (m12 + m21) / s; z = (m13 + m31) / s;
  } else if (m22 > m33) {
    const s = 2 * Math.sqrt(1 + m22 - m11 - m33);
    w = (m13 - m31) / s; x = (m12 + m21) / s; y = 0.25 * s; z = (m23 + m32) / s;
  } else {
    const s = 2 * Math.sqrt(1 + m33 - m11 - m22);
    w = (m21 - m12) / s; x = (m13 + m31) / s; y = (m23 + m32) / s; z = 0.25 * s;
  }
  const l = Math.hypot(x, y, z, w) || 1;
  return [x / l, y / l, z / l, w / l];
}

// Palette (display-space sRGB, 0..1)
const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const PAL = {
  deep: hex(0xD93680), rose: hex(0xFF69A8), light: hex(0xFF9CC5), magenta: hex(0xE84A9B),
  pale: hex(0xFFC0D9), leaf: hex(0x258A55), dark: hex(0x105A37), mint: hex(0x8CF0BC), gold: hex(0xFFC247)
};

// ---------------------------------------------------------------------------
// 4. PROCEDURAL BOUQUET GEOMETRY
//    Every surface is a function P(u, s, state) -> [x, y, z] evaluated twice:
//    state 0 = closed bud, state 1 = open flower. The GPU interpolates between
//    the two, which is what makes each flower bloom. (Engine unchanged from the
//    rose version; the petal maths is now driven by a "species" description.)
// ---------------------------------------------------------------------------

// Linear lookup table along a curve parameter v in [0,1].
function makeTable(steps, rows) {
  return {
    steps, rows,
    at(v) {
      const f = clamp(v, 0, 1) * steps;
      const i = Math.min(steps - 1, Math.floor(f));
      const t = f - i;
      const a = rows[i], b = rows[i + 1], out = new Array(a.length);
      for (let k = 0; k < a.length; k++) out[k] = a[k] + (b[k] - a[k]) * t;
      return out;
    }
  };
}

// ---- Flower species -----------------------------------------------------------
// Each range is [inner/first petal, outer/last petal]. Angles are measured from the flower axis (radians).
const SPECIES = {
  rose: {            // kept from the previous version (spiral of 24 cupped petals)
    n: 24, whorl: false, len: [0.55, 1.55], lenPow: 0.85, wid: [0.50, 1.55], widPow: 0.8, r0: [0.04, 0.34], y0: [0.10, -0.26], y0Pow: 1.1,
    bud0: [0.10, 0.52], budCurl: [1.35, 0.80], open0: [0.14, 1.19], openPow: 0.95, tip: [-0.75, 0.65],
    ruffle: [0.008, 0.038], rfreq: [2, 4], vk: 0.42, vp: 2.3, fringe: 0, ffreq: 0, jit: 0.14, lift: [0.30, 0.50], fold: [0.6, 1.2], hwBase: 0.07, rmin: 0.30
  },
  carnation: {       // frilly, fringed, many-layered pom-pom
    n: 24, whorl: false, len: [0.50, 1.12], lenPow: 0.9, wid: [0.58, 1.12], widPow: 0.8, r0: [0.03, 0.26], y0: [0.14, -0.12], y0Pow: 1.0,
    bud0: [0.06, 0.40], budCurl: [1.25, 0.55], open0: [0.10, 1.15], openPow: 1.0, tip: [-1.25, 0.5],     // inner petals curl over the centre so the head has no hole
    ruffle: [0.02, 0.05], rfreq: [3, 6], vk: 0.30, vp: 2.0, fringe: 0.06, ffreq: 34, jit: 0.16, lift: [0.20, 0.40], fold: [0.4, 0.8], hwBase: 0.10, rmin: 0.25
  },
  lily: {            // six pointed, recurved tepals in two whorls
    n: 6, whorl: true, len: [1.0, 1.1], lenPow: 1, wid: [0.52, 0.44], widPow: 1, r0: [0.03, 0.03], y0: [0, 0], y0Pow: 1,
    bud0: [0.05, 0.08], budCurl: [0.20, 0.30], open0: [0.40, 0.50], openPow: 1, tip: [1.0, 1.15],
    ruffle: [0.01, 0.015], rfreq: [2, 3], vk: 0.90, vp: 1.35, fringe: 0, ffreq: 0, jit: 0.06, lift: [0.15, 0.25], fold: [1.2, 1.6], hwBase: 0.10, rmin: 0.16
  },
  bell: {            // purple bell-flower: narrow, tight, tips flare outward
    n: 6, whorl: true, len: [0.85, 0.90], lenPow: 1, wid: [0.40, 0.36], widPow: 1, r0: [0.03, 0.03], y0: [0, 0], y0Pow: 1,
    bud0: [0.04, 0.06], budCurl: [0.10, 0.15], open0: [0.16, 0.20], openPow: 1, tip: [0.80, 0.95],
    ruffle: [0.006, 0.010], rfreq: [2, 3], vk: 0.88, vp: 1.30, fringe: 0, ffreq: 0, jit: 0.05, lift: [0.10, 0.20], fold: [0.6, 0.9], hwBase: 0.10, rmin: 0.17
  }
};

function petalTheta(p, v, o) {
  const sp = p.sp, k = p.k;
  // closed bud: tips curl inward over the centre
  const thB = lerp(sp.bud0[0], sp.bud0[1], k) + p.jitter * 0.5 - lerp(sp.budCurl[0], sp.budCurl[1], k) * Math.pow(v, 1.7);
  if (!o) return thB;
  // open flower: outer petals splay, inner petals stay cupped; oa < 1 leaves the flower half-open (a bud)
  const thO = lerp(sp.open0[0], sp.open0[1], Math.pow(k, sp.openPow)) + p.jitter + lerp(sp.tip[0], sp.tip[1], smooth(0.05, 0.9, k)) * Math.pow(v, 1.9);
  return lerp(thB, thO, p.oa);
}

function makePetals(rng, sp, openAmt) {
  const petals = [];
  for (let i = 0; i < sp.n; i++) {
    const k = sp.whorl ? (i >= 3 ? 0.85 : 0.15) : (sp.n > 1 ? i / (sp.n - 1) : 0);
    const r = (a, pw) => lerp(a[0], a[1], pw === undefined ? k : Math.pow(k, pw));
    const p = {
      i, k, sp, oa: openAmt,
      phi: sp.whorl ? (i % 3) * TAU / 3 + (i >= 3 ? Math.PI / 3 : 0) + (rng() - 0.5) * 0.08 : i * GOLDEN + (rng() - 0.5) * 0.18,   // spiral phyllotaxis or two whorls
      len: r(sp.len, sp.lenPow) * (0.93 + rng() * 0.14),
      wid: r(sp.wid, sp.widPow) * (0.92 + rng() * 0.16),
      r0: r(sp.r0), y0: r(sp.y0, sp.y0Pow),
      ph1: rng() * TAU, ph2: rng() * TAU, ph3: rng() * TAU,
      ruffle: r(sp.ruffle) * (0.7 + rng() * 0.6),
      rfreq: sp.rfreq[0] + rng() * (sp.rfreq[1] - sp.rfreq[0]),
      jitter: (rng() - 0.5) * sp.jit,
      lift: sp.lift[0] + rng() * (sp.lift[1] - sp.lift[0]),
      fold: sp.fold[0] + rng() * (sp.fold[1] - sp.fold[0]),
      notch: rng()
    };
    p.tab = [0, 1].map((o) => {
      const steps = 40, rows = [];
      let rr = p.r0, y = p.y0;
      rows.push([rr, y, petalTheta(p, 0, o)]);
      for (let s = 1; s <= steps; s++) {
        const thm = petalTheta(p, (s - 0.5) / steps, o);
        rr += (p.len / steps) * Math.sin(thm);
        y += (p.len / steps) * Math.cos(thm);
        rows.push([Math.max(rr, 0.005), y, petalTheta(p, s / steps, o)]);
      }
      return makeTable(steps, rows);
    });
    petals.push(p);
  }
  return petals;
}

function petalVMax(p, u) {                                  // petal outline: rounded, pointed (lily) or fringed (carnation)
  const sp = p.sp, a = Math.abs(u);
  let v = 1 - sp.vk * Math.pow(a, sp.vp);
  v += 0.030 * Math.sin(5.1 * u + p.ph1) + 0.022 * Math.sin(11.3 * u + p.ph2) + 0.015 * Math.sin(23 * u + p.ph3);
  if (sp.fringe) v += sp.fringe * Math.sin(sp.ffreq * u + p.ph1) * smooth(0.15, 0.8, a + 0.2);
  v -= 0.05 * p.notch * Math.exp(-u * u * 40);
  return clamp(v, 0.12, 1.04);
}
function petalHW(p, v) {                                     // narrow claw, broad blade
  const sv = Math.sin(0.5 * Math.PI * Math.pow(clamp(v, 0, 1), 0.72));
  return 0.5 * p.wid * (p.sp.hwBase + (1 - p.sp.hwBase) * Math.pow(sv, 0.8));
}

function petalEval(p, u, s, o) {
  const vmax = petalVMax(p, u);
  const v = s * vmax;
  const hw = petalHW(p, v);
  const x = u * hw;
  const m = p.tab[o].at(v);
  const th = m[2];
  const a = clamp(x / Math.max(m[0], p.sp.rmin), -1.7, 1.7);   // wrap around the flower axis
  let off = p.lift * (o ? 0.55 : 0.30) * u * u * hw * (0.4 + 0.6 * smooth(0, 0.6, s));   // cupped edges
  off -= p.fold * Math.pow(1 - Math.min(1, Math.abs(u) * 1.7), 2) * p.len * 0.035;        // central fold
  const amp = p.ruffle * (o ? 1 : 0.25) * smooth(0.25, 0.95, s);                          // gentle ruffled rim
  off += amp * (Math.sin(p.rfreq * Math.PI * u + p.ph1 + 2.7 * s) + 0.25 * Math.sin(2.3 * p.rfreq * Math.PI * u + p.ph2));
  const rr = Math.max(0.005, m[0] - Math.cos(th) * off);
  const yy = m[1] + Math.sin(th) * off;
  const phi = p.phi + a;
  return [rr * Math.cos(phi), yy, rr * Math.sin(phi)];
}
// same surface, parametrised by true petal length v (0..1) instead of the rim-relative s
function petalEvalV(p, u, v, o) {
  return petalEval(p, u, clamp(v / petalVMax(p, u), 0, 1.15), o);
}

// ---- Surface helpers -------------------------------------------------------
function surfaceArea(fn, nu, ns, u0, u1, s0, s1) {
  let A = 0;
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < ns; j++) {
      const ua = lerp(u0, u1, i / nu), ub = lerp(u0, u1, (i + 1) / nu);
      const sa = lerp(s0, s1, j / ns), sb = lerp(s0, s1, (j + 1) / ns);
      const p00 = fn(ua, sa), p10 = fn(ub, sa), p01 = fn(ua, sb);
      A += v3len(v3cross(v3sub(p10, p00), v3sub(p01, p00)));
    }
  }
  return A;
}

// Local text frame at a surface point. dir = direction in (u,s) space the text should run along.
function frameAt(fn, u, s, dir, upHint) {
  const e = 0.012;
  const P = fn(u, s);
  const Tu = v3norm(v3sub(fn(u + e, s), fn(u - e, s)));
  const Ts = v3norm(v3sub(fn(u, s + e), fn(u, s - e)));
  let N = v3norm(v3cross(Tu, Ts));
  if (upHint && v3dot(N, upHint) < 0) N = v3mul(N, -1);
  let T = v3add(v3mul(Tu, dir[0]), v3mul(Ts, dir[1]));
  T = v3norm(v3sub(T, v3mul(N, v3dot(T, N))));
  const B = v3cross(N, T);
  return { P, T, B, N };
}

// ---- Leaves & sepals -------------------------------------------------------
function makeLeaf(S, az, len, wid, par) {
  const od = [Math.cos(az), 0, Math.sin(az)];
  const lt = v3norm(v3cross([0, 1, 0], od));
  const leaf = { S, od, lt, len, wid, par, tab: [] };
  for (let o = 0; o < 2; o++) {
    const pr = par[o], steps = 36, rows = [];
    let p = S.slice();
    const dirAt = (v) => { const b = pr.pitch - pr.bend * v * v; return [Math.cos(b) * od[0], Math.sin(b), Math.cos(b) * od[2], b]; };
    rows.push([p[0], p[1], p[2], dirAt(0)[3]]);
    for (let i = 1; i <= steps; i++) {
      const d = dirAt((i - 0.5) / steps);
      p = [p[0] + d[0] * len / steps, p[1] + d[1] * len / steps, p[2] + d[2] * len / steps];
      rows.push([p[0], p[1], p[2], dirAt(i / steps)[3]]);
    }
    leaf.tab.push(makeTable(steps, rows));
  }
  return leaf;
}
function leafProfile(v) {
  return Math.pow(Math.sin(Math.PI * Math.pow(clamp(v, 0, 1), 0.8)), 0.8) * (1 - 0.3 * v) * (1 + 0.04 * Math.sin(v * 70));
}
function leafEval(L, u, s, o) {
  const pr = L.par[o];
  const hw = L.wid * leafProfile(s) * pr.wscale;
  const x = u * hw;
  const m = L.tab[o].at(s), b = m[3];
  const D = [Math.cos(b) * L.od[0], Math.sin(b), Math.cos(b) * L.od[2]];
  const Nl = v3cross(D, L.lt);
  const lift = pr.fold * Math.abs(x) + 0.35 * x * x / Math.max(L.wid, 0.05);
  return [m[0] + L.lt[0] * x + Nl[0] * lift, m[1] + L.lt[1] * x + Nl[1] * lift, m[2] + L.lt[2] * x + Nl[2] * lift];
}


// ---- Stems (cubic Bezier, any number) ----------------------------------------------
function makeStem(P0, P1, P2, P3, rBase, rTop, swell) {
  const bez = (t) => {
    const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * P0[0] + b * P1[0] + c * P2[0] + d * P3[0], a * P0[1] + b * P1[1] + c * P2[1] + d * P3[1], a * P0[2] + b * P1[2] + c * P2[2] + d * P3[2]];
  };
  const n = 120, cum = [0];
  let prev = bez(0);
  for (let i = 1; i <= n; i++) { const c = bez(i / n); cum.push(cum[i - 1] + v3len(v3sub(c, prev))); prev = c; }
  const total = cum[n];
  const tauAt = (f) => {                                     // arc-length fraction -> curve parameter
    const target = clamp(f, 0, 1) * total;
    let lo = 0, hi = n;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] < target) lo = mid; else hi = mid; }
    return (lo + (target - cum[lo]) / ((cum[hi] - cum[lo]) || 1)) / n;
  };
  const radius = (f) => lerp(rBase, rTop, f) + (swell || 0) * Math.exp(-Math.pow((1 - f) / 0.06, 2));
  const frameAt = (f, a) => {
    const tau = tauAt(f), C = bez(tau);
    const T = v3norm(v3sub(bez(Math.min(1, tau + 0.004)), bez(Math.max(0, tau - 0.004))));   // points toward the flower
    const helper = Math.abs(T[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const n1 = v3norm(v3cross(T, helper)), n2 = v3cross(T, n1);
    const N = v3add(v3mul(n1, Math.cos(a)), v3mul(n2, Math.sin(a)));
    return { C, T, N, P: v3add(C, v3mul(N, radius(f))) };
  };
  return { total, bez, tauAt, radius, frameAt, pointAt: (f) => bez(tauAt(f)) };
}

// ---------------------------------------------------------------------------
//    BUILD ALL PARTICLES
// ---------------------------------------------------------------------------
class ParticleBuffers {
  constructor(n) {
    this.n = n; this.i = 0;
    ['start', 'bud', 'open', 'qB', 'qO', 'uv', 'col', 'meta'].forEach((k) => { this[k] = new Float32Array(n * 4); });
  }
  push(o) {
    const i = this.i++, j = i * 4;
    if (i >= this.n) return;
    this.start.set([o.start[0], o.start[1], o.start[2], o.delay], j);
    this.bud.set([o.pB[0], o.pB[1], o.pB[2], o.h], j);
    this.open.set([o.pO[0], o.pO[1], o.pO[2], o.aspect], j);
    this.qB.set(o.qB, j); this.qO.set(o.qO, j);
    this.uv.set(o.uv, j);
    this.col.set([o.col[0], o.col[1], o.col[2], o.ao], j);
    this.meta.set([o.kind, o.seed, o.bill, o.k], j);
  }
}

// Colour ramps per flower colour identity (display-space sRGB): base -> tip
const ramp = (stops, t) => {
  const x = clamp(t, 0, 1) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x));
  return mix3(stops[i], stops[i + 1], x - i);
};
const FLOWER_PAL = {
  coral:    [hex(0xA82424), hex(0xE5412F), hex(0xFF6A45), hex(0xFF9A78)],
  orange:   [hex(0xC9421A), hex(0xFF7A3C), hex(0xFFA45E), hex(0xFFC08A)],
  pink:     [hex(0xC93A66), hex(0xFF6F98), hex(0xFFA6BF), hex(0xFFD6E2)],
  white:    [hex(0xE9CBD6), hex(0xFFE9F0), hex(0xFFFFFF), hex(0xFFFFFF)],
  lilypink: [hex(0xD94A86), hex(0xFF8FBA), hex(0xFFC4DA), hex(0xFFEAF2)],
  lilylav:  [hex(0x7A55D6), hex(0xA98BF0), hex(0xCDBDFF), hex(0xEFE8FF)],
  purple:   [hex(0x5B38B8), hex(0x8663DC), hex(0xB39CF5), hex(0xD9CCFF)]
};

// The bouquet. O = where the flower sits on its stem, axis = direction the flower faces, s = size,
// oa = how open the flower finally gets (a low value keeps a closed bud), d0 = when it starts to form (0..~0.5),
// bs = when it starts to bloom (0..0.5 of the bloom phase).
const BOUQUET = [
  { sp: 'carnation', pal: 'coral',    O: [0.00, 3.00, 0.00],  axis: [0.05, 1, 0.12],  s: 0.72, oa: 1.0,  d0: 0.00, bs: 0.00 },
  { sp: 'lily',      pal: 'white',    O: [-1.05, 2.95, -0.45], axis: [-0.55, 1, -0.25], s: 0.90, oa: 1.0, d0: 0.10, bs: 0.06 },
  { sp: 'carnation', pal: 'pink',     O: [-0.70, 2.15, 0.65], axis: [-0.35, 1, 0.55], s: 0.62, oa: 1.0,  d0: 0.16, bs: 0.08 },
  { sp: 'carnation', pal: 'coral',    O: [1.15, 2.35, 0.30],  axis: [0.50, 1, 0.25],  s: 0.56, oa: 1.0,  d0: 0.22, bs: 0.14 },
  { sp: 'lily',      pal: 'lilypink', O: [0.35, 2.85, 0.75],  axis: [0.25, 0.9, 0.65], s: 0.82, oa: 1.0, d0: 0.20, bs: 0.12 },
  { sp: 'carnation', pal: 'orange',   O: [-1.75, 1.65, 0.20], axis: [-0.80, 1, 0.15], s: 0.56, oa: 1.0,  d0: 0.26, bs: 0.16 },
  { sp: 'carnation', pal: 'orange',   O: [0.95, 2.95, -0.85], axis: [0.30, 1, -0.45], s: 0.50, oa: 1.0,  d0: 0.32, bs: 0.22 },
  { sp: 'lily',      pal: 'lilylav',  O: [-0.15, 1.45, 1.05], axis: [0.0, 0.75, 1],   s: 0.80, oa: 1.0,  d0: 0.30, bs: 0.24 },
  { sp: 'carnation', pal: 'white',    O: [1.85, 1.35, 0.60],  axis: [0.90, 0.85, 0.35], s: 0.56, oa: 1.0, d0: 0.38, bs: 0.30 },
  { sp: 'bell',      pal: 'purple',   O: [0.65, 1.20, 0.80],  axis: [0.20, 1, 0.35],  s: 0.66, oa: 1.0,  d0: 0.40, bs: 0.32 },
  { sp: 'lily',      pal: 'white',    O: [0.95, 1.80, 1.00],  axis: [0.45, 0.8, 0.70], s: 0.70, oa: 1.0,  d0: 0.42, bs: 0.34 },
  { sp: 'bell',      pal: 'purple',   O: [2.00, 2.35, 0.05],  axis: [0.80, 0.85, 0.10], s: 0.62, oa: 1.0, d0: 0.46, bs: 0.38 },
  { sp: 'carnation', pal: 'pink',     O: [-1.55, 2.50, -0.60], axis: [-0.50, 1, -0.30], s: 0.42, oa: 0.18, d0: 0.14, bs: 0.50 }   // stays a closed pink bud
];
const BAND_Y = [-0.12, 0.30];                                // gold text band where all stems converge

// kind ids used by the shader: 0 flower / band, 1 stem, 2 leaf, 4 floating phrase, 5 close-up word
function buildParticles(N, atlas, seed) {
  const rng = mulberry32(seed || 1);
  const buf = new ParticleBuffers(N);
  const counts = { petal: 0, stem: 0, leaf: 0, band: 0, stamen: 0, floater: 0, hero: 0, flowers: BOUQUET.length };

  // shuffled "deck" so every language appears (almost) equally often
  let deck = [], deckPos = 0;
  const nextLang = () => {
    if (deckPos >= deck.length) {
      deck = Array.from({ length: LANG_COUNT }, (_, i) => i);
      for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
      deckPos = 0;
    }
    return deck[deckPos++];
  };
  // aspect ratio of the phrase that emit() will pick next (used to size quads before the phrase is assigned)
  const peekAspect = () => {
    if (deckPos >= deck.length) return 5;
    return atlas.aspect[deck[deckPos]] || 5;
  };
  const scatterStart = () => [(rng() * 2 - 1) * 7.5, -2.5 + rng() * 11.5, (rng() * 2 - 1) * 4.5 + (rng() < 0.2 ? 3 : 0)];

  function emit(o) {                                        // o: geometry + look; fills language data
    const lang = nextLang();
    o.uv = atlas.uv[lang];
    o.aspect = atlas.aspect[lang];
    o.seed = rng();
    buf.push(o);
  }
  const sizeFor = (areaPer, aspect, cov) => Math.sqrt(areaPer * cov / aspect) * (0.85 + rng() * 0.3);
  const roll = (f, e) => {                                  // tiny random roll around the facing axis
    const c = Math.cos(e), s = Math.sin(e);
    return { T: v3add(v3mul(f.T, c), v3mul(f.B, s)), B: v3sub(v3mul(f.B, c), v3mul(f.T, s)), N: f.N };
  };
  const bloomK = (start) => 1 - clamp(start / 0.55, 0, 1);  // shader: bloom starts at (1 - k) * 0.55

  // generic surface emitter (leaves, blades, band)
  function emitSurface(spec) {
    const areaPer = spec.area / spec.count;
    for (let n = 0; n < spec.count; n++) {
      const [u, s, dir, extra] = spec.sample();
      const fB = frameAt(spec.fnB, u, s, dir, spec.upHint);
      const fO = frameAt(spec.fnO, u, s, dir, spec.upHint);
      const e = (rng() - 0.5) * 0.18;
      const rB = roll(fB, e), rO = roll(fO, e);
      const look = spec.look(u, s, extra);
      const h = Math.min(spec.maxH || 0.09, sizeFor(areaPer, peekAspect(), spec.cov)) * (look.size || 1);
      emit({
        start: scatterStart(), delay: spec.delay(u, s),
        pB: fB.P, pO: fO.P, h,
        qB: quatFromBasis(rB.T, rB.B, rB.N), qO: quatFromBasis(rO.T, rO.B, rO.N),
        col: look.col, ao: look.ao, kind: spec.kind, bill: 0, k: spec.k
      });
    }
  }
  const greenLook = (vein) => {
    let c = mix3(PAL.dark, PAL.leaf, 0.35 + 0.65 * rng());
    c = mix3(c, PAL.mint, vein ? 0.55 : 0.10 + 0.12 * rng());
    return c;
  };
  // ovate leaf sampler with a midrib and lateral veins (same look as the rose's leaves)
  const veinedLeafSampler = () => {
    const r = rng();
    if (r < 0.10) return [(rng() - 0.5) * 0.05, 0.03 + rng() * 0.93, [0, 1]];
    if (r < 0.26) { const side = rng() < 0.5 ? -1 : 1, j = Math.floor(rng() * 5), q = rng() * 0.85; return [side * q, clamp(0.16 + 0.14 * j + 0.38 * q, 0.05, 0.95), [side, 0.38]]; }
    for (;;) { const u = rng() * 2 - 1, s = 0.03 + rng() * 0.94; if (rng() < leafProfile(s)) return [u, s, [1, 0]]; }
  };
  const emitLeaf = (L, count, o) => {
    const fnB = (u, s) => leafEval(L, u, s, 0), fnO = (u, s) => leafEval(L, u, s, 1);
    emitSurface({
      kind: 2, k: bloomK(o.bs), count, area: surfaceArea(fnO, 8, 12, -1, 1, 0.03, 0.97), cov: 2.0, maxH: o.maxH, fnB, fnO, upHint: [0, 1, 0],
      sample: o.sample, delay: () => clamp(o.d0 + rng() * 0.25, 0, 0.9),
      look: (u) => { const vein = Math.abs(u) < 0.04 && o.veins; return { col: greenLook(vein), ao: vein ? 1.0 : lerp(0.6, 1.0, rng()) }; }
    });
  };
  const emitStem = (stem, count, d0, maxH) => {
    const areaPer = stem.total * TAU * 0.03 / count;
    for (let n = 0; n < count; n++) {
      const f = rng(), a = rng() * TAU;
      const fr = stem.frameAt(f, a);
      const Bb = v3cross(fr.N, fr.T);
      const q = quatFromBasis(fr.T, Bb, fr.N);              // text runs along the stem
      const h = Math.min(maxH, sizeFor(areaPer, peekAspect(), 2.0));
      emit({
        start: scatterStart(), delay: clamp(d0 + rng() * 0.12, 0, 0.9), pB: fr.P, pO: fr.P, h, qB: q, qO: q,
        col: mix3(mix3(PAL.dark, PAL.leaf, rng()), PAL.mint, 0.18 + 0.22 * rng()), ao: lerp(0.65, 1.0, rng()),
        kind: 1, bill: 0, k: 0
      });
    }
  };

  // ---- particle budget (fractions of N so every quality tier keeps the same composition) ----
  const nHero = Math.max(24, Math.round(N * 0.0027));
  const nFloatTarget = Math.round(N * 0.04);
  const nBand = Math.round(N * 0.014), nBase = Math.round(N * 0.012);
  const nStemsAll = Math.round(N * 0.075), nSprigStem = Math.round(N * 0.020);
  const nSprigLeaf = Math.round(N * 0.115), nBlade = Math.round(N * 0.060);
  const nStamen = Math.round(N * 0.030);                 // filaments and anthers inside lilies and bells
  const nPetal = N - nHero - nFloatTarget - nBand - nBase - nStemsAll - nSprigStem - nSprigLeaf - nBlade - nStamen;

  // ---- flower heads: typeset rows of text on every petal ----------------------------------------
  const flowers = BOUQUET.map((d) => {
    const sp = SPECIES[d.sp];
    const petals = makePetals(rng, sp, d.oa);
    const area = petals.reduce((a, p) => a + surfaceArea((u, s) => petalEval(p, u, s, 1), 10, 10, -1, 1, 0.03, 0.97), 0) * d.s * d.s;
    const Y = v3norm(d.axis);
    const helper = Math.abs(Y[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1];
    let X = v3norm(v3cross(helper, Y)), Z = v3cross(X, Y);
    const spin = rng() * TAU, cs = Math.cos(spin), sn = Math.sin(spin);
    [X, Z] = [v3add(v3mul(X, cs), v3mul(Z, sn)), v3sub(v3mul(Z, cs), v3mul(X, sn))];
    const xf = (p) => [d.O[0] + d.s * (X[0] * p[0] + Y[0] * p[1] + Z[0] * p[2]), d.O[1] + d.s * (X[1] * p[0] + Y[1] * p[1] + Z[1] * p[2]), d.O[2] + d.s * (X[2] * p[0] + Y[2] * p[1] + Z[2] * p[2])];
    // slender-petalled species get extra particles so their text stays small enough to keep a crisp pointed outline
    const weight = d.sp === 'lily' ? 2.6 : d.sp === 'bell' ? 2.2 : 1;
    return { ...d, sp, petals, area: area * weight, X, Y, Z, xf };
  });
  const totalArea = flowers.reduce((a, f) => a + f.area, 0);
  const meanAsp = atlas.aspect.reduce((a, b) => a + b, 0) / atlas.aspect.length;

  flowers.forEach((F) => {
    const budget = Math.round(nPetal * F.area / totalArea);
    const rowExtent = (p, v) => {                            // lateral extent (local units) of the petal at length v
      const hw = petalHW(p, v);
      let uR = 0, uL = 0;
      while (uR < 0.96 && petalVMax(p, uR + 0.02) >= v) uR += 0.02;
      while (uL > -0.96 && petalVMax(p, uL - 0.02) >= v) uL -= 0.02;
      return { hw, xL: uL * hw, xR: uR * hw };
    };
    const countAt = (h) => {                                 // how many phrases fit on this flower at local text height h
      let n = 0;
      for (const p of F.petals) {
        const hv = h * 1.06 / p.len;
        for (let v = hv * 0.6; v < 1.0; v += hv) {
          const W = rowExtent(p, v), wd = W.xR - W.xL;
          if (wd > 0.05) n += Math.max(0, Math.floor(wd / (h * meanAsp * 1.02)));
        }
      }
      return n;
    };
    let lo = 0.004, hi = 0.25;
    for (let it = 0; it < 22; it++) { const mid = (lo + hi) / 2; if (countAt(mid) > budget * 0.96) lo = mid; else hi = mid; }
    const pal = FLOWER_PAL[F.pal];
    const emitFlower = (hLoc) => {
      const first = buf.i;
      F.petals.forEach((p) => {
        const fnB = (u, v) => F.xf(petalEvalV(p, u, v, 0)), fnO = (u, v) => F.xf(petalEvalV(p, u, v, 1));
        const hv = hLoc * 1.06 / p.len, kl = bloomK(F.bs + (1 - p.k) * 0.06);
        for (let v = hv * (0.45 + rng() * 0.3); v < 1.0; v += hv) {
          const r = rowExtent(p, v);
          if (r.xR - r.xL < 0.05) continue;
          let x = r.xL + rng() * 0.25 * hLoc * meanAsp;
          for (;;) {
            const asp = peekAspect(), hq = hLoc * (0.96 + rng() * 0.08), w = hq * asp;
            if (x + w * 0.65 > r.xR) break;
            const u = clamp((x + w / 2) / r.hw, -0.97, 0.97);
            x += w * 1.02;
            const sRel = clamp(v / petalVMax(p, u), 0, 1);
            const fB = frameAt(fnB, u, v, [1, 0]), fO = frameAt(fnO, u, v, [1, 0]);
            const fluffy = F.sp === SPECIES.carnation || F.sp === SPECIES.rose;
            let tone = fluffy ? 0.20 + 0.58 * sRel + 0.22 * p.k : 0.15 + 0.85 * Math.pow(sRel, 0.8);
            if (p.tOff === undefined) p.tOff = (rng() - 0.5) * 0.24 + ((Math.floor(p.k * 6) % 2) ? 0.10 : -0.08);   // alternate rings are a shade apart                          // every petal gets its own tone so layers separate
            tone += p.tOff + 0.07 * Math.sin(u * (fluffy ? 26 : 18) + p.ph1);                // plus fine veins running along the petal
            const edge = Math.max(smooth(0.82, 0.97, Math.abs(u)), smooth(0.90, 1.0, sRel));
            tone += 0.05 * edge;
            if (fluffy) tone += 0.14 * smooth(0.88, 1.0, sRel);                              // pale, light-catching fringe tips
            else if (Math.abs(u) < 0.09) tone += 0.18;                                       // bright midrib of lily and bell petals
            let c = ramp(pal, tone + (rng() - 0.5) * 0.16);
            if (F.sp === SPECIES.lily && sRel < 0.55 && rng() < 0.10) c = mix3(ramp(pal, 0), [0.55, 0.18, 0.16], 0.5);   // lily speckles near the throat
            const ao = fluffy ? lerp(0.30, 1.0, smooth(0, 0.6, sRel)) * lerp(0.62, 1.0, Math.pow(p.k, 0.6)) : lerp(0.45, 1.0, smooth(0, 0.5, sRel));   // dark where a petal tucks under the one in front
            emit({
              start: scatterStart(), delay: clamp(F.d0 + (1 - p.k) * 0.10 + rng() * 0.10, 0, 0.9),
              pB: fB.P, pO: fO.P, h: hq * F.s,
              qB: quatFromBasis(fB.T, fB.B, fB.N), qO: quatFromBasis(fO.T, fO.B, fO.N),
              col: c, ao, kind: 0, bill: 0, k: kl
            });
          }
        }
      });
      // bright outline: a row of text following the rim of every petal, so each petal reads as its own shape
      F.petals.forEach((p) => {
        const fnB = (u, v) => F.xf(petalEvalV(p, u, v, 0)), fnO = (u, v) => F.xf(petalEvalV(p, u, v, 1));
        const kl = bloomK(F.bs + (1 - p.k) * 0.06), rimTone = F.pal === 'white' ? 0.02 : 0.93;
        let uu = -0.93;
        while (uu < 0.93) {
          const asp = peekAspect(), hq = hLoc * 1.0, w = hq * asp;
          const vm = petalVMax(p, uu), slope = (petalVMax(p, uu + 0.02) - petalVMax(p, uu - 0.02)) / 0.04;
          const v0 = vm * 0.965, hw = Math.max(petalHW(p, v0), 0.04);
          const step = Math.hypot(hw, p.len * slope);                 // world length of the rim per unit u
          const du = Math.max(0.01, w / step);
          const uc = clamp(uu + du / 2, -0.95, 0.95);
          uu += du * 1.04;
          const v = petalVMax(p, uc) * 0.965, dir = [Math.max(petalHW(p, v), 0.04), p.len * slope];
          const fB = frameAt(fnB, uc, v, dir), fO = frameAt(fnO, uc, v, dir);
          const off = v3mul(fO.N, 0.006 * F.s);                       // sit just above the last row of text
          emit({
            start: scatterStart(), delay: clamp(F.d0 + (1 - p.k) * 0.10 + rng() * 0.10, 0, 0.9),
            pB: v3add(fB.P, v3mul(fB.N, 0.006 * F.s)), pO: v3add(fO.P, off), h: hq * F.s,
            qB: quatFromBasis(fB.T, fB.B, fB.N), qO: quatFromBasis(fO.T, fO.B, fO.N),
            col: mix3(ramp(FLOWER_PAL[F.pal], rimTone + (rng() - 0.5) * 0.08), F.pal === 'white' ? [0.85, 0.62, 0.72] : [1, 0.96, 0.92], F.pal === 'white' ? 0.35 : 0.14), ao: 1.0, kind: 0, bill: 0, k: kl
          });
        }
      });
      return buf.i - first;
    };
    // lay the flower out; if it lands outside its budget, rewind and retry with a corrected text size
    let hLoc = hi;
    for (let attempt = 0; attempt < 5; attempt++) {
      const start = buf.i, n = emitFlower(hLoc);
      if ((n <= budget * 1.02 && n >= budget * 0.94) || attempt === 4) break;
      buf.i = start;
      hLoc = clamp(hLoc * clamp(Math.sqrt(Math.max(n, 1) / (budget * 0.98)), 0.5, 2), 0.004, 0.3);   // bounded correction
    }
  });
  counts.petal = buf.i;
  const afterPetals = buf.i;

  // ---- stamens: curved filaments tipped with rust-gold anthers inside the lilies and bells (they swing out as the flower opens) ----
  {
    const bearers = flowers.filter((F) => F.sp === SPECIES.lily || F.sp === SPECIES.bell);
    const nFil = bearers.reduce((a, F) => a + (F.sp === SPECIES.lily ? 6 : 3), 0);
    const perFil = Math.max(8, Math.floor(nStamen / nFil));
    bearers.forEach((F) => {
      const lily = F.sp === SPECIES.lily, nf = lily ? 6 : 3;
      const base = v3add(F.O, v3mul(F.Y, 0.05 * F.s));
      for (let j = 0; j < nf; j++) {
        const a = j * TAU / nf + 0.4, R = v3add(v3mul(F.X, Math.cos(a)), v3mul(F.Z, Math.sin(a)));
        const lenO = lily ? 0.95 : 0.70, spread = lily ? 0.32 : 0.12;
        const tipO = v3add(F.O, v3mul(v3add(v3mul(F.Y, lenO), v3mul(R, spread)), F.s));
        const tipB = v3add(F.O, v3mul(v3add(v3mul(F.Y, lenO * 0.62), v3mul(R, 0.02)), F.s));
        const mk = (tip) => makeStem(base, v3add(base, v3mul(F.Y, 0.35 * F.s)), v3sub(tip, v3mul(F.Y, 0.25 * F.s)), tip, 0.010, 0.008, 0.028);
        const sB = mk(tipB), sO = mk(tipO), kl = bloomK(F.bs + 0.05);
        for (let n = 0; n < perFil; n++) {
          const anther = n >= perFil * 0.72;
          const f = anther ? 0.90 + rng() * 0.10 : rng() * 0.88, ang = rng() * TAU;
          const fB = sB.frameAt(f, ang), fO = sO.frameAt(f, ang);
          const qB = quatFromBasis(fB.T, v3cross(fB.N, fB.T), fB.N), qO = quatFromBasis(fO.T, v3cross(fO.N, fO.T), fO.N);
          emit({
            start: scatterStart(), delay: clamp(F.d0 + 0.15 + rng() * 0.10, 0, 0.9), pB: fB.P, pO: fO.P, h: anther ? 0.026 : 0.012, qB, qO,
            col: anther ? mix3([0.78, 0.33, 0.10], [0.95, 0.55, 0.15], rng()) : mix3([0.85, 0.92, 0.62], [1.0, 1.0, 0.85], rng() * 0.5),
            ao: 0.95, kind: 3, bill: 0, k: kl
          });
        }
      }
    });
    counts.stamen = buf.i - afterPetals;
  }


  // ---- stems: one per flower, all converging at the band ------------------------------------------
  const stems = flowers.map((F) => {
    const ang = Math.atan2(F.O[2], F.O[0]);
    const B = [Math.cos(ang) * 0.10 + (rng() - 0.5) * 0.05, BAND_Y[1], Math.sin(ang) * 0.10 + (rng() - 0.5) * 0.05];
    const end = v3sub(F.O, v3mul(F.Y, 0.06));
    const dy = end[1] - B[1];
    const P1 = [B[0] + (end[0] - B[0]) * 0.15, B[1] + dy * 0.45, B[2] + (end[2] - B[2]) * 0.15];
    const P2 = v3sub(end, v3mul(F.Y, 0.40 * dy));
    return makeStem(B, P1, P2, end, 0.034, 0.030, F.sp === SPECIES.carnation ? 0.032 : 0.016);
  });
  const stemTotal = stems.reduce((a, s) => a + s.total, 0);
  stems.forEach((st, i) => emitStem(st, Math.round(nStemsAll * st.total / stemTotal), Math.max(0, flowers[i].d0 * 0.8 + 0.02), 0.03));
  // the single stem that continues below the band
  emitStem(makeStem([0, -1.7, 0], [0, -1.1, 0.02], [0, -0.5, 0], [0, BAND_Y[0] + 0.05, 0], 0.075, 0.075, 0), nBase, 0.25, 0.04);

  // ---- grass-like blades along the flower stems ------------------------------------------------------
  const blades = [];
  stems.forEach((st, i) => { blades.push([i, 0.38 + rng() * 0.15]); if (i % 3 === 0) blades.push([i, 0.62 + rng() * 0.15]); });
  blades.forEach(([i, f]) => {
    const st = stems[i], C = st.pointAt(f);
    const az = Math.atan2(C[2], C[0]) + (rng() - 0.5) * 1.6;
    const S = v3add(C, [Math.cos(az) * 0.03, 0, Math.sin(az) * 0.03]);
    const L = makeLeaf(S, az, 0.85 + rng() * 0.45, 0.06 + rng() * 0.03, [
      { pitch: 1.35, bend: 0.10, fold: 0.30, wscale: 0.5 },
      { pitch: 0.85, bend: 0.95, fold: 0.15, wscale: 1.0 }
    ]);
    emitLeaf(L, Math.floor(nBlade / blades.length), {
      bs: 0.28, d0: 0.40 + flowers[i].d0 * 0.4, maxH: 0.028, veins: false,
      sample: () => { for (;;) { const u = rng() * 2 - 1, s = 0.03 + rng() * 0.94; if (rng() < leafProfile(s)) return [u, s, [0, 1]]; } }   // text runs along the blade
    });
  });
  counts.stem = buf.i - afterPetals - counts.stamen;

  // ---- fern-like sprigs with small veined leaves fanning out below the flowers ----------------------
  const nSprigs = 9, leavesPerSprig = 8;
  for (let j = 0; j < nSprigs; j++) {
    const az = j * TAU / nSprigs + 0.3 + (rng() - 0.5) * 0.3, len = 1.5 + rng() * 0.9;
    const dx = Math.cos(az), dz = Math.sin(az);
    const S0 = [dx * 0.05, BAND_Y[1] + 0.05, dz * 0.05];
    const tip = [dx * len, 0.55 + rng() * 0.8, dz * len];
    const sprig = makeStem(S0, [dx * 0.45, 0.85, dz * 0.45], [dx * len * 0.65, tip[1] + 0.35, dz * len * 0.65], tip, 0.013, 0.009, 0);
    emitStem(sprig, Math.round(nSprigStem / nSprigs), 0.45 + rng() * 0.2, 0.02);
    for (let l = 0; l < leavesPerSprig; l++) {
      const f = 0.22 + 0.74 * (l + 0.5) / leavesPerSprig, side = l % 2 ? 1 : -1;
      const C = sprig.pointAt(f), laz = az + side * (1.1 + rng() * 0.4);
      const L = makeLeaf(C, laz, 0.36 + rng() * 0.16, 0.13 + rng() * 0.04, [
        { pitch: 1.2, bend: 0.20, fold: 0.7, wscale: 0.55 },
        { pitch: 0.30, bend: 0.65, fold: 0.45, wscale: 1.0 }
      ]);
      emitLeaf(L, Math.floor(nSprigLeaf / (nSprigs * leavesPerSprig)), { bs: 0.30, d0: 0.45 + rng() * 0.3, maxH: 0.03, veins: true, sample: veinedLeafSampler });
    }
  }
  counts.leaf = buf.i - afterPetals - counts.stamen - counts.stem;

  // ---- gold text band that holds the stems together ----------------------------------------------
  {
    const bandEval = (u, s) => {                             // a = -u*pi keeps the surface normal pointing outward
      const a = -u * Math.PI, y = lerp(BAND_Y[0], BAND_Y[1], s), r = 0.36 + 0.10 * s;
      return [r * Math.cos(a), y, r * Math.sin(a)];
    };
    emitSurface({
      kind: 3, k: 1, count: nBand, area: 2 * Math.PI * 0.41 * (BAND_Y[1] - BAND_Y[0]), cov: 1.6, maxH: 0.032, fnB: bandEval, fnO: bandEval,
      sample: () => [rng() * 2 - 1, 0.04 + rng() * 0.92, [1, 0]],
      delay: () => 0.50 + rng() * 0.15,
      look: () => ({ col: mix3(PAL.gold, [1, 0.92, 0.62], rng() * 0.5), ao: 0.95 })
    });
    counts.band = nBand;
  }

  // ---- floating phrases around the bouquet (they absorb whatever is left of the budget) ----------
  const floatCols = [FLOWER_PAL.coral[3], FLOWER_PAL.coral[2], FLOWER_PAL.pink[2], FLOWER_PAL.pink[3], FLOWER_PAL.orange[3]];
  const nFloat = Math.max(0, N - buf.i - nHero);
  for (let n = 0; n < nFloat; n++) {
    const r = 2.8 + Math.pow(rng(), 0.7) * 7.0, th = rng() * TAU, ph = Math.acos(2 * rng() - 1);
    const pos = [r * Math.sin(ph) * Math.cos(th), 1.6 + r * Math.cos(ph) * 1.1, r * Math.sin(ph) * Math.sin(th)];
    emit({
      start: pos, delay: 0, pB: pos, pO: pos, h: 0.030 + Math.pow(rng(), 2.5) * 0.065,
      qB: [0, 0, 0, 1], qO: [0, 0, 0, 1], col: floatCols[Math.floor(rng() * floatCols.length)], ao: 1,
      kind: 4, bill: 1, k: 0.50 + rng() * 0.45            // k = opacity for floaters
    });
  }
  counts.floater = nFloat;

  // ---- large close-up words (pale teal / white), only visible during the macro shots --------------
  for (let n = 0; n < nHero; n++) {
    const r = 0.4 + Math.pow(rng(), 0.8) * 1.9, th = rng() * TAU;
    const pos = [r * Math.cos(th), 0.5 + rng() * 2.9, r * Math.sin(th)];
    emit({
      start: pos, delay: 0, pB: pos, pO: pos, h: 0.045 + rng() * 0.06,
      qB: [0, 0, 0, 1], qO: [0, 0, 0, 1], col: rng() < 0.7 ? [0.58, 0.90, 0.84] : [0.95, 0.98, 0.97], ao: 1,
      kind: 5, bill: 1, k: 0.55 + rng() * 0.4
    });
  }
  counts.hero = nHero;

  return { buf, counts, total: Math.min(buf.i, N) };
}

// ---------------------------------------------------------------------------
// 5. TEXT ATLAS  (canvas 2D -> one texture holding all 117 phrases)
// ---------------------------------------------------------------------------
async function loadWebFonts(timeoutMs) {
  if (!document.fonts || !document.fonts.load) return;
  const groups = new Map();                                   // font family -> { weight, sample text }
  for (const [, text, key] of LANGS) {
    const sf = SCRIPT_FONT[key];
    if (!sf.web) continue;
    const g = groups.get(sf.web) || { w: sf.w, text: '' };
    g.text += text + ' ';
    groups.set(sf.web, g);
  }
  const jobs = [];
  groups.forEach((g, fam) => { jobs.push(document.fonts.load(`${g.w} 48px "${fam}"`, g.text).catch(() => null)); });
  await Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, timeoutMs))]);
}

function buildAtlas(cellW, cellH) {
  const cols = 4, rows = 32;                                  // 128 cells >= 117 languages
  const W = cols * cellW, H = rows * cellH;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  const uv = [], aspect = [];
  for (let i = 0; i < LANG_COUNT; i++) {
    const text = LANGS[i][1], sf = SCRIPT_FONT[LANGS[i][2]];
    const cx = (i % cols) * cellW + cellW / 2, cy = Math.floor(i / cols) * cellH + cellH / 2;
    let px = cellH * 0.60, tw = 0, fa = 0, fd = 0;
    for (let it = 0; it < 4; it++) {
      ctx.font = `${sf.w} ${px}px ${sf.fam}`;
      ctx.direction = sf.rtl ? 'rtl' : 'ltr';
      const m = ctx.measureText(text);
      tw = m.width;
      fa = m.fontBoundingBoxAscent !== undefined ? m.fontBoundingBoxAscent : px * 0.95;
      fd = m.fontBoundingBoxDescent !== undefined ? m.fontBoundingBoxDescent : px * 0.30;
      const sc = Math.min(1, (cellH * 0.80) / (fa + fd), (cellW - 24) / (tw + 0.36 * px));
      if (sc >= 0.999) break;
      px *= sc * 0.99;
    }
    const baseline = cy + (fa - fd) / 2;                      // centre the font box in the cell
    ctx.lineWidth = Math.max(0.6, px * 0.03);
    ctx.fillText(text, cx, baseline);
    ctx.strokeText(text, cx, baseline);                       // slight emboldening keeps tiny text legible
    const halfW = Math.min(cellW / 2 - 2, tw / 2 + 0.18 * px), halfH = 0.40 * cellH;
    uv.push([(cx - halfW) / W, 1 - (cy + halfH) / H, (cx + halfW) / W, 1 - (cy - halfH) / H]);
    aspect.push(halfW / halfH);
  }
  return { canvas, uv, aspect, W, H };
}

// ---------------------------------------------------------------------------
// 5b. SHADERS
// ---------------------------------------------------------------------------
const TEXT_VERT = /* glsl */`
attribute vec4 aStart;   // xyz scattered start position, w = convergence delay (0..1)
attribute vec4 aBud;     // xyz target in the closed bud, w = quad height
attribute vec4 aOpen;    // xyz target in the open rose,  w = quad aspect (width / height)
attribute vec4 aQB;      // orientation quaternion in the bud
attribute vec4 aQO;      // orientation quaternion in the open rose
attribute vec4 aUV;      // atlas rectangle (u0, v0, u1, v1)
attribute vec4 aCol;     // rgb colour, a = ambient occlusion
attribute vec4 aMeta;    // x kind, y seed, z billboard, w layer (or opacity for floaters)

uniform float uTime;     // free running clock (drift)
uniform float uT;        // timeline seconds
uniform float uForm;     // 0..1 particles converge into the bud
uniform float uBloom;    // 0..1 the rose opens
uniform float uBreath;   // 0..1 gentle petal motion
uniform float uHero;     // 0..1 close-up words visible
uniform float uScatter;  // size multiplier of the scattered text
uniform vec4  uCamQ;     // camera orientation (for camera-facing text)

varying vec2 vUv;
varying vec2 vQ;
varying vec3 vColor;
varying float vAlpha;
varying float vBack;

vec3 qrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float ease5(float x) { x = clamp(x, 0.0, 1.0); return x * x * x * (x * (x * 6.0 - 15.0) + 10.0); }

void main() {
  float kind = aMeta.x, seed = aMeta.y, kl = aMeta.w;
  bool floater = kind > 3.5;
  bool hero = kind > 4.5;
  float s1 = fract(seed * 7.31), s2 = fract(seed * 13.7), s3 = fract(seed * 3.73), s4 = fract(seed * 5.71);

  float tIn = floater ? 0.3 + seed * 3.5 : (s1 > 0.78 ? 0.1 + seed * 2.2 : 0.3 + seed * 4.0 + aStart.w * 5.0);   // when this phrase first appears (a fifth of them from the start; later flowers and greenery come in later)
  float vis = hero ? uHero : smoothstep(tIn, tIn + 0.8, uT);

  vec3 pos; vec4 q; vec3 nrm;
  float e = 0.0, sizeK = 1.0, stretch = 1.0, op = 1.0;

  if (floater) {
    vec3 p = aStart.xyz;
    float sp = 0.10 + 0.22 * s1;
    p += vec3(sin(uTime * sp + seed * 40.0), cos(uTime * sp * 0.8 + seed * 23.0), sin(uTime * sp * 0.6 + seed * 11.0)) * (0.2 + 0.5 * s3);
    float ang = uTime * 0.02 * (0.5 + s2);
    float ca = cos(ang), sa = sin(ang);
    p.xz = vec2(ca * p.x - sa * p.z, sa * p.x + ca * p.z);
    pos = p; q = uCamQ; nrm = qrot(uCamQ, vec3(0.0, 0.0, 1.0));
    op = kl * smoothstep(1.5, 4.5, length((viewMatrix * vec4(pos, 1.0)).xyz));   // never let a word blot out the lens
    if (hero) op = kl * smoothstep(0.25, 0.8, length((viewMatrix * vec4(pos, 1.0)).xyz));
  } else {
    // 1) scattered, streaming text
    float w = 0.25 + 0.9 * s1, ph = 6.2831 * s2, amp = 1.2 + 2.6 * s3;
    vec3 s = aStart.xyz;
    s.xz *= mix(1.0, 0.8, smoothstep(2.5, 6.0, uT));              // drift toward the centre
    s.x += sin(uTime * w + ph) * amp;
    s.y += sin(uTime * w * 0.6 + ph * 1.7) * 0.35;
    s.z += cos(uTime * w * 0.5 + ph) * 0.6;
    float vx = cos(uTime * w + ph) * amp * w;

    // 2) convergence into the bud (each flower has its own start delay), 3) bloom
    float f = clamp((uForm - aStart.w * 0.7) / 0.3, 0.0, 1.0);
    e = ease5(f);
    float b = ease5((uBloom - (1.0 - kl) * 0.55) / 0.45);          // every flower opens on its own schedule
    vec3 tgt = mix(aBud.xyz, aOpen.xyz, b);
    vec4 qB = aQB, qO = aQO;
    if (dot(qB, qO) < 0.0) qO = -qO;
    vec4 qs = normalize(mix(qB, qO, b));
    nrm = qrot(qs, vec3(0.0, 0.0, 1.0));

    // gentle breathing of the petals
    float br = sin(uTime * 0.9 + seed * 40.0 + tgt.x * 1.3 + tgt.z * 1.1);
    tgt += nrm * br * 0.014 * uBreath * (1.0 - step(0.5, kind));

    vec3 dv = tgt - s;
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), dv) + vec3(1e-5));
    pos = mix(s, tgt, e) + side * length(dv) * 0.18 * sin(3.14159265 * e);   // curved flight path

    // text faces the camera while scattered, then settles onto the surface
    vec4 qc = uCamQ;
    if (dot(qc, qs) < 0.0) qs = -qs;
    q = normalize(mix(qc, qs, smoothstep(0.55, 0.97, e)));      // stay camera-facing (readable) in flight, settle on arrival
    // text seen at a grazing angle turns into a hairline: lean it slightly toward the camera (continuous, no popping)
    float fc = abs(dot(nrm, normalize(cameraPosition - pos)));
    float graze = (1.0 - smoothstep(0.04, 0.40, fc)) * (kind < 0.5 ? 0.25 : 0.55) * smoothstep(0.5, 1.0, e);
    if (dot(qc, q) < 0.0) qc = -qc;
    q = normalize(mix(q, qc, graze));
    stretch = 1.0 + min(abs(vx) * 0.20, 1.0) * (1.0 - e);
    sizeK = mix(uScatter * (0.6 + 1.1 * s4), 1.0, e);
  }

  float h = aBud.w * sizeK;
  vec2 lp = position.xy * vec2(h * aOpen.w * stretch, h);
  vec3 world = pos + qrot(q, vec3(1.0, 0.0, 0.0)) * lp.x + qrot(q, vec3(0.0, 1.0, 0.0)) * lp.y;
  vec4 mv = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mv;
  vUv = mix(aUV.xy, aUV.zw, position.xy + 0.5);
  vQ = position.xy + 0.5;
  vBack = (kind < 0.5 && !floater) ? 0.94 : 0.0;     // petals are opaque sheets with text on them, so front petals hide the ones behind

  // lighting: inner face of a petal is pale, the back is deeper; soft key light + rim; depth fog
  vec3 V = normalize(cameraPosition - pos);
  float facing = dot(nrm, V);
  vec3 base = aCol.rgb;
  vec3 c = mix(base * vec3(0.82, 0.68, 0.74), base, smoothstep(-0.12, 0.28, facing));
  float diff = abs(dot(nrm, normalize(vec3(0.35, 0.85, 0.55))));
  c *= (0.55 + 0.55 * diff) * (0.62 + 0.38 * aCol.w) * (kind < 0.5 ? 1.28 : 1.0);
  float rim = pow(1.0 - abs(facing), 3.0);
  c += ((kind < 0.5 || kind > 2.5) ? vec3(1.0, 0.42, 0.55) : vec3(0.35, 1.0, 0.70)) * rim * 0.11 * aCol.w;   // red back-light on petals, green on leaves
  c += vec3(0.07, 0.012, 0.015) * aCol.w;                                                                      // faint red room ambient
  c = min(c, vec3(0.96));                                              // never blow the flowers out
  c *= 1.0 - 0.75 * smoothstep(14.0, 38.0, length(mv.xyz));
  if (!floater) c = mix(base * 1.05, c, smoothstep(0.15, 0.85, e));   // scattered text is bright and flat, like the reference
  if (floater) c = base * (0.85 + 0.3 * s3);
  vColor = c;
  // only ~1 in 5 phrases is visible while still scattered; the rest materialise as they gather into their flower
  float flight = (s1 > 0.78) ? 1.0 : smoothstep(0.0, 0.40, e);
  vAlpha = vis * op * (floater ? 1.0 : flight * mix(0.85, 1.0, e));
}`;

const TEXT_FRAG = /* glsl */`
uniform sampler2D uMap;
uniform float uBias;
varying vec2 vUv;
varying vec2 vQ;
varying vec3 vColor;
varying float vAlpha;
varying float vBack;
void main() {
  float ta = clamp(texture2D(uMap, vUv, uBias).a * 1.3, 0.0, 1.0);
  // petals: a deeper-toned sheet (feathered at the quad edge) carries bright text, giving solid, readable petal surfaces
  float sheet = vBack * smoothstep(0.0, 0.18, min(vQ.y, 1.0 - vQ.y)) * smoothstep(0.0, 0.04, min(vQ.x, 1.0 - vQ.x));
  float a = max(ta, sheet) * vAlpha;
  vec3 col = clamp(mix(vColor * (vBack > 0.5 ? 0.72 : 0.46), vColor * (vBack > 0.5 ? 1.10 : 1.0), ta), 0.0, 1.0);   // petals: solid tone with the text printed on it
  #if A2C
    if (a < 0.02) discard;
    gl_FragColor = vec4(col, a);
  #else
    if (a < 0.42) discard;
    gl_FragColor = vec4(col, 1.0);
  #endif
}`;

// Ambient layer (soft sprites, NOT text): dust, bokeh discs and falling petals. One draw call.
const STAR_VERT = /* glsl */`
attribute float aSize;
attribute float aPhase;
attribute float aKind;     // 0 dust, 1 bokeh, 2 falling petal
uniform float uTime;
uniform float uPx;
varying float vA;
varying float vK;
varying float vR;
void main() {
  vec3 p = position;
  if (aKind > 1.5) {
    float fall = 0.30 + 0.25 * fract(aPhase * 3.1);
    p.y = mod(p.y - uTime * fall + 3.0, 10.0) - 3.0;
    p.x += sin(uTime * 0.7 + aPhase * 6.0) * 0.5;
    p.z += cos(uTime * 0.5 + aPhase * 4.0) * 0.4;
  } else if (aKind > 0.5) {
    p += vec3(sin(uTime * 0.07 + aPhase * 9.0), cos(uTime * 0.05 + aPhase * 7.0) * 0.6, sin(uTime * 0.06 + aPhase * 5.0)) * 0.8;
  } else {
    p += vec3(sin(uTime * 0.2 + aPhase * 11.0), cos(uTime * 0.17 + aPhase * 5.0), sin(uTime * 0.13 + aPhase * 3.0)) * 0.25;
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uPx * clamp(9.0 / max(-mv.z, 1.0), 0.6, 2.2);
  vK = aKind;
  vR = aPhase * 6.2831 + uTime * (0.5 + aPhase);
  vA = aKind > 1.5 ? 0.85 : (aKind > 0.5 ? 0.10 : 0.30 + 0.30 * sin(uTime * 0.6 + aPhase * 20.0));
}`;
const STAR_FRAG = /* glsl */`
varying float vA;
varying float vK;
varying float vR;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float a; vec3 col;
  if (vK > 1.5) {                                   // petal: small rotating ellipse
    float c = cos(vR), s = sin(vR);
    vec2 r = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    a = smoothstep(0.5, 0.3, length(r * vec2(1.0, 2.4)));
    col = vec3(1.0, 0.62, 0.72);
  } else if (vK > 0.5) {                            // bokeh: soft disc, slightly brighter rim
    float d = length(q);
    a = smoothstep(0.5, 0.42, d) * (0.55 + 0.45 * smoothstep(0.25, 0.48, d));
    col = vec3(0.95, 0.32, 0.38);
  } else {
    a = smoothstep(0.5, 0.1, length(q));
    col = vec3(1.0, 0.90, 0.92);
  }
  gl_FragColor = vec4(col, a * vA);
}`;

// Atmosphere: red horizon wall (sky dome), red-lit floor, and a glow behind the bouquet.
const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() { vDir = normalize(position); gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }`;
const SKY_FRAG = /* glsl */`
uniform float uGlow;
varying vec3 vDir;
void main() {
  float h = vDir.y - 0.17;                          // horizon sits above the flowers, like the reference
  vec3 col = vec3(0.016, 0.005, 0.009);
  float band = smoothstep(-0.02, 0.05, h) * (1.0 - smoothstep(0.10, 0.40, h));
  col += vec3(0.24, 0.035, 0.045) * band * (0.55 + 0.45 * uGlow);
  col += vec3(0.07, 0.010, 0.016) * smoothstep(0.0, 0.5, h) * (1.0 - smoothstep(0.5, 1.0, h));
  col += vec3(0.035, 0.005, 0.009) * smoothstep(0.0, -0.3, h);
  gl_FragColor = vec4(col, 1.0);
}`;
const GLOW_VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const HALO_FRAG = /* glsl */`
uniform float uGlow;
varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float g = pow(clamp(1.0 - r, 0.0, 1.0), 2.2);
  gl_FragColor = vec4(vec3(0.85, 0.16, 0.16) * g * 0.30 * uGlow, 1.0);
}`;
const FLOOR_FRAG = /* glsl */`
uniform float uGlow;
varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float g = pow(clamp(1.0 - r, 0.0, 1.0), 1.6);
  gl_FragColor = vec4(vec3(0.45, 0.05, 0.06) * g * 0.40 * uGlow, 1.0);
}`;

// full-screen passes used by the bloom
const FS_VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const BRIGHT_FRAG = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThreshold;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb
         + texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  c *= 0.25;
  float m = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c * smoothstep(uThreshold, uThreshold + 0.3, m), 1.0);
}`;
const BLUR_FRAG = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uDir;
varying vec2 vUv;
void main() {
  vec3 s = texture2D(tSrc, vUv).rgb * 0.2270270270;
  s += (texture2D(tSrc, vUv + uDir * 1.3846153846).rgb + texture2D(tSrc, vUv - uDir * 1.3846153846).rgb) * 0.3162162162;
  s += (texture2D(tSrc, vUv + uDir * 3.2307692308).rgb + texture2D(tSrc, vUv - uDir * 3.2307692308).rgb) * 0.0702702703;
  gl_FragColor = vec4(s, 1.0);
}`;
const COMPOSE_FRAG = /* glsl */`
uniform sampler2D tScene; uniform sampler2D tB1; uniform sampler2D tB2;
uniform float uS1; uniform float uS2;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tScene, vUv).rgb + texture2D(tB1, vUv).rgb * uS1 + texture2D(tB2, vUv).rgb * uS2;
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;   // de-banding dither
  gl_FragColor = vec4(c, 1.0);
}`;

// ---------------------------------------------------------------------------
// 6. RENDERER, BLOOM, CAMERA, TIMELINE
// ---------------------------------------------------------------------------
let THREE = null;
const $ = (sel) => document.querySelector(sel);
const fmt = (n) => Math.round(n).toLocaleString('en-US');

async function loadThree() {
  let lastErr = null;
  for (const url of THREE_SOURCES) {
    try { return await import(url); } catch (err) { lastErr = err; console.warn('Three.js failed to load from', url, err); }
  }
  throw lastErr || new Error('Three.js could not be loaded');
}

const S = {                                   // application state
  quality: 'high', T: 0, clock: 0, playing: true, ended: false, autoCam: true,
  off: { az: 0, el: 0, zoom: 1, ty: 0 }, lastTouch: 0, idleUI: false,
  world: null, post: null, stars: null, atmo: null, atlasCache: null,
  fpsAcc: 0, fpsN: 0, fpsTimer: 0, fpsLow: 0, askedQuality: {},
  w: 1, h: 1, dpr: 1, aspect: 1, busy: false
};
let renderer, scene, camera, canvas;

// ---- text atlas texture (cached so it is never rebuilt needlessly) ----------
function getAtlas(q) {
  const key = q.cell.join('x');
  if (S.atlasCache && S.atlasCache.key === key) return S.atlasCache;
  if (S.atlasCache) { S.atlasCache.tex.dispose(); S.atlasCache = null; }
  const atlas = buildAtlas(q.cell[0], q.cell[1]);
  const tex = new THREE.CanvasTexture(atlas.canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(q.aniso, renderer.capabilities.getMaxAnisotropy());
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  S.atlasCache = { key, atlas, tex };
  return S.atlasCache;
}

// ---- the instanced text mesh -------------------------------------------------
function buildWorld(qKey) {
  const q = QUALITY[qKey];
  const { atlas, tex } = getAtlas(q);
  const built = buildParticles(q.count, atlas, 20240214);
  const b = built.buf;

  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute('position', base.attributes.position);
  const add = (name, arr) => geo.setAttribute(name, new THREE.InstancedBufferAttribute(arr, 4));
  add('aStart', b.start); add('aBud', b.bud); add('aOpen', b.open); add('aQB', b.qB); add('aQO', b.qO);
  add('aUV', b.uv); add('aCol', b.col); add('aMeta', b.meta);
  geo.instanceCount = built.total;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -3, 0), 100);

  const mat = new THREE.ShaderMaterial({
    vertexShader: TEXT_VERT, fragmentShader: TEXT_FRAG,
    uniforms: {
      uMap: { value: tex }, uBias: { value: -0.4 },
      uTime: { value: 0 }, uT: { value: 0 }, uForm: { value: 0 }, uBloom: { value: 0 }, uBreath: { value: 0 }, uHero: { value: 0 },
      uScatter: { value: q.scatter }, uCamQ: { value: new THREE.Vector4(0, 0, 0, 1) }
    },
    defines: { A2C: q.msaa > 0 ? 1 : 0 },
    side: THREE.DoubleSide, transparent: false, depthWrite: true, depthTest: true,
    alphaToCoverage: q.msaa > 0
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);
  base.dispose();
  return { mesh, geo, mat, count: built.total, counts: built.counts, q };
}
function disposeWorld() {
  if (!S.world) return;
  scene.remove(S.world.mesh);
  S.world.geo.dispose(); S.world.mat.dispose();
  S.world = null;
}

// Ambient layer (soft sprites, not text): dust motes, bokeh discs and falling petals around the bouquet.
function buildStars() {
  const nDust = 220, nBokeh = 22, nPetal = 36, n = nDust + nBokeh + nPetal;
  const pos = new Float32Array(n * 3), size = new Float32Array(n), ph = new Float32Array(n), kind = new Float32Array(n);
  const rng = mulberry32(99);
  for (let i = 0; i < n; i++) {
    const k = i < nDust ? 0 : i < nDust + nBokeh ? 1 : 2;
    kind[i] = k; ph[i] = rng();
    if (k === 2) {                                           // petals fall inside a box around the bouquet
      pos[i * 3] = (rng() * 2 - 1) * 6; pos[i * 3 + 1] = -3 + rng() * 10; pos[i * 3 + 2] = (rng() * 2 - 1) * 6;
      size[i] = 9 + rng() * 9;
    } else {
      const r = (k === 1 ? 4 : 6) + rng() * (k === 1 ? 10 : 20), th = rng() * TAU, p = Math.acos(2 * rng() - 1);
      pos[i * 3] = r * Math.sin(p) * Math.cos(th); pos[i * 3 + 1] = 2 + r * Math.cos(p) * 0.8; pos[i * 3 + 2] = r * Math.sin(p) * Math.sin(th);
      size[i] = k === 1 ? 40 + rng() * 80 : 1.2 + rng() * 1.8;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  const mat = new THREE.ShaderMaterial({
    vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  return { pts, geo, mat };
}

// Atmosphere: red horizon wall that follows the camera, a red-lit floor, and a glow behind the flowers.
const BOUQUET_CENTER = [0, 1.9, 0];
function buildAtmosphere() {
  const uGlow = { value: 0.35 };
  const mk = (frag, vert, extra) => new THREE.ShaderMaterial(Object.assign({ vertexShader: vert, fragmentShader: frag, uniforms: { uGlow } }, extra));
  const skyGeo = new THREE.SphereGeometry(80, 32, 16);
  const sky = new THREE.Mesh(skyGeo, mk(SKY_FRAG, SKY_VERT, { side: THREE.BackSide, depthWrite: false, depthTest: false }));
  sky.renderOrder = -10; sky.frustumCulled = false;
  const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const haloGeo = new THREE.PlaneGeometry(1, 1);
  const halo = new THREE.Mesh(haloGeo, mk(HALO_FRAG, GLOW_VERT, additive));
  halo.scale.set(13, 13, 1); halo.frustumCulled = false; halo.renderOrder = -5;
  const floorGeo = new THREE.CircleGeometry(11, 48);
  const floor = new THREE.Mesh(floorGeo, mk(FLOOR_FRAG, GLOW_VERT, Object.assign({ side: THREE.DoubleSide }, additive)));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.75; floor.frustumCulled = false; floor.renderOrder = -6;
  scene.add(sky, floor, halo);
  return { sky, halo, floor, uGlow, geos: [skyGeo, haloGeo, floorGeo], mats: [sky.material, halo.material, floor.material] };
}
const _dir = { x: 0, y: 0, z: 0 };

// ---- bloom (own minimal implementation: no addons required) ---------------------
function createPost(q) {
  const fsGeo = new THREE.BufferGeometry();
  fsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const fsMesh = new THREE.Mesh(fsGeo, null);
  fsMesh.frustumCulled = false;
  const fsScene = new THREE.Scene(); fsScene.add(fsMesh);
  const fsCam = new THREE.Camera();
  const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
  const T = (v) => ({ value: v });
  const mBright = pass(BRIGHT_FRAG, { tSrc: T(null), uTexel: T(new THREE.Vector2()), uThreshold: T(0.55) });
  const mBlur = pass(BLUR_FRAG, { tSrc: T(null), uDir: T(new THREE.Vector2()) });
  const mCompose = pass(COMPOSE_FRAG, { tScene: T(null), tB1: T(null), tB2: T(null), uS1: T(q.bloom === 2 ? 0.42 : 0.55), uS2: T(q.bloom === 2 ? 0.38 : 0) });
  const rtOpts = { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
  const rtScene = new THREE.WebGLRenderTarget(4, 4, { ...rtOpts, depthBuffer: true, samples: q.msaa });
  const small = () => new THREE.WebGLRenderTarget(4, 4, { ...rtOpts, depthBuffer: false });
  const a1 = small(), b1 = small(), a2 = small(), b2 = small();
  const dim = { w: 4, h: 4 };

  const draw = (mat, target) => { fsMesh.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); };
  const blur = (src, tmp, w, h) => {
    mBlur.uniforms.tSrc.value = src.texture; mBlur.uniforms.uDir.value.set(1 / w, 0); draw(mBlur, tmp);
    mBlur.uniforms.tSrc.value = tmp.texture; mBlur.uniforms.uDir.value.set(0, 1 / h); draw(mBlur, src);
  };
  return {
    setSize(w, h) {
      dim.w = w; dim.h = h;
      rtScene.setSize(w, h);
      const w1 = Math.max(2, Math.ceil(w / 4)), h1 = Math.max(2, Math.ceil(h / 4));
      const w2 = Math.max(2, Math.ceil(w / 8)), h2 = Math.max(2, Math.ceil(h / 8));
      a1.setSize(w1, h1); b1.setSize(w1, h1); a2.setSize(w2, h2); b2.setSize(w2, h2);
    },
    render(sc, cam) {
      const w1 = a1.width, h1 = a1.height, w2 = a2.width, h2 = a2.height;
      renderer.setRenderTarget(rtScene);
      renderer.render(sc, cam);
      mBright.uniforms.tSrc.value = rtScene.texture; mBright.uniforms.uTexel.value.set(1 / dim.w, 1 / dim.h);
      draw(mBright, a1);
      blur(a1, b1, w1, h1);
      if (q.bloom === 2) {
        mBlur.uniforms.tSrc.value = a1.texture; mBlur.uniforms.uDir.value.set(0, 0); draw(mBlur, a2);   // bilinear down-sample
        blur(a2, b2, w2, h2);
      }
      mCompose.uniforms.tScene.value = rtScene.texture;
      mCompose.uniforms.tB1.value = a1.texture;
      mCompose.uniforms.tB2.value = q.bloom === 2 ? a2.texture : a1.texture;
      draw(mCompose, null);
    },
    dispose() {
      [rtScene, a1, b1, a2, b2].forEach((r) => r.dispose());
      [mBright, mBlur, mCompose].forEach((m) => m.dispose());
      fsGeo.dispose();
    }
  };
}

// ---- sizing ----------------------------------------------------------------------
function applySize() {
  const q = QUALITY[S.quality];
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  let dpr = Math.min(window.devicePixelRatio || 1, q.maxDpr);
  dpr = Math.min(dpr, Math.sqrt(q.maxPixels / (w * h)));          // hard pixel budget for tablets / phones
  dpr = Math.max(0.5, dpr);
  S.w = w; S.h = h; S.dpr = dpr; S.aspect = w / h;
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = S.aspect;
  camera.updateProjectionMatrix();
  if (S.post) { const v = renderer.getDrawingBufferSize(new THREE.Vector2()); S.post.setSize(v.x, v.y); }
  if (S.stars) S.stars.mat.uniforms.uPx.value = dpr;
}

// ---- camera script (az, el, distance, target-y) authored for a 9:16 portrait screen ----------
const CAM_KEYS = [
  [0.0, 0.00, 0.06, 13.5, 2.0],     // floating text, first bud
  [4.0, 0.12, 0.08, 13.0, 2.1],
  [10.0, 0.50, 0.14, 12.5, 2.0],    // flowers forming
  [15.0, 1.10, 0.20, 12.0, 1.9],    // bouquet revealed
  [19.0, 2.00, 0.26, 8.5, 2.0],     // orbit
  [22.0, 2.85, 0.16, 3.6, 2.2],     // closing in on the lilies and carnations
  [25.0, 3.55, 0.08, 1.7, 1.6],     // macro: text on stems and leaves
  [27.0, 4.20, 0.16, 5.0, 1.8],     // pull back
  [30.0, 6.38, 0.10, 12.3, 1.7]     // final composition
];
const CAM_TAN = CAM_KEYS.map((k, i) => {
  const p = CAM_KEYS[Math.max(0, i - 1)], n = CAM_KEYS[Math.min(CAM_KEYS.length - 1, i + 1)], dt = (n[0] - p[0]) || 1;
  return [1, 2, 3, 4].map((c) => (n[c] - p[c]) / dt);
});
function sampleCam(t, out) {
  t = clamp(t, 0, END_TIME);
  let i = 0;
  while (i < CAM_KEYS.length - 2 && t > CAM_KEYS[i + 1][0]) i++;
  const a = CAM_KEYS[i], b = CAM_KEYS[i + 1], dt = b[0] - a[0], u = clamp((t - a[0]) / dt, 0, 1);
  const u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  for (let c = 0; c < 4; c++) out[c] = h00 * a[c + 1] + h10 * dt * CAM_TAN[i][c] + h01 * b[c + 1] + h11 * dt * CAM_TAN[i + 1][c];
  out[2] = Math.max(0.8, out[2]);
}
const camScripted = [0, 0, 10, 0], camFrozen = [0, 0, 10, 0], camPose = { az: 0, el: 0.1, dist: 10, ty: -1.6, init: false };

function updateCamera(dt) {
  sampleCam(S.T, camScripted);
  const src = S.autoCam ? camScripted : camFrozen;
  const distScale = Math.max(1, REF_ASPECT / S.aspect);          // keep the subject inside narrower screens
  const sway = S.autoCam && S.ended ? Math.sin(S.clock * 0.15) * 0.18 : 0;
  const desAz = src[0] + S.off.az + sway + Math.sin(S.clock * 0.31) * 0.012;
  const desEl = clamp(src[1] + S.off.el + Math.cos(S.clock * 0.23) * 0.008, -0.35, 1.5);
  const desDist = Math.max(0.35, src[2] * distScale * S.off.zoom);
  const desTy = src[3] + S.off.ty;
  const k = camPose.init ? 1 - Math.exp(-dt * 7) : 1;
  camPose.init = true;
  camPose.az += (desAz - camPose.az) * k; camPose.el += (desEl - camPose.el) * k;
  camPose.dist += (desDist - camPose.dist) * k; camPose.ty += (desTy - camPose.ty) * k;
  const ce = Math.cos(camPose.el);
  camera.position.set(ce * Math.sin(camPose.az) * camPose.dist, camPose.ty + Math.sin(camPose.el) * camPose.dist, ce * Math.cos(camPose.az) * camPose.dist);
  camera.lookAt(0, camPose.ty, 0);
  camera.updateMatrixWorld();
}

// ---- timeline -> shader uniforms ---------------------------------------------------------------
function updateUniforms() {
  const u = S.world.mat.uniforms, T = S.T;
  u.uTime.value = S.clock; u.uT.value = T;
  u.uForm.value = smoother((T - 2.5) / 8.0);
  u.uBloom.value = smoother((T - 7.5) / 9.0);
  u.uBreath.value = smooth(12, 16, T);
  u.uHero.value = smooth(19, 21, T) * (1 - smooth(26.5, 28.5, T));
  const q = camera.quaternion;
  u.uCamQ.value.set(q.x, q.y, q.z, q.w);
  if (S.stars) S.stars.mat.uniforms.uTime.value = S.clock;
  if (S.atmo) {                                                   // glow grows as the bouquet blooms; halo sits behind the flowers
    S.atmo.uGlow.value = 0.35 + 0.65 * smooth(7, 16, T) + Math.sin(S.clock * 0.5) * 0.03;
    const c = camera.position, b = BOUQUET_CENTER;
    _dir.x = b[0] - c.x; _dir.y = b[1] - c.y; _dir.z = b[2] - c.z;
    const l = Math.hypot(_dir.x, _dir.y, _dir.z) || 1;
    S.atmo.halo.position.set(b[0] + _dir.x / l * 3.2, b[1] + _dir.y / l * 3.2, b[2] + _dir.z / l * 3.2);
    S.atmo.halo.quaternion.copy(camera.quaternion);
  }
}

function renderFrame() {
  if (S.post) S.post.render(scene, camera);
  else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
}

// ---------------------------------------------------------------------------
// 7. INTERFACE
// ---------------------------------------------------------------------------
const ui = {};
function cacheUI() {
  ['cnt', 'cntMax', 'lang', 'langMax', 'caption', 'quote', 'status', 'statusText', 'toast', 'toastText', 'toastYes', 'toastNo', 'controls',
    'btnReplay', 'btnPlay', 'btnCam', 'btnFs', 'btnSet', 'panel', 'zoom', 'qNote', 'hint'].forEach((id) => { ui[id] = document.getElementById(id); });
}
let hudLast = { cnt: -1, lang: -1, cap: -1, quote: -1 };
function updateHUD() {
  const total = S.world.count;
  const frac = smoother((S.T - 0.3) / 9.0);                       // phrases introduced so far
  const cnt = Math.round(total * frac);
  if (cnt !== hudLast.cnt) { hudLast.cnt = cnt; ui.cnt.textContent = fmt(cnt); }
  const lg = Math.min(LANG_COUNT, Math.ceil(LANG_COUNT * clamp((S.T - 0.3) / 4.5, 0, 1)));
  if (lg !== hudLast.lang) { hudLast.lang = lg; ui.lang.textContent = String(lg); }
  const cap = Math.round(smooth(0.5, 2.0, S.T) * (1 - smooth(26.0, 27.0, S.T)) * 100) / 100;
  if (cap !== hudLast.cap) { hudLast.cap = cap; ui.caption.style.opacity = cap; }
  const qu = Math.round(smooth(26.6, 28.2, S.T) * 100) / 100;
  if (qu !== hudLast.quote) { hudLast.quote = qu; ui.quote.style.opacity = qu; }
}
function setStaticText() {
  const total = S.world.count;
  ui.cntMax.textContent = '/ ' + fmt(total);
  ui.langMax.textContent = '/ ' + LANG_COUNT;
  ui.caption.textContent = `POV: I wrote \u201CI love you\u201D ${fmt(total)} times\u2026 in ${LANG_COUNT} languages.`;
  const q = QUALITY[S.quality];
  ui.qNote.textContent = S.quality === 'ultra'
    ? `Ultra doubles the text to ${fmt(q.count)} particles for finer petals. If playback stutters, choose High (${fmt(QUALITY.high.count)}).`
    : S.quality === 'high'
      ? `High draws ${fmt(q.count)} text particles. Ultra doubles it for finer petal detail; Medium and Low are lighter.`
      : `${q.label} draws ${fmt(q.count)} text particles instead of ${fmt(QUALITY.ultra.count)}. Choose Ultra for the finest detail.`;
  document.querySelectorAll('[data-q]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.q === S.quality)));
  hudLast = { cnt: -1, lang: -1, cap: -1, quote: -1 };
}
function setStatus(msg, hide) {
  ui.statusText.textContent = msg || '';
  ui.status.classList.toggle('hidden', !!hide);
}
function wakeUI() {
  S.lastTouch = performance.now();
  if (S.idleUI) { S.idleUI = false; document.body.classList.remove('ui-idle'); }
}

// ---- playback controls ------------------------------------------------------------------------------------
function setPlaying(on) {
  S.playing = on;
  ui.btnPlay.setAttribute('aria-pressed', String(!on));
  ui.btnPlay.classList.toggle('is-paused', !on);
  ui.btnPlay.setAttribute('aria-label', on ? 'Pause' : 'Resume');
  ui.btnPlay.title = on ? 'Pause' : 'Resume';
}
function replay() {
  S.T = 0; S.ended = false; document.body.classList.remove('ended');
  S.off.az = 0; S.off.el = 0; S.off.zoom = 1;
  camPose.init = false;
  setPlaying(true);
  if (!S.autoCam) toggleCam();
  wakeUI();
}
function toggleCam() {
  S.autoCam = !S.autoCam;
  if (!S.autoCam) { for (let i = 0; i < 4; i++) camFrozen[i] = camScripted[i]; }
  ui.btnCam.setAttribute('aria-pressed', String(S.autoCam));
  ui.btnCam.title = S.autoCam ? 'Cinematic camera: on' : 'Cinematic camera: off (free camera)';
}
function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement; }
function toggleFullscreen() {
  const el = document.documentElement;
  if (fsElement()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); }
  else { (el.requestFullscreen || el.webkitRequestFullscreen).call(el); }
}
async function setQuality(key) {
  if (S.busy || !QUALITY[key]) return;
  S.busy = true;
  try { localStorage.setItem('rose.quality.v3', key); } catch (e) { /* storage may be blocked */ }
  setStatus(`Writing ${fmt(QUALITY[key].count)} expressions of love\u2026`);
  await new Promise((r) => setTimeout(r, 30));
  disposeWorld();
  if (S.post) { S.post.dispose(); S.post = null; }
  S.quality = key;
  S.world = buildWorld(key);
  const q = QUALITY[key];
  if (q.bloom) S.post = createPost(q);
  applySize();
  setStaticText();
  S.fpsLow = 0; S.fpsTimer = 0; S.fpsAcc = 0; S.fpsN = 0;
  hideToast();
  setStatus('', true);
  S.busy = false;
}
function hideToast() { ui.toast.hidden = true; }
function maybeSuggestLower(fps) {
  const order = ['ultra', 'high', 'medium', 'low'];
  const next = order[order.indexOf(S.quality) + 1];
  if (!next || S.askedQuality[S.quality]) return;
  S.askedQuality[S.quality] = true;
  ui.toastText.textContent = `Running at about ${Math.round(fps)} fps with ${fmt(S.world.count)} particles. ${QUALITY[next].label} (${fmt(QUALITY[next].count)} particles) should feel smoother.`;
  ui.toastYes.textContent = `Switch to ${QUALITY[next].label}`;
  ui.toastYes.onclick = () => { hideToast(); setQuality(next); };
  ui.toastNo.onclick = hideToast;
  ui.toast.hidden = false;
}

// slider: right = closer (smaller distance multiplier)
function zoomToSlider() { return clamp((Math.log(2.4) - Math.log(S.off.zoom)) / (Math.log(2.4) - Math.log(0.25)), 0, 1) * 100; }
function sliderToZoom(v) { return Math.exp(lerp(Math.log(2.4), Math.log(0.25), v / 100)); }

function bindUI() {
  ui.btnReplay.onclick = replay;
  ui.btnPlay.onclick = () => setPlaying(!S.playing);
  ui.btnCam.onclick = toggleCam;
  ui.btnSet.onclick = () => {
    const open = ui.panel.hidden;
    ui.panel.hidden = !open;
    ui.btnSet.setAttribute('aria-expanded', String(open));
    if (open) ui.zoom.value = zoomToSlider();
  };
  if (document.fullscreenEnabled || document.webkitFullscreenEnabled) ui.btnFs.onclick = toggleFullscreen;
  else ui.btnFs.hidden = true;
  document.querySelectorAll('[data-q]').forEach((b) => { b.onclick = () => { if (b.dataset.q !== S.quality) setQuality(b.dataset.q); }; });
  ui.zoom.oninput = () => { S.off.zoom = sliderToZoom(parseFloat(ui.zoom.value)); wakeUI(); };
  window.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|BUTTON/.test(e.target.tagName) && e.key === ' ') return;
    if (e.key === ' ') { e.preventDefault(); setPlaying(!S.playing); }
    else if (e.key === 'r' || e.key === 'R') replay();
    else if (e.key === 'f' || e.key === 'F') { if (!ui.btnFs.hidden) toggleFullscreen(); }
    wakeUI();
  });
  document.addEventListener('visibilitychange', () => { lastFrame = performance.now(); });
}

// ---- touch / mouse camera control: drag = orbit, pinch / wheel = zoom, double tap = reset ------
function bindPointer() {
  const ptrs = new Map();
  let pinch = 0, lastTap = 0, tapX = 0, tapY = 0, moved = 0;
  const dist = () => { const a = [...ptrs.values()]; return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1; };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) pinch = dist();
    if (ptrs.size === 1) moved = 0;
    wakeUI();
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 1) {
      moved += Math.abs(dx) + Math.abs(dy);
      S.off.az -= dx * 0.0065; S.off.el = clamp(S.off.el + dy * 0.005, -1.2, 1.2);
    } else if (ptrs.size === 2) {
      const d = dist();
      S.off.zoom = clamp(S.off.zoom * (pinch / d), 0.25, 2.4);
      pinch = d;
    }
    wakeUI();
  });
  const end = (e) => {
    if (!ptrs.has(e.pointerId)) return;
    const wasSingle = ptrs.size === 1;
    ptrs.delete(e.pointerId);
    if (ptrs.size === 1) { /* continue as a drag with the remaining finger */ }
    if (wasSingle && moved < 8 && e.type === 'pointerup') {            // tap
      const now = performance.now();
      if (now - lastTap < 320 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 30) { S.off.az = 0; S.off.el = 0; S.off.zoom = 1; lastTap = 0; }
      else { lastTap = now; tapX = e.clientX; tapY = e.clientY; }
    }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); S.off.zoom = clamp(S.off.zoom * Math.exp(e.deltaY * 0.0012), 0.25, 2.4); wakeUI(); }, { passive: false });
}

// ---- main loop ------------------------------------------------------------------------------------------------
let lastFrame = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (!S.world || S.busy) return;
  if (S.playing) {
    S.clock += dt;
    S.T = Math.min(END_TIME, S.T + dt);
    if (S.T >= END_TIME && !S.ended) { S.ended = true; document.body.classList.add('ended'); }
  }
  // user camera offsets relax back to the cinematic path (only while the film is playing)
  if (S.autoCam && S.playing && now - S.lastTouch > 3500) {
    const r = Math.exp(-dt * 0.7);
    S.off.az *= r; S.off.el *= r; S.off.zoom = Math.exp(Math.log(S.off.zoom) * r);
  }
  if (!ui.panel.hidden && document.activeElement !== ui.zoom) ui.zoom.value = zoomToSlider();
  if (!S.idleUI && now - S.lastTouch > 4500) { S.idleUI = true; document.body.classList.add('ui-idle'); }

  updateCamera(dt);
  updateUniforms();
  updateHUD();
  renderFrame();

  // adaptive-quality watchdog: only ever *suggests* a lower setting, never changes it silently
  if (S.playing && dt > 0) {
    S.fpsAcc += dt; S.fpsN++;
    if (S.fpsAcc >= 2) {
      const fps = S.fpsN / S.fpsAcc;
      S.fpsAcc = 0; S.fpsN = 0;
      if (S.T > 5 && document.visibilityState === 'visible') {
        S.fpsLow = fps < 22 ? S.fpsLow + 1 : 0;
        if (S.fpsLow >= 2) { S.fpsLow = 0; maybeSuggestLower(fps); }
      }
    }
  }
}

// ---- boot ------------------------------------------------------------------------------------------------------------
function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}
function fatal(msg, detail) {
  console.error(msg, detail || '');
  if (!ui.status) return;
  ui.statusText.textContent = msg;
  ui.status.classList.remove('hidden');
  ui.status.classList.add('error');
}

async function main() {
  cacheUI();
  if (!hasWebGL()) { fatal('This browser or device does not support WebGL, which this experience needs. Try the latest Chrome, Edge, Firefox or Safari.'); return; }
  setStatus('Loading 3D engine\u2026');
  try { THREE = await loadThree(); }
  catch (err) { fatal('The 3D library could not be downloaded. Check your internet connection and reload the page.', err); return; }
  THREE.ColorManagement.enabled = false;                           // all colours below are authored in display space

  canvas = $('#stage');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x030303, 1);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setStatus('Graphics context lost \u2013 waiting for the browser to restore it\u2026'); });
  canvas.addEventListener('webglcontextrestored', () => setStatus('', true));
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(40, 1, 0.03, 140);
  S.atmo = buildAtmosphere();
  S.stars = buildStars();

  let startQ = 'ultra';
  try {
    const url = new URLSearchParams(location.search).get('q');
    const saved = localStorage.getItem('rose.quality.v3');
    if (QUALITY[url]) startQ = url; else if (QUALITY[saved]) startQ = saved;
  } catch (e) { /* ignore */ }

  setStatus('Loading fonts for 117 writing systems\u2026');
  await loadWebFonts(3500);
  S.quality = startQ;
  setStatus(`Writing ${fmt(QUALITY[startQ].count)} expressions of love\u2026`);
  await new Promise((r) => setTimeout(r, 30));
  S.world = buildWorld(startQ);
  if (QUALITY[startQ].bloom) S.post = createPost(QUALITY[startQ]);
  applySize();
  setStaticText();
  bindUI(); bindPointer();
  toggleCam(); toggleCam();                                        // sync button state
  setPlaying(true);

  let rz = 0;
  const onResize = () => { clearTimeout(rz); rz = setTimeout(applySize, 60); };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);

  setStatus('', true);
  wakeUI();
  window.__roseReady = true;
  lastFrame = performance.now();
  requestAnimationFrame(tick);

  // small public API (handy for debugging / automated tests)
  window.RoseArt = {
    seek(t) { S.T = clamp(t, 0, END_TIME); S.ended = S.T >= END_TIME; S.clock = Math.max(S.clock, t); camPose.init = false; },
    view(az, el, zoom, ty) { S.off.az = az; S.off.el = el; S.off.zoom = zoom; S.off.ty = ty || 0; camPose.init = false; },
    pause() { setPlaying(false); }, play() { setPlaying(true); }, replay, setQuality,
    renderNow() { const dt = 0.016; updateCamera(dt); updateUniforms(); updateHUD(); renderFrame(); },
    info() { return { quality: S.quality, particles: S.world.count, counts: S.world.counts, languages: LANG_COUNT, T: S.T, dpr: S.dpr }; }
  };
}

main().catch((err) => fatal('Something went wrong while starting the animation.', err));

'use strict';

const STORAGE_KEY = 'medbloom.v1';
const THEME_KEY = 'medbloom.theme';
const INSTALL_DISMISS_KEY = 'medbloom.installDismissed';
const VOICE_KEY = 'medbloom.voiceName';
const SPEED_KEY = 'medbloom.speechSpeed';
const SPEECH_SPEEDS = [
  { value: 0.85, rate: 0.80, label: '0.85x Slow' },
  { value: 1.0, rate: 0.94, label: '1.0x Calm' },
  { value: 1.15, rate: 1.08, label: '1.15x' }
];
const PREFERRED_VOICES = [
  'google uk english female',
  'microsoft aria',
  'microsoft jenny',
  'samantha',
  'serena',
  'karen',
  'google us english',
  'ava',
  'allison',
  'zoe',
  'tessa',
  'moira',
  'victoria',
  'kate',
  'emma',
  'libby',
  'sonia',
  'susan',
  'hazel',
  'zira'
];
const CHUNK_SIZE = 7000;
const TIMER_MODES = {
  focus: { label: 'Focus', minutes: 25, seconds: 25 * 60 },
  short: { label: 'Short Break', minutes: 5, seconds: 5 * 60 },
  long: { label: 'Long Break', minutes: 15, seconds: 15 * 60 }
};

const QUICK_REF_SECTIONS = [
  {
    id: 'vitals',
    title: 'Normal Adult Vital Signs',
    accent: 'emerald',
    items: [
      ['Blood Pressure (BP)', '90–120 / 60–80 mmHg'],
      ['Heart Rate (HR)', '60–100 bpm'],
      ['Respiratory Rate (RR)', '12–20 breaths/min'],
      ['Temperature (Oral)', '36.1–37.2°C (97.0–99.0°F)'],
      ['Temperature (Core)', '36.5–37.5°C'],
      ['Oxygen Saturation (SpO₂)', '95–100% room air (88–92% if COPD target ordered)']
    ]
  },
  {
    id: 'glucose',
    title: 'Blood Glucose',
    accent: 'lavender',
    items: [
      ['Fasting', '3.9–5.5 mmol/L (70–99 mg/dL)'],
      ['2-hr Post-meal / Random', '< 7.8 mmol/L (< 140 mg/dL)'],
      ['Hypoglycaemia Alert', '< 3.9 mmol/L (< 70 mg/dL)']
    ]
  },
  {
    id: 'electrolytes',
    title: 'Electrolytes',
    accent: 'emerald',
    items: [
      ['Sodium (Na⁺)', '135–145 mmol/L'],
      ['Potassium (K⁺)', '3.5–5.0 mmol/L'],
      ['Calcium (Ca²⁺ total)', '2.1–2.6 mmol/L (8.5–10.5 mg/dL)'],
      ['Magnesium (Mg²⁺)', '0.7–1.05 mmol/L (1.7–2.2 mg/dL)']
    ]
  },
  {
    id: 'cbc',
    title: 'CBC (Full Blood Count)',
    accent: 'lavender',
    items: [
      ['Haemoglobin (Hb) — Male', '130–170 g/L (13–17 g/dL)'],
      ['Haemoglobin (Hb) — Female', '120–150 g/L (12–15 g/dL)'],
      ['White Blood Cells (WBC)', '4.0–11.0 × 10⁹/L'],
      ['Platelets', '150–400 × 10⁹/L']
    ]
  },
  {
    id: 'renal',
    title: 'Renal Basics',
    accent: 'emerald',
    items: [
      ['Creatinine — Male', '60–110 µmol/L (0.7–1.3 mg/dL)'],
      ['Creatinine — Female', '45–90 µmol/L (0.6–1.1 mg/dL)'],
      ['Urea', '2.5–7.8 mmol/L'],
      ['BUN (US units)', '7–20 mg/dL']
    ]
  },
  {
    id: 'abg',
    title: 'ABG Basics',
    accent: 'lavender',
    items: [
      ['pH', '7.35–7.45'],
      ['PaCO₂', '35–45 mmHg (4.7–6.0 kPa)'],
      ['HCO₃⁻', '22–26 mmol/L'],
      ['PaO₂', '80–100 mmHg (10.7–13.3 kPa)']
    ]
  }
];
const SAMPLE_PBL = `Mrs. Aisha Rahman, 67, is admitted to the medical ward with increasing shortness of breath over 3 days, orthopnoea (she now sleeps on 3 pillows), and bilateral ankle swelling. She has a history of hypertension and heart failure. Today: BP 158/94 mmHg, HR 108 bpm irregular, RR 28, SpO2 89% on room air, temperature 36.8°C. She is anxious, using accessory muscles, and has crackles at both lung bases. Her daughter says she has been too tired to take her usual tablets for two days and has been eating salty takeaway food. She asks you, "Why can't I breathe, and am I going to die?"`;

const IMPORT_EXAMPLE = `{
  "module": "NURB 1214 — Hormones & Endocrine Basics",
  "flashcards": [{ "front": "What is a hormone?", "back": "A chemical messenger carried in the blood." }],
  "quiz": [{ "question": "Which hormone lowers blood glucose?", "options": ["Cortisol", "Glucagon", "Insulin", "Adrenaline"], "answer": 2, "explanation": "Insulin moves glucose into cells." }],
  "cases": [{ "title": "High glucose", "scenario": "A student has thirst and a glucose of 22 mmol/L.", "questions": [{ "q": "What is the likely problem?", "a": "Not enough insulin action." }] }]
}`;

const state = {
  view: 'home',
  semesterId: 1,
  subjectId: null,
  studyTab: 'notes',
  cardIndex: 0,
  cardFlipped: false,
  cardFilter: 'all',
  quizIndex: 0,
  quizFilter: 'all',
  quizPicked: null,
  quizScore: 0,
  reveals: {},
  modal: null,
  drawer: false,
  theme: 'dark',
  online: navigator.onLine !== false,
  swReady: false,
  toasts: [],
  libraryQuery: '',
  refFilter: 'all',
  keyDraft: '',
  installReady: false,
  installDismissed: false,
  timer: {
    mode: 'focus',
    remaining: TIMER_MODES.focus.seconds,
    total: TIMER_MODES.focus.seconds,
    running: false
  },
  tts: {
    supported: typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window,
    active: false,
    paused: false,
    label: '',
    sourceId: '',
    voiceName: '',
    speed: 1.0,
    voices: []
  },
  upload: emptyUpload(),
  importText: '',
  importPack: null,
  importError: '',
  importSemesterId: 1,
  importSubjectId: '__new__',
  importCode: '',
  importName: '',
  pbl: { input: '', loading: false, result: null, error: '' },
  explain: { open: false, loading: false, error: '', title: '', simple: '', mnemonic: '', terms: [] },
  data: null
};

let lastViewKey = '';
let lastStudyTabKey = '';
let selectedFiles = [];
let uploadJob = null;
let deferredInstall = null;

function emptyUpload() {
  return { semesterId: 1, subjectId: '', newCode: '', newName: '', running: false, pct: 0, status: '', detail: '', warnings: [] };
}

function uid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function isoInDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function blankSubject(code, name) {
  return {
    id: uid(),
    code: code.trim(),
    name: name.trim(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    notes: [],
    flashcards: [],
    quiz: [],
    cases: []
  };
}

function defaultData() {
  const subject = blankSubject('NURB 1214', 'Hormones & Endocrine Basics');
  subject.id = 'seed-nurb-1214';
  subject.notes = [{
    id: uid(),
    title: 'Endocrine essentials',
    source: 'Starter pack',
    bullets: [
      'Endocrine glands release hormones into the blood. A hormone acts only on cells with the matching receptor.',
      'The hypothalamus and pituitary coordinate many glands, including the thyroid, adrenals, and gonads.',
      'Negative feedback is the usual control loop: when a hormone level is high enough, further release slows down.',
      'Insulin lowers blood glucose. Glucagon, cortisol, and adrenaline raise it.',
      'Useful assessment clues include thirst, urine output, weight change, temperature tolerance, heart rate, blood glucose, and energy or mood.'
    ]
  }];
  subject.flashcards = [
    ['What is a hormone?', 'A chemical messenger made by an endocrine gland, or by specialised cells, and carried in the blood to target cells that have receptors for it.'],
    ['What is negative feedback in the endocrine system?', 'When a rising hormone level switches off further release of that hormone or its stimulating hormones. Example: high thyroid hormone reduces TSH. This keeps levels in a steady range.'],
    ['How do insulin and glucagon affect blood glucose?', 'Insulin, from pancreatic beta cells, lowers blood glucose by helping cells take glucose in and store it. Glucagon, from alpha cells, raises blood glucose by telling the liver to release stored glucose.'],
    ['What does ADH (vasopressin) do?', 'ADH is released from the posterior pituitary when the body is short of water. It tells the kidneys to reabsorb more water, so urine becomes more concentrated and blood osmolarity falls.']
  ].map(([front, back]) => ({ id: uid(), front, back, status: 'new', source: 'Starter pack' }));
  subject.quiz = [
    {
      question: 'Which hormone lowers blood glucose by helping cells take glucose in?',
      options: ['Cortisol', 'Glucagon', 'Insulin', 'Adrenaline'],
      answer: 2,
      explanation: 'Insulin, from pancreatic beta cells, moves glucose into body cells and supports fuel storage. Cortisol, glucagon, and adrenaline raise blood glucose.'
    },
    {
      question: 'Antidiuretic hormone (ADH) is released from which site?',
      options: ['Anterior pituitary', 'Posterior pituitary', 'Adrenal medulla', 'Thyroid gland'],
      answer: 1,
      explanation: 'ADH is made in the hypothalamus and released from the posterior pituitary. It tells the kidneys to keep water.'
    },
    {
      question: 'Negative feedback in most hormone loops means that:',
      options: ['The gland doubles secretion every hour', 'Rising hormone levels switch off further release', 'Hormones only work at night', 'The kidney produces every hormone'],
      answer: 1,
      explanation: 'When the level is high enough, the control loop slows more release. This helps keep the internal environment steady.'
    }
  ].map((item) => ({ ...item, id: uid(), source: 'Starter pack' }));
  subject.cases = [{
    id: uid(),
    title: 'High blood glucose and fruity breath',
    source: 'Starter pack',
    scenario: 'A 19-year-old student arrives at the campus clinic with 2 weeks of extreme thirst, passing large amounts of urine, and losing weight without trying. Today they feel drowsy and nauseated. Their breath smells fruity. A finger-prick glucose is 22 mmol/L. They say they have never been told they have diabetes.',
    questions: [
      { id: uid(), q: 'What are the key facts in this presentation?', a: 'New thirst, large urine volumes, unexplained weight loss, drowsiness, nausea, fruity breath, and a very high finger-prick glucose. Together these are warning features of severe insulin deficiency.' },
      { id: uid(), q: 'Which hormone problem is most likely, in simple terms?', a: 'Insulin is missing or not working, so glucose stays in the blood instead of entering cells. The body starts breaking down fat, which can produce the fruity breath of ketones.' },
      { id: uid(), q: 'What should the nurse assess first?', a: 'Airway, breathing, circulation, and conscious level; a full set of vital signs; blood glucose; hydration such as pulse, blood pressure, mucous membranes, and urine output; and immediate safety. This is a study case. Urgent care follows local emergency protocols, not this app.' }
    ]
  }];

  return {
    version: 1,
    examDate: isoInDays(120),
    lastSubjectId: subject.id,
    geminiKey: '',
    streak: { count: 0, lastDate: '' },
    pomodoroCount: 0,
    pomodoroDate: '',
    semesters: Array.from({ length: 8 }, (_, index) => ({
      id: index + 1,
      subjects: index === 0 ? [subject] : []
    }))
  };
}

function repairSubject(raw) {
  const subject = {
    id: raw.id || uid(),
    code: String(raw.code || 'SUBJECT'),
    name: String(raw.name || 'Untitled subject'),
    createdAt: raw.createdAt || Date.now(),
    updatedAt: raw.updatedAt || Date.now(),
    notes: [],
    flashcards: [],
    quiz: [],
    cases: []
  };
  subject.notes = asArray(raw.notes).map((note) => {
    const item = normalizeNote(note);
    if (!item) return null;
    item.id = note.id || item.id;
    item.source = note.source || item.source;
    return item;
  }).filter(Boolean);
  subject.flashcards = asArray(raw.flashcards).map((card) => {
    const item = normalizeCard(card);
    if (!item) return null;
    item.id = card.id || item.id;
    if (card.status === 'mastered' || card.status === 'review' || card.status === 'new') item.status = card.status;
    else if (card.mastered) item.status = 'mastered';
    item.starred = Boolean(card.starred);
    item.source = card.source || '';
    return item;
  }).filter(Boolean);
  subject.quiz = asArray(raw.quiz).map((item) => {
    const quiz = normalizeQuizItem(item);
    if (!quiz) return null;
    quiz.id = item.id || quiz.id;
    quiz.starred = Boolean(item.starred);
    quiz.source = item.source || '';
    return quiz;
  }).filter(Boolean);
  subject.cases = asArray(raw.cases).map((item) => {
    const clinical = normalizeCaseItem(item);
    if (!clinical) return null;
    clinical.id = item.id || clinical.id;
    clinical.source = item.source || '';
    return clinical;
  }).filter(Boolean);
  return subject;
}

function repair(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const semesters = [];
  for (let id = 1; id <= 8; id += 1) {
    const existing = asArray(source.semesters).find((semester) => Number(semester.id) === id);
    semesters.push({
      id,
      subjects: asArray(existing && existing.subjects).map(repairSubject)
    });
  }
  const rawStreak = source.streak && typeof source.streak === 'object' ? source.streak : {};
  return {
    version: 1,
    examDate: typeof source.examDate === 'string' ? source.examDate : '',
    lastSubjectId: source.lastSubjectId || '',
    geminiKey: source.geminiKey || '',
    streak: {
      count: Number.isFinite(Number(rawStreak.count)) ? Math.max(0, Math.floor(Number(rawStreak.count))) : 0,
      lastDate: typeof rawStreak.lastDate === 'string' ? rawStreak.lastDate : ''
    },
    pomodoroCount: Number.isFinite(Number(source.pomodoroCount)) ? Math.max(0, Math.floor(Number(source.pomodoroCount))) : 0,
    pomodoroDate: typeof source.pomodoroDate === 'string' ? source.pomodoroDate : '',
    semesters
  };
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultData();
    return repair(JSON.parse(raw));
  } catch (err) {
    return defaultData();
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
  } catch (err) {
    toast('Storage is full on this device. Export a backup, then remove some materials.');
  }
}

function semesterById(id) {
  return state.data.semesters.find((semester) => semester.id === Number(id));
}

function findSubject(id) {
  if (!id) return null;
  for (const semester of state.data.semesters) {
    const subject = semester.subjects.find((item) => item.id === id);
    if (subject) return { semester, subject };
  }
  return null;
}

function subjectStats(subject) {
  const cards = subject.flashcards.length;
  const mastered = subject.flashcards.filter((card) => card.status === 'mastered').length;
  return {
    cards,
    mastered,
    quiz: subject.quiz.length,
    cases: subject.cases.length,
    notes: subject.notes.length,
    pct: cards ? Math.round((mastered / cards) * 100) : 0
  };
}

function overallStats(semesterId) {
  const semesters = semesterId ? state.data.semesters.filter((semester) => semester.id === semesterId) : state.data.semesters;
  const subjects = semesters.flatMap((semester) => semester.subjects);
  const cards = subjects.flatMap((subject) => subject.flashcards);
  const mastered = cards.filter((card) => card.status === 'mastered').length;
  return {
    subjects: subjects.length,
    cards: cards.length,
    mastered,
    pct: cards.length ? Math.round((mastered / cards.length) * 100) : 0
  };
}

function examInfo() {
  if (!state.data.examDate) return null;
  const target = new Date(state.data.examDate + 'T00:00:00');
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((target - today) / 86400000);
  const label = target.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  let text = `Exam date passed · ${label}`;
  if (days > 1) text = `Exam in ${days} days · ${label}`;
  else if (days === 1) text = `Exam tomorrow · ${label}`;
  else if (days === 0) text = `Exam today · ${label}`;
  return { days, text, soon: days >= 0 && days <= 14 };
}

function ring(pct) {
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.max(0, Math.min(100, pct)) / 100);
  return `<div class="ring-wrap" aria-label="Overall mastery ${pct} percent">
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle class="ring-track" cx="60" cy="60" r="${radius}"></circle>
      <circle class="ring-value" cx="60" cy="60" r="${radius}" stroke-dasharray="${circumference.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" transform="rotate(-90 60 60)"></circle>
    </svg>
    <div class="ring-center"><strong>${pct}%</strong><span>Mastery</span></div>
  </div>`;
}

function normalizeNote(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') return { id: uid(), title: 'Notes', bullets: [raw.trim()].filter(Boolean), source: '' };
  const title = String(raw.title || 'Notes').trim() || 'Notes';
  let bullets = raw.bullets ?? raw.points ?? raw.summary ?? [];
  if (typeof bullets === 'string') bullets = bullets.split(/\n+/);
  bullets = asArray(bullets).map((bullet) => String(bullet).replace(/^[-*•]\s*/, '').trim()).filter(Boolean).slice(0, 12);
  if (!bullets.length) return null;
  return { id: uid(), title, bullets, source: raw.source || '' };
}

function normalizeCard(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const front = String(raw.front ?? raw.question ?? raw.q ?? raw.term ?? '').trim();
  const back = String(raw.back ?? raw.answer ?? raw.a ?? raw.definition ?? '').trim();
  if (!front || !back) return null;
  return { id: uid(), front, back, status: 'new', source: raw.source || '' };
}

function normalizeQuizItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const question = String(raw.question ?? raw.q ?? '').trim();
  let options = raw.options ?? raw.choices ?? raw.answers;
  if (!Array.isArray(options)) return null;
  options = options.map((option) => String(option).trim()).filter(Boolean).slice(0, 6);
  if (question === '' || options.length < 2) return null;
  while (options.length < 4) options.push('None of these');
  options = options.slice(0, 4);
  let answer = raw.answer ?? raw.correctIndex ?? raw.correct ?? raw.correctAnswer;
  if (typeof answer === 'string') {
    const match = options.findIndex((option) => option.toLowerCase() === answer.trim().toLowerCase());
    if (match >= 0) answer = match;
    else if (/^[A-D]$/i.test(answer.trim())) answer = answer.trim().toUpperCase().charCodeAt(0) - 65;
    else if (/^\d+$/.test(answer.trim())) answer = Number(answer.trim());
    else answer = 0;
  }
  answer = Number(answer);
  if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) answer = 0;
  return {
    id: uid(),
    question,
    options,
    answer,
    explanation: String(raw.explanation ?? raw.rationale ?? '').trim(),
    source: raw.source || ''
  };
}

function normalizeCaseItem(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const scenario = raw.trim();
    if (!scenario) return null;
    return { id: uid(), title: 'Clinical case', scenario, questions: [], source: '' };
  }
  const scenario = String(raw.scenario ?? raw.stem ?? raw.case ?? raw.vignette ?? '').trim();
  const title = String(raw.title ?? raw.name ?? 'Clinical case').trim() || 'Clinical case';
  const questions = asArray(raw.questions ?? raw.qas ?? raw.prompts).map((item) => {
    if (typeof item === 'string') return { id: uid(), q: item.trim(), a: '' };
    const q = String(item.q ?? item.question ?? item.prompt ?? '').trim();
    const a = String(item.a ?? item.answer ?? item.response ?? '').trim();
    if (!q && !a) return null;
    return { id: uid(), q: q || 'Question', a };
  }).filter(Boolean);
  if (!scenario && !questions.length) return null;
  return { id: uid(), title, scenario, questions, source: raw.source || '' };
}

function packFromModel(raw, source) {
  const data = raw && typeof raw === 'object' ? raw : {};
  return {
    notes: asArray(data.notes).slice(0, 3).map((item) => normalizeNote(item)).filter(Boolean).map((item) => ({ ...item, source })),
    flashcards: asArray(data.flashcards).slice(0, 10).map((item) => normalizeCard(item)).filter(Boolean).map((item) => ({ ...item, source })),
    quiz: asArray(data.quiz).slice(0, 6).map((item) => normalizeQuizItem(item)).filter(Boolean).map((item) => ({ ...item, source })),
    cases: asArray(data.cases).slice(0, 2).map((item) => normalizeCaseItem(item)).filter(Boolean).map((item) => ({ ...item, source }))
  };
}

function mergePack(subject, pack) {
  const counts = { notes: 0, flashcards: 0, quiz: 0, cases: 0 };
  const add = (list, items, keyFn, bucket) => {
    const seen = new Set(list.map((item) => keyFn(item).toLowerCase().trim()));
    items.forEach((item) => {
      const key = keyFn(item).toLowerCase().trim();
      if (!key || seen.has(key)) return;
      seen.add(key);
      list.push(item);
      counts[bucket] += 1;
    });
  };
  add(subject.notes, pack.notes, (note) => note.title + '|' + note.bullets.join(' '), 'notes');
  add(subject.flashcards, pack.flashcards, (card) => card.front, 'flashcards');
  add(subject.quiz, pack.quiz, (item) => item.question, 'quiz');
  add(subject.cases, pack.cases, (item) => item.title + '|' + item.scenario.slice(0, 120), 'cases');
  return counts;
}

function normalizeImport(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Expected a JSON object with module, flashcards, quiz, and cases.');
  }
  const moduleInfo = data.module ?? data.subject ?? '';
  let code = '';
  let name = '';
  if (typeof moduleInfo === 'string') {
    const match = moduleInfo.match(/^([A-Za-z]{2,}\s*\d{3,4})\s*[—–\-:]\s*(.+)$/);
    if (match) {
      code = match[1].replace(/\s+/g, ' ').toUpperCase();
      name = match[2].trim();
    } else name = moduleInfo.trim();
  } else if (moduleInfo && typeof moduleInfo === 'object') {
    code = String(moduleInfo.code || moduleInfo.courseCode || '').trim();
    name = String(moduleInfo.name || moduleInfo.title || '').trim();
  }
  const flashcards = asArray(data.flashcards || data.cards).map(normalizeCard).filter(Boolean);
  const quiz = asArray(data.quiz || data.mcqs || data.questions).map(normalizeQuizItem).filter(Boolean);
  const cases = asArray(data.cases || data.clinicalCases).map(normalizeCaseItem).filter(Boolean);
  if (!flashcards.length && !quiz.length && !cases.length) {
    throw new Error('No flashcards, quiz questions, or clinical cases were found.');
  }
  return { code, name: name || 'Imported subject', flashcards, quiz, cases };
}

function cleanExtract(text) {
  return String(text || '').replace(/\u0000/g, '').replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

function chunkText(text) {
  const chunks = [];
  for (let index = 0; index < text.length; index += CHUNK_SIZE) chunks.push(text.slice(index, index + CHUNK_SIZE));
  return chunks.length ? chunks : [text];
}

function studyPrompt(excerpt, fileName, part, total) {
  return `You are MedBloom, a nursing lecturer for a Bachelor of Nursing (Honours) programme.
Create accurate study materials from the excerpt only. Use clear, simple English. Do not invent drug doses, protocols, or facts that are not supported by the excerpt. If the excerpt is only a contents page, references, or index, return empty arrays.

Return ONLY JSON with this shape:
{"notes":[{"title":"","bullets":[""]}],"flashcards":[{"front":"","back":""}],"quiz":[{"question":"","options":["","","",""],"answer":0,"explanation":""}],"cases":[{"title":"","scenario":"","questions":[{"q":"","a":""}]}]}

Limits: 0-2 notes, max 8 bullets each, max 8 flashcards, max 5 quiz items, max 1 case.
Quiz answer is the 0-based index of the correct option. Each quiz item needs exactly 4 options.
File: ${fileName}. Part ${part} of ${total}.

EXCERPT:
${excerpt}`;
}

function explainPrompt(title, text) {
  return `You help Bachelor of Nursing students who want plain English.
Explain the material in easy everyday English. Define tough medical words. Then give one short memorable nursing mnemonic.
Return ONLY JSON: {"simple":"","mnemonic":"","terms":[{"term":"","plain":""}]}
Keep simple under 180 words. Max 6 terms.
TOPIC: ${title}
MATERIAL:
${text.slice(0, 8000)}`;
}

function pblPrompt(scenario) {
  return `You are a nursing tutor for a Bachelor of Nursing (Honours) PBL class.
Turn the scenario into a study solution. Use simple English. Do not invent medication doses. Base priorities on the facts given plus standard nursing assessment (airway, breathing, circulation, disability, safety). This is an education aid, not a medical order.
Return ONLY JSON:
{"title":"","keyFacts":[""],"learningIssues":[""],"pathophysiology":{"simple":"","analogy":""},"adpie":{"assessment":[""],"diagnosis":[""],"planning":[""],"implementation":[""],"evaluation":[""]},"viva":[{"q":"","a":""}]}
Limits: keyFacts max 8, learningIssues max 6, each ADPIE list max 5, viva max 5.
Nursing diagnoses should be nursing problems, not medical diagnoses alone.
SCENARIO:
${scenario.slice(0, 12000)}`;
}

function parseModelJson(text) {
  let raw = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(raw);
  } catch (err) {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(raw.slice(start, end + 1));
    throw new Error('Could not read the AI response as JSON.');
  }
}

function friendlyAiError(err) {
  const message = err && err.message ? err.message : 'Something went wrong.';
  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    return 'Could not reach Gemini. Check your connection. On this preview, add a Gemini API key in Settings.';
  }
  return message;
}

async function geminiText(prompt, jsonMode = true) {
  const key = (state.data.geminiKey || '').trim();
  const generationConfig = { temperature: 0.4, maxOutputTokens: 8192 };
  if (jsonMode) generationConfig.responseMimeType = 'application/json';
  const payload = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig };
  const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(55000) : undefined;
  let response;
  if (key) {
    response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(key), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal
    });
  } else {
    response = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
      signal
    });
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (!key && response.status === 404) {
      throw new Error('Add a Gemini API key in Settings to use AI on this preview. On Vercel, set GEMINI_API_KEY.');
    }
    const message = data.error?.message || data.error || response.statusText || 'Request failed';
    if (key && jsonMode && response.status === 400) return geminiText(prompt, false);
    throw new Error(typeof message === 'string' ? message : 'Gemini request failed.');
  }
  if (typeof data.text === 'string' && data.text.trim()) return data.text;
  const text = asArray(data.candidates?.[0]?.content?.parts).map((part) => part.text || '').join('\n').trim();
  if (!text) {
    const reason = data.candidates?.[0]?.finishReason || data.promptFeedback?.blockReason || 'empty';
    throw new Error('Gemini returned no text (' + reason + ').');
  }
  return text;
}

async function geminiJson(prompt) {
  const first = await geminiText(prompt);
  try {
    return parseModelJson(first);
  } catch (err) {
    const second = await geminiText(prompt + '\n\nReturn one JSON object only. Do not use markdown.');
    return parseModelJson(second);
  }
}

function stringList(value, max) {
  const list = typeof value === 'string' ? value.split(/\n+/) : asArray(value);
  return list.map((item) => String(item).replace(/^[-*•]\s*/, '').trim()).filter(Boolean).slice(0, max);
}

function routeUrl(view, subjectId) {
  if (view === 'study' && subjectId) return '#/study/' + subjectId;
  if (view === 'study') return '#/study';
  if (view === 'pbl') return '#/pbl';
  if (view === 'library') return '#/library';
  return '#/';
}

function readRoute() {
  const parts = (location.hash || '').replace(/^#\/?/, '').split('/').filter(Boolean);
  const view = ['study', 'pbl', 'library'].includes(parts[0]) ? parts[0] : 'home';
  return { view, subjectId: view === 'study' ? (parts[1] || null) : null };
}

function go(view, subjectId) {
  const url = routeUrl(view, subjectId);
  if ((location.hash || '#/') === url) applyRoute();
  else location.hash = url;
}

function applyRoute() {
  stopSpeech();
  const route = readRoute();
  const previous = state.subjectId;
  state.view = route.view;
  state.subjectId = null;
  if (route.subjectId) {
    const found = findSubject(route.subjectId);
    if (found) {
      state.subjectId = found.subject.id;
      state.semesterId = found.semester.id;
      if (state.data.lastSubjectId !== found.subject.id) {
        state.data.lastSubjectId = found.subject.id;
        found.subject.updatedAt = Date.now();
        save();
      }
    }
  }
  if (state.subjectId !== previous) {
    state.cardIndex = 0;
    state.cardFlipped = false;
    state.quizIndex = 0;
    state.quizPicked = null;
    state.quizScore = 0;
    state.reveals = {};
  }
  const titles = { home: 'Home', study: 'Study', pbl: 'PBL Solver', library: 'Library' };
  const found = findSubject(state.subjectId);
  document.title = found ? `MedBloom · ${found.subject.code}` : `MedBloom · ${titles[state.view]}`;
  render();
  window.scrollTo(0, 0);
}

function syncNav() {
  document.querySelectorAll('[data-nav]').forEach((element) => {
    const active = element.dataset.nav === state.view;
    element.classList.toggle('is-active', active);
    if (active) element.setAttribute('aria-current', 'page');
    else element.removeAttribute('aria-current');
  });
  document.body.classList.toggle('is-locked', Boolean(state.modal || state.drawer || state.explain.open));
}

function setTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#F8FAFC' : '#05070B');
  if (starfieldCtrl) starfieldCtrl.sync();
}

function toast(message) {
  const id = uid();
  state.toasts.push({ id, message });
  state.toasts = state.toasts.slice(-3);
  paintToasts();
  setTimeout(() => {
    state.toasts = state.toasts.filter((item) => item.id !== id);
    paintToasts();
  }, 4200);
}

function paintToasts() {
  const host = document.getElementById('toasts');
  if (host) host.innerHTML = state.toasts.map((item) => `<div class="toast">${esc(item.message)}</div>`).join('');
}

function fileListHtml() {
  if (!selectedFiles.length) return '';
  return `<div class="file-list">${selectedFiles.map((file) => `<div><strong>${esc(file.name)}</strong> <span class="muted">${Math.max(1, Math.round(file.size / 1024))} KB</span></div>`).join('')}</div>`;
}

function localDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function activeStreakCount() {
  const streak = state.data?.streak;
  if (!streak || !streak.lastDate || !streak.count) return 0;
  const today = localDateKey();
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yesterday = localDateKey(y);
  return (streak.lastDate === today || streak.lastDate === yesterday) ? streak.count : 0;
}

function recordStudyActivity() {
  if (!state.data) return;
  const today = localDateKey();
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yesterday = localDateKey(y);
  if (!state.data.streak) state.data.streak = { count: 0, lastDate: '' };
  if (state.data.streak.lastDate === today) return;
  if (state.data.streak.lastDate === yesterday) state.data.streak.count += 1;
  else state.data.streak.count = 1;
  state.data.streak.lastDate = today;
  save();
}

function isStandaloneMode() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function isIosSafari() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
}

function starredItems() {
  const cards = [];
  const quiz = [];
  state.data.semesters.forEach((semester) => {
    semester.subjects.forEach((subject) => {
      subject.flashcards.forEach((card, index) => {
        if (card.starred) cards.push({ semesterId: semester.id, subjectId: subject.id, code: subject.code, name: subject.name, item: card, index });
      });
      subject.quiz.forEach((q, index) => {
        if (q.starred) quiz.push({ semesterId: semester.id, subjectId: subject.id, code: subject.code, name: subject.name, item: q, index });
      });
    });
  });
  return { cards, quiz, total: cards.length + quiz.length };
}

function filteredCards(subject) {
  if (state.cardFilter === 'starred') return subject.flashcards.filter((card) => card.starred);
  if (state.cardFilter === 'mastered') return subject.flashcards.filter((card) => card.status === 'mastered');
  if (state.cardFilter === 'review') return subject.flashcards.filter((card) => card.status === 'review');
  return subject.flashcards;
}

function filteredQuiz(subject) {
  if (state.quizFilter === 'starred') return subject.quiz.filter((item) => item.starred);
  return subject.quiz;
}

function formatClock(totalSeconds) {
  const secs = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function playChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 E5 G5 calm triad
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.16;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.75);
    });
    setTimeout(() => ctx.close().catch(() => {}), 1800);
  } catch (err) {}
}

let timerInterval = null;

function syncTimerUi() {
  const clockText = formatClock(state.timer.remaining);
  const mini = document.getElementById('timerMini');
  const btn = document.querySelector('.timer-btn');
  if (mini) {
    mini.textContent = clockText;
    mini.hidden = !state.timer.running && state.timer.remaining === state.timer.total;
  }
  if (btn) btn.classList.toggle('is-running', state.timer.running);
  const clock = document.getElementById('timerClock');
  if (clock) clock.textContent = clockText;
  const ringEl = document.getElementById('timerRing');
  if (ringEl) {
    const c = 2 * Math.PI * 52;
    const ratio = state.timer.total ? (state.timer.remaining / state.timer.total) : 0;
    ringEl.setAttribute('stroke-dashoffset', (c * (1 - ratio)).toFixed(2));
  }
  const toggleBtn = document.getElementById('timerToggleBtn');
  if (toggleBtn) toggleBtn.textContent = state.timer.running ? 'Pause' : (state.timer.remaining < state.timer.total ? 'Resume' : 'Start');
}

function stopTimerLoop() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  state.timer.running = false;
}

function startTimer() {
  if (state.timer.running) return;
  if (state.timer.remaining <= 0) state.timer.remaining = state.timer.total;
  state.timer.running = true;
  syncTimerUi();
  timerInterval = setInterval(() => {
    state.timer.remaining -= 1;
    if (state.timer.remaining <= 0) {
      state.timer.remaining = 0;
      stopTimerLoop();
      playChime();
      if (state.timer.mode === 'focus') {
        const today = localDateKey();
        if (state.data.pomodoroDate !== today) {
          state.data.pomodoroDate = today;
          state.data.pomodoroCount = 0;
        }
        state.data.pomodoroCount += 1;
        recordStudyActivity();
        save();
        toast('Focus session complete! Time for a short break.');
      } else {
        toast('Break finished — ready to focus again.');
      }
      if (state.modal === 'timer') render();
      else syncTimerUi();
      return;
    }
    syncTimerUi();
  }, 1000);
}

function setTimerMode(mode) {
  const cfg = TIMER_MODES[mode] || TIMER_MODES.focus;
  stopTimerLoop();
  state.timer.mode = mode;
  state.timer.total = cfg.seconds;
  state.timer.remaining = cfg.seconds;
  render();
}

function viewHtml() {
  if (state.view === 'study') return viewStudy();
  if (state.view === 'pbl') return viewPbl();
  if (state.view === 'library') return viewLibrary();
  return viewHome();
}

function viewHome() {
  const stats = overallStats();
  const exam = examInfo();
  const last = findSubject(state.data.lastSubjectId);
  const continueLabel = last ? `Continue · ${last.subject.code}` : 'Start studying';
  const streak = activeStreakCount();
  const starred = starredItems();
  const showInstallBanner = !isStandaloneMode() && !state.installDismissed && (state.installReady || isIosSafari());
  const offlinePill = state.online
    ? `<span class="status-pill is-online"><span class="status-dot"></span>Offline Ready</span>`
    : `<span class="status-pill is-offline"><span class="status-dot"></span>Offline Mode · Saved notes ready</span>`;
  const installBanner = showInstallBanner
    ? `<div class="install-banner">
        <div>
          <strong>Install MedBloom App</strong>
          <p class="muted" style="margin:2px 0 0">${state.installReady ? 'Add MedBloom to your home screen for instant offline access.' : 'On iOS Safari: 1. Tap Share (↑) → 2. Tap Add to Home Screen.'}</p>
        </div>
        <div class="actions">
          ${state.installReady ? '<button class="btn btn-primary btn-sm" data-action="install-app">Install App</button>' : ''}
          <button class="btn btn-ghost btn-sm" data-action="dismiss-install" aria-label="Dismiss install banner">Dismiss</button>
        </div>
      </div>`
    : '';
  const cards = state.data.semesters.map((semester) => {
    const info = overallStats(semester.id);
    const lastHere = last && last.semester.id === semester.id;
    return `<button class="sem-card" data-action="open-semester" data-id="${semester.id}">
      <div class="sem-top"><span class="sem-index">SEM ${String(semester.id).padStart(2, '0')}</span><strong>${info.pct}%</strong></div>
      <h3>Semester ${semester.id}</h3>
      <p>${info.subjects} subject${info.subjects === 1 ? '' : 's'} · ${info.cards} card${info.cards === 1 ? '' : 's'}</p>
      <div class="bar" aria-hidden="true"><span style="width:${info.pct}%"></span></div>
      ${lastHere ? '<div style="margin-top:10px"><span class="chip">Last studied</span></div>' : ''}
    </button>`;
  }).join('');
  return `${installBanner}
    <div class="hero-shell">
      <span class="hero-blob blob-emerald" aria-hidden="true"></span>
      <span class="hero-blob blob-lavender" aria-hidden="true"></span>
      <section class="hero">
        <div>
          <div class="hero-meta">
            <p class="kicker" style="margin:0">Bachelor of Nursing (Hons)</p>
            <span class="streak-pill" title="Daily study streak">🔥 ${streak} Day Streak</span>
            ${offlinePill}
          </div>
          <h1 class="shine-text">Eight semesters. One calm study hub.</h1>
          <p class="tagline">Nursing · Education · Better Care</p>
          <p class="lede">Notes, flip cards, MCQs, and clinical cases stay on this device, organised from Semester 1 to Semester 8.</p>
          <div class="hero-actions">
            <button class="exam-badge${exam && exam.soon ? ' is-soon' : ''}" data-action="open-exam">${exam ? esc(exam.text) : 'Set exam date'}</button>
            <button class="btn btn-primary" data-action="continue-study">${esc(continueLabel)}</button>
          </div>
          <div class="stats-row">
            <div class="stat"><strong>${stats.subjects}</strong><span>Subjects</span></div>
            <div class="stat"><strong>${stats.cards}</strong><span>Cards</span></div>
            <div class="stat"><strong>${stats.mastered}</strong><span>Mastered</span></div>
          </div>
        </div>
        ${ring(stats.pct)}
      </section>
    </div>
    <div class="quick-tools">
      <button class="tool-card" data-action="open-starred">
        <span class="tool-icon star-icon" aria-hidden="true">★</span>
        <span><strong>Revise Before Exam</strong><small>${starred.total} starred item${starred.total === 1 ? '' : 's'}</small></span>
      </button>
      <button class="tool-card" data-action="open-timer">
        <span class="tool-icon timer-icon" aria-hidden="true">◷</span>
        <span><strong>Focus Study Timer</strong><small>${formatClock(state.timer.remaining)} · ${TIMER_MODES[state.timer.mode].label}</small></span>
      </button>
      <button class="tool-card" data-action="open-reference">
        <span class="tool-icon ref-icon" aria-hidden="true">✚</span>
        <span><strong>Nursing Quick Reference</strong><small>Vitals, Labs &amp; ABGs offline</small></span>
      </button>
    </div>
    <div class="section-head"><div><h2>Your semesters</h2><p>Open a semester to add a subject or keep studying.</p></div></div>
    <div class="sem-grid">${cards}</div>
    <p class="disclaimer">Study aid for nursing education. Not a substitute for clinical judgement, drug references, or local protocols.</p>`;
}

function viewStudy() {
  const found = findSubject(state.subjectId);
  if (found) return viewSubject(found.semester, found.subject);
  const semester = semesterById(state.semesterId) || state.data.semesters[0];
  const pills = state.data.semesters.map((item) => `<button class="pill${item.id === semester.id ? ' is-active' : ''}" data-action="set-semester" data-id="${item.id}">Sem ${item.id}</button>`).join('');
  const subjects = semester.subjects.map((subject) => {
    const info = subjectStats(subject);
    return `<article class="subject-card">
      <button class="subject-open" data-action="open-subject" data-id="${esc(subject.id)}">
        <span class="code">${esc(subject.code)}</span>
        <strong>${esc(subject.name)}</strong>
        <span class="muted">${info.notes} notes · ${info.cards} cards · ${info.quiz} MCQs · ${info.cases} cases</span>
      </button>
      <button class="btn btn-ghost btn-sm" data-action="delete-subject" data-id="${esc(subject.id)}">Delete</button>
    </article>`;
  }).join('');
  return `<div class="pills" role="tablist">${pills}</div>
    <div class="section-head">
      <div><h2 class="page-title">Semester ${semester.id}</h2><p>Add a course, or upload a PDF or PowerPoint into a subject.</p></div>
      <button class="btn btn-primary" data-action="open-add-subject">+ Add Subject</button>
    </div>
    <div class="stack">${subjects || '<div class="empty panel"><h3>No subjects yet</h3><p>Add a course code and name, then upload a textbook, PDF, or PPTX.</p></div>'}</div>`;
}

function viewSubject(semester, subject) {
  const info = subjectStats(subject);
  const tabs = [
    ['notes', `Notes (${info.notes})`],
    ['cards', `Cards (${info.cards})`],
    ['quiz', `Quiz (${info.quiz})`],
    ['cases', `Cases (${info.cases})`]
  ].map(([id, label]) => `<button class="seg-btn${state.studyTab === id ? ' is-active' : ''}" data-action="set-tab" data-tab="${id}">${label}</button>`).join('');
  return `<button class="btn btn-ghost btn-sm" data-action="close-subject">← Semester ${semester.id}</button>
    <div class="workspace-head" style="margin-top:12px">
      <div style="flex:1">
        <input class="ghost-input code" data-field="code" value="${esc(subject.code)}" aria-label="Course code">
        <input class="ghost-input name" data-field="name" value="${esc(subject.name)}" aria-label="Subject name">
        <p class="muted" style="margin:6px 0 0">${info.mastered} of ${info.cards} cards mastered</p>
        <div class="bar" style="margin-top:8px;max-width:280px"><span style="width:${info.pct}%"></span></div>
      </div>
      <button class="btn btn-ghost btn-explain" data-action="explain" data-kind="subject" data-id="${esc(subject.id)}">Explain simply</button>
    </div>
    <div class="seg" role="tablist">${tabs}</div>
    <div id="studyPanel" class="study-panel">
      ${state.studyTab === 'cards' ? cardsHtml(subject) : ''}
      ${state.studyTab === 'quiz' ? quizHtml(subject) : ''}
      ${state.studyTab === 'cases' ? casesHtml(subject) : ''}
      ${state.studyTab === 'notes' ? notesHtml(subject) : ''}
    </div>`;
}

function notesHtml(subject) {
  if (!subject.notes.length) return '<div class="empty panel"><h3>No notes yet</h3><p>Upload a PDF or PPTX and MedBloom will write short bullet notes.</p><button class="btn btn-primary" data-action="open-upload">+ Upload</button></div>';
  return `<div class="stack">${subject.notes.map((note) => {
    const srcId = 'note:' + note.id;
    const active = state.tts.active && state.tts.sourceId === srcId;
    return `<article class="note">
      <div class="split"><h3>${esc(note.title)}</h3><button class="btn btn-ghost btn-sm" data-action="delete-note" data-id="${esc(note.id)}">Delete</button></div>
      <ul>${note.bullets.map((bullet) => `<li>${esc(bullet)}</li>`).join('')}</ul>
      ${note.source ? `<p class="source">Source: ${esc(note.source)}</p>` : ''}
      <div class="actions" style="margin-top:10px">
        <button class="btn btn-ghost btn-sm btn-listen${active ? ' is-speaking' : ''}" data-action="listen" data-kind="note" data-id="${esc(note.id)}">${active ? '🔊 Speaking…' : '🔊 Listen'}</button>
        <button class="btn btn-ghost btn-sm btn-explain" data-action="explain" data-kind="note" data-id="${esc(note.id)}">Explain simply + mnemonic</button>
      </div>
    </article>`;
  }).join('')}</div>`;
}

function cardsHtml(subject) {
  const cards = filteredCards(subject);
  if (!subject.flashcards.length) return '<div class="empty panel"><h3>No flashcards yet</h3><p>Upload study files to generate 3D flip cards with mastery tracking.</p><button class="btn btn-primary" data-action="open-upload">+ Upload</button></div>';
  const filters = [['all', 'All'], ['starred', '★ Starred'], ['review', 'Needs review'], ['mastered', 'Mastered']].map(([id, label]) => {
    const count = id === 'all'
      ? subject.flashcards.length
      : id === 'starred'
        ? subject.flashcards.filter((card) => card.starred).length
        : subject.flashcards.filter((card) => card.status === id).length;
    return `<button class="pill${state.cardFilter === id ? ' is-active' : ''}" data-action="card-filter" data-filter="${id}">${label} ${count}</button>`;
  }).join('');
  if (!cards.length) return `<div class="pills">${filters}</div><div class="empty panel"><h3>Nothing in this filter</h3><p>${state.cardFilter === 'starred' ? 'Tap the star icon on any flashcard to bookmark it for exam revision.' : 'Switch back to All to see every card.'}</p></div>`;
  if (state.cardIndex >= cards.length) state.cardIndex = 0;
  const card = cards[state.cardIndex];
  const statusChip = card.status === 'mastered' ? '<span class="chip">Mastered</span>' : card.status === 'review' ? '<span class="chip" style="color:var(--coral);background:var(--bad-bg)">Needs review</span>' : '<span class="chip">New</span>';
  const starBtn = `<button class="star-btn${card.starred ? ' is-starred' : ''}" data-action="toggle-star-card" data-id="${esc(card.id)}" aria-label="${card.starred ? 'Remove bookmark' : 'Bookmark for exam revision'}" title="${card.starred ? 'Starred for exam' : 'Revise before exam'}">${card.starred ? '★' : '☆'}</button>`;
  return `<div class="pills">${filters}</div>
    <div class="split"><span class="muted">${state.cardIndex + 1} / ${cards.length}</span><span class="kbd-hint">Space flips · arrow keys move</span></div>
    <div class="flip-scene" style="margin-top:10px">
      <div class="flip-inner${state.cardFlipped ? ' is-flipped' : ''}" data-action="flip-card">
        <div class="flip-face"><div class="split"><span class="flip-label">Question</span>${starBtn}</div><div class="split" style="margin-top:6px">${statusChip}</div><p>${esc(card.front)}</p></div>
        <div class="flip-face flip-back"><div class="split"><span class="flip-label">Answer</span>${starBtn}</div><p>${esc(card.back)}</p></div>
      </div>
    </div>
    <div class="card-tools">
      <button class="btn btn-ghost" data-action="prev-card">Previous</button>
      <button class="btn btn-ghost" data-action="flip-card">Flip</button>
      <button class="btn btn-ghost" data-action="next-card">Next</button>
      <button class="btn btn-emerald" data-action="card-status" data-status="mastered" data-id="${esc(card.id)}">Mastered</button>
      <button class="btn btn-ghost" data-action="card-status" data-status="review" data-id="${esc(card.id)}">Needs review</button>
      <button class="btn btn-ghost${card.starred ? ' is-starred-btn' : ''}" data-action="toggle-star-card" data-id="${esc(card.id)}">${card.starred ? '★ Starred' : '☆ Star'}</button>
      <button class="btn btn-ghost btn-listen${state.tts.active && state.tts.sourceId === 'card:' + card.id ? ' is-speaking' : ''}" data-action="listen" data-kind="card" data-id="${esc(card.id)}">${state.tts.active && state.tts.sourceId === 'card:' + card.id ? '🔊 Speaking…' : '🔊 Listen'}</button>
      <button class="btn btn-ghost btn-explain" data-action="explain" data-kind="card" data-id="${esc(card.id)}">Explain simply + mnemonic</button>
      <button class="btn btn-danger btn-sm" data-action="delete-card" data-id="${esc(card.id)}">Delete</button>
    </div>`;
}

function quizHtml(subject) {
  if (!subject.quiz.length) return '<div class="empty panel"><h3>No MCQs yet</h3><p>Upload a file to build a practice quiz with instant feedback.</p><button class="btn btn-primary" data-action="open-upload">+ Upload</button></div>';
  const starredCount = subject.quiz.filter((item) => item.starred).length;
  const filters = `<div class="pills">
    <button class="pill${state.quizFilter === 'all' ? ' is-active' : ''}" data-action="quiz-filter" data-filter="all">All ${subject.quiz.length}</button>
    <button class="pill${state.quizFilter === 'starred' ? ' is-active' : ''}" data-action="quiz-filter" data-filter="starred">★ Starred ${starredCount}</button>
  </div>`;
  const list = filteredQuiz(subject);
  if (!list.length) return `${filters}<div class="empty panel"><h3>No starred MCQs yet</h3><p>Tap the star on any question to build your exam revision set.</p></div>`;
  if (state.quizIndex >= list.length) {
    return `${filters}<section class="quiz-card"><p class="kicker">Quiz complete</p><h2>${state.quizScore} / ${list.length}</h2><p class="muted">Emerald means correct. Coral means review that idea again.</p><button class="btn btn-primary" data-action="quiz-restart">Try again</button></section>`;
  }
  const question = list[state.quizIndex];
  const picked = state.quizPicked;
  const options = question.options.map((option, index) => {
    let cls = 'option';
    if (picked !== null) {
      if (index === question.answer) cls += ' correct';
      else if (index === picked) cls += ' wrong';
      else cls += ' dim';
    }
    return `<button class="${cls}" data-action="quiz-pick" data-index="${index}" ${picked !== null ? 'disabled' : ''}>${String.fromCharCode(65 + index)}. ${esc(option)}</button>`;
  }).join('');
  const correct = picked === question.answer;
  const feedback = picked === null ? '' : `<div class="feedback ${correct ? 'good' : 'bad'}"><strong>${correct ? 'Correct.' : 'Not quite.'}</strong> ${esc(question.explanation || '')}${correct ? '' : ` Answer: ${esc(question.options[question.answer])}.`}</div>`;
  return `${filters}<section class="quiz-card">
      <div class="split">
        <span class="muted">Question ${state.quizIndex + 1} of ${list.length}</span>
        <div class="row">
          <span class="muted">Score ${state.quizScore}</span>
          <button class="star-btn${question.starred ? ' is-starred' : ''}" data-action="toggle-star-quiz" data-id="${esc(question.id)}" aria-label="${question.starred ? 'Remove bookmark' : 'Bookmark question'}" title="${question.starred ? 'Starred for exam' : 'Revise before exam'}">${question.starred ? '★' : '☆'}</button>
        </div>
      </div>
      <h3 style="margin-top:10px">${esc(question.question)}</h3>
      ${options}
      ${feedback}
      <div class="actions" style="margin-top:12px">
        ${picked !== null ? '<button class="btn btn-primary" data-action="quiz-next">Next</button>' : ''}
        <button class="btn btn-ghost btn-explain" data-action="explain" data-kind="quiz" data-id="${esc(question.id)}">Explain simply + mnemonic</button>
        <button class="btn btn-danger btn-sm" data-action="delete-quiz" data-id="${esc(question.id)}">Delete</button>
      </div>
    </section>`;
}

function casesHtml(subject) {
  if (!subject.cases.length) return '<div class="empty panel"><h3>No clinical cases yet</h3><p>Uploads can add a scenario with guided questions and answers.</p><button class="btn btn-primary" data-action="open-upload">+ Upload</button></div>';
  return `<div class="stack">${subject.cases.map((item) => `<article class="case-card">
      <div class="split"><h3>${esc(item.title)}</h3><button class="btn btn-ghost btn-sm" data-action="delete-case" data-id="${esc(item.id)}">Delete</button></div>
      <p>${esc(item.scenario)}</p>
      ${item.questions.map((question) => `<div style="margin-top:12px"><strong>${esc(question.q)}</strong><div>${state.reveals[question.id] ? `<div class="answer">${esc(question.a || 'No model answer was stored.')}</div>` : `<button class="btn btn-ghost btn-sm" data-action="reveal" data-id="${esc(question.id)}">Show answer</button>`}</div></div>`).join('')}
      <div class="actions" style="margin-top:12px"><button class="btn btn-ghost btn-sm btn-explain" data-action="explain" data-kind="case" data-id="${esc(item.id)}">Explain simply + mnemonic</button></div>
    </article>`).join('')}</div>`;
}

function viewPbl() {
  const result = state.pbl.result;
  return `<p class="kicker">PBL Solver</p>
    <h1 class="page-title">Nursing care plan studio</h1>
    <p class="lede">Paste a clinical scenario. MedBloom returns key facts, learning issues, simple pathophysiology, an ADPIE care plan, and viva questions.</p>
    <div class="field" style="margin-top:16px"><label for="pblInput">Clinical scenario</label>
      <textarea id="pblInput" placeholder="Paste the ward scenario, handover, or PBL trigger...">${esc(state.pbl.input)}</textarea>
    </div>
    <div class="actions">
      <button class="btn btn-ghost" data-action="load-sample">Load sample case</button>
      <button class="btn btn-primary" data-action="solve-pbl" ${state.pbl.loading ? 'disabled' : ''}>${state.pbl.loading ? '<span class="spinner"></span> Solving…' : 'Solve PBL'}</button>
    </div>
    <p class="disclaimer">Education aid only. Do not use generated care plans as orders, prescriptions, or a replacement for local protocols.</p>
    ${state.pbl.error ? `<div class="feedback bad" style="margin-top:12px">${esc(state.pbl.error)}</div>` : ''}
    ${result ? pblResultHtml(result) : ''}`;
}

function listBlock(title, items) {
  if (!items.length) return '';
  return `<section class="block"><h3>${esc(title)}</h3><ul>${items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul></section>`;
}

function pblResultHtml(result) {
  const letters = [
    ['A', 'Assessment', result.adpie.assessment],
    ['D', 'Diagnosis', result.adpie.diagnosis],
    ['P', 'Planning', result.adpie.planning],
    ['I', 'Implementation', result.adpie.implementation],
    ['E', 'Evaluation', result.adpie.evaluation]
  ];
  const fullActive = state.tts.active && state.tts.sourceId === 'pbl:full';
  const pathoActive = state.tts.active && state.tts.sourceId === 'pbl:patho';
  const adpieActive = state.tts.active && state.tts.sourceId === 'pbl:adpie';
  const listenBar = `<div class="actions" style="justify-content:flex-end"><button class="btn btn-ghost btn-sm btn-listen${fullActive ? ' is-speaking' : ''}" data-action="listen" data-kind="pbl-full" data-id="full">${fullActive ? '🔊 Speaking…' : '🔊 Listen to full PBL'}</button></div>`;
  const adpie = `<section class="block"><div class="split"><h3>ADPIE nursing care plan</h3><div class="row"><button class="btn btn-ghost btn-sm btn-listen${adpieActive ? ' is-speaking' : ''}" data-action="listen" data-kind="pbl-adpie" data-id="adpie">${adpieActive ? '🔊 Speaking…' : '🔊 Listen'}</button><button class="btn btn-ghost btn-sm" data-action="copy-pbl">Copy</button></div></div>
    <div class="adpie">${letters.map(([letter, title, items]) => `<article><div class="adpie-letter">${letter}</div><div><h3>${title}</h3><ul>${items.map((item) => `<li>${esc(item)}</li>`).join('') || '<li>Not specified.</li>'}</ul></div></article>`).join('')}</div></section>`;
  const patho = `<section class="block"><div class="split"><h3>Simple pathophysiology</h3><button class="btn btn-ghost btn-sm btn-listen${pathoActive ? ' is-speaking' : ''}" data-action="listen" data-kind="pbl-patho" data-id="patho">${pathoActive ? '🔊 Speaking…' : '🔊 Listen'}</button></div><p>${esc(result.pathophysiology.simple || 'Not specified.')}</p>${result.pathophysiology.analogy ? `<div class="analogy"><strong>Everyday analogy. </strong>${esc(result.pathophysiology.analogy)}</div>` : ''}</section>`;
  const viva = result.viva.length ? `<section class="block"><h3>Viva Q&amp;A</h3>${result.viva.map((item) => `<div style="margin-top:12px"><strong>${esc(item.q)}</strong><div>${state.reveals[item.id] ? `<div class="answer">${esc(item.a)}</div>` : `<button class="btn btn-ghost btn-sm" data-action="reveal" data-id="${esc(item.id)}">Show answer</button>`}</div></div>`).join('')}</section>` : '';
  return `<div class="stack" style="margin-top:16px">${listenBar}${listBlock(result.title || 'Key facts', result.keyFacts)}${listBlock('Learning issues', result.learningIssues)}${patho}${adpie}${viva}</div>`;
}

function viewLibrary() {
  const stats = overallStats();
  const query = state.libraryQuery.trim().toLowerCase();
  const groups = state.data.semesters.map((semester) => {
    const subjects = semester.subjects.filter((subject) => {
      if (!query) return true;
      const hay = [
        subject.code,
        subject.name,
        ...subject.notes.map((note) => note.title + ' ' + note.bullets.join(' ')),
        ...subject.flashcards.map((card) => card.front + ' ' + card.back),
        ...subject.quiz.map((q) => q.question + ' ' + q.options.join(' ') + ' ' + q.explanation),
        ...subject.cases.map((c) => c.title + ' ' + c.scenario)
      ].join(' ').toLowerCase();
      return hay.includes(query);
    });
    if (!subjects.length) return '';
    return `<section><h3 style="margin:16px 0 8px">Semester ${semester.id}</h3><div class="stack">${subjects.map((subject) => {
      const info = subjectStats(subject);
      return `<article class="lib-item"><button class="lib-open" data-action="open-subject" data-id="${esc(subject.id)}"><span class="code">${esc(subject.code)}</span><strong>${esc(subject.name)}</strong><span class="muted">${info.notes} notes · ${info.cards} cards · ${info.quiz} MCQs · ${info.cases} cases · ${info.pct}% mastered</span></button></article>`;
    }).join('')}</div></section>`;
  }).join('');
  return `<p class="kicker">Library</p>
    <h1 class="page-title">Everything you have studied</h1>
    <p class="lede">${stats.subjects} subjects · ${stats.cards} cards · ${stats.mastered} mastered. Search, import an older hub export, or back up all 8 semesters.</p>
    <div class="library-actions" style="margin:16px 0">
      <button class="btn btn-primary" data-action="open-import">Import from Old Study Hub</button>
      <button class="btn btn-ghost" data-action="export-backup">Export backup</button>
      <button class="btn btn-ghost" data-action="open-restore">Restore backup</button>
    </div>
    <div class="field"><label for="librarySearch">Search subjects, notes, and cards</label>
      <input id="librarySearch" type="search" value="${esc(state.libraryQuery)}" placeholder="Try endocrine, ADH, insulin...">
    </div>
    <div id="libraryResults">${groups || '<div class="empty panel"><h3>No matches</h3><p>Try another word, or add a subject from Study.</p></div>'}</div>`;
}

function subjectOptions(semesterId, selected) {
  const semester = semesterById(semesterId);
  const options = ['<option value="">Choose subject</option>', '<option value="__new__">+ New subject</option>'];
  (semester ? semester.subjects : []).forEach((subject) => {
    options.push(`<option value="${esc(subject.id)}"${subject.id === selected ? ' selected' : ''}>${esc(subject.code)} — ${esc(subject.name)}</option>`);
  });
  return options.join('');
}

function overlayHtml() {
  return `${state.drawer ? drawerHtml() : ''}${state.modal ? modalHtml() : ''}${state.explain.open ? explainHtml() : ''}`;
}

function drawerHtml() {
  const offlinePill = state.online
    ? `<span class="status-pill is-online"><span class="status-dot"></span>Offline Ready</span>`
    : `<span class="status-pill is-offline"><span class="status-dot"></span>Offline Mode · Saved notes ready</span>`;
  let installBlock = '';
  if (isStandaloneMode()) {
    installBlock = `<span class="chip">✓ Installed on this device</span>`;
  } else if (state.installReady) {
    installBlock = `<button class="btn btn-primary" id="installBtn" data-action="install-app">Install MedBloom App</button>`;
  } else if (isIosSafari()) {
    installBlock = `<div class="preview-box" style="font-size:0.88rem"><strong>Install on iOS Safari</strong><br>1. Tap <strong>Share (↑)</strong> in Safari<br>2. Tap <strong>Add to Home Screen</strong></div>`;
  } else {
    installBlock = `<p class="muted" style="margin:0;font-size:0.84rem">Install option appears automatically in Chrome/Edge, or via Safari Share → Add to Home Screen.</p>`;
  }
  return `<div class="backdrop drawer-backdrop" data-action="close-drawer">
    <aside class="modal drawer" data-action="stop" role="dialog" aria-labelledby="settingsTitle">
      <div class="split"><h2 id="settingsTitle">Settings</h2><button class="icon-btn" data-action="close-drawer" aria-label="Close settings">✕</button></div>
      <div class="row" style="margin:8px 0 12px">${offlinePill}</div>
      <p class="muted">Your study data stays in this browser. The Gemini key is saved only on this device and is left out of backups.</p>
      <div class="field"><label for="geminiKey">Gemini API key for local preview</label>
        <input id="geminiKey" type="password" autocomplete="off" spellcheck="false" placeholder="AIza..." value="${esc(state.keyDraft)}">
      </div>
      <div class="actions">
        <button class="btn btn-primary" data-action="save-key">Save key</button>
        <button class="btn btn-ghost" data-action="test-key">Test key</button>
        <button class="btn btn-ghost" data-action="toggle-key">Show</button>
        <button class="btn btn-danger btn-sm" data-action="clear-key">Remove</button>
      </div>
      <p class="disclaimer">Deployed on Vercel, MedBloom calls <code>/api/gemini</code> with the <code>GEMINI_API_KEY</code> environment variable and model <code>gemini-2.5-flash</code>. A key saved here is used first, so this preview works before deploy.</p>
      <div class="drawer-section">
        <span class="label">Voice Read-Aloud (Offline)</span>
        ${state.tts.supported ? `
          <div class="field" style="margin-top:8px">
            <select id="voiceSelect" aria-label="Read-aloud voice">
              <option value="">Auto (softest English female voice)</option>
              ${voiceOptionsHtml()}
            </select>
          </div>
          <div class="pills" style="margin-bottom:8px">
            ${SPEECH_SPEEDS.map((sp) => `<button class="pill${Number(state.tts.speed) === sp.value ? ' is-active' : ''}" data-action="tts-set-speed" data-speed="${sp.value}">${sp.label}</button>`).join('')}
          </div>
          <button class="btn btn-ghost btn-sm btn-listen" data-action="tts-preview">🔊 Preview voice</button>
        ` : `<p class="muted" style="margin:6px 0 0;font-size:0.84rem">Read-aloud is not supported in this browser.</p>`}
      </div>
      <div class="drawer-section">
        <span class="label">Install App</span>
        <div style="margin-top:8px">${installBlock}</div>
      </div>
      <div class="drawer-section">
        <span class="label">Quick Tools</span>
        <div class="actions" style="margin-top:8px">
          <button class="btn btn-ghost btn-sm" data-action="open-timer">Focus Timer</button>
          <button class="btn btn-ghost btn-sm" data-action="open-reference">Quick Reference</button>
          <button class="btn btn-ghost btn-sm" data-action="open-starred">★ Starred</button>
        </div>
      </div>
      <div class="actions" style="margin-top:16px">
        <button class="btn btn-ghost" data-action="export-backup">Export backup</button>
        <button class="btn btn-ghost" data-action="open-restore">Restore backup</button>
      </div>
      <div class="actions" style="margin-top:18px"><button class="btn btn-danger" data-action="reset-data">Reset study data</button></div>
    </aside>
  </div>`;
}

function modalHtml() {
  if (state.modal === 'upload') return uploadModal();
  if (state.modal === 'subject') return subjectModal();
  if (state.modal === 'exam') return examModal();
  if (state.modal === 'import') return importModal();
  if (state.modal === 'timer') return timerModal();
  if (state.modal === 'reference') return referenceModal();
  if (state.modal === 'starred') return starredModal();
  return '';
}

function timerModal() {
  const mode = state.timer.mode;
  const radius = 52;
  const c = 2 * Math.PI * radius;
  const ratio = state.timer.total ? (state.timer.remaining / state.timer.total) : 0;
  const offset = c * (1 - ratio);
  const stroke = mode === 'focus' ? 'var(--emerald)' : 'var(--lavender-2)';
  const today = localDateKey();
  const completedToday = state.data.pomodoroDate === today ? (state.data.pomodoroCount || 0) : 0;
  const modes = Object.entries(TIMER_MODES).map(([id, cfg]) =>
    `<button class="pill${mode === id ? ' is-active' : ''}" data-action="timer-mode" data-mode="${id}">${cfg.label} · ${cfg.minutes}m</button>`
  ).join('');
  return `<div class="backdrop" data-action="close-modal">
    <section class="modal timer-modal" data-action="stop" role="dialog" aria-labelledby="timerTitle">
      <div class="split"><h2 id="timerTitle">Focus Study Timer</h2><button class="icon-btn" data-action="close-modal" aria-label="Close">✕</button></div>
      <p class="muted" style="margin:4px 0 14px">Pomodoro rhythm with a gentle completion chime. Keeps ticking if you close this window.</p>
      <div class="pills" style="justify-content:center">${modes}</div>
      <div class="timer-ring-wrap">
        <svg viewBox="0 0 128 128" aria-hidden="true">
          <circle class="ring-track" cx="64" cy="64" r="${radius}"></circle>
          <circle id="timerRing" class="timer-ring-value" cx="64" cy="64" r="${radius}" stroke="${stroke}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" transform="rotate(-90 64 64)"></circle>
        </svg>
        <div class="ring-center">
          <strong id="timerClock" class="timer-clock">${formatClock(state.timer.remaining)}</strong>
          <span>${TIMER_MODES[mode].label}</span>
        </div>
      </div>
      <div class="actions" style="justify-content:center;margin-top:16px">
        <button id="timerToggleBtn" class="btn btn-primary" data-action="timer-toggle">${state.timer.running ? 'Pause' : (state.timer.remaining < state.timer.total ? 'Resume' : 'Start')}</button>
        <button class="btn btn-ghost" data-action="timer-reset">Reset</button>
      </div>
      <p class="muted" style="text-align:center;margin:14px 0 0;font-size:0.86rem">Completed focus sessions today: <strong>${completedToday}</strong></p>
    </section>
  </div>`;
}

function referenceModal() {
  const pills = [['all', 'All'], ...QUICK_REF_SECTIONS.map((s) => [s.id, s.title.split(' ')[0]])].map(([id, label]) =>
    `<button class="pill${state.refFilter === id ? ' is-active' : ''}" data-action="ref-filter" data-filter="${id}">${esc(label)}</button>`
  ).join('');
  const sections = QUICK_REF_SECTIONS.filter((s) => state.refFilter === 'all' || state.refFilter === s.id).map((s) =>
    `<section class="ref-card ref-${s.accent}">
      <h3>${esc(s.title)}</h3>
      <dl class="ref-list">${s.items.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    </section>`
  ).join('');
  return `<div class="backdrop" data-action="close-modal">
    <section class="modal ref-modal" data-action="stop" role="dialog" aria-labelledby="refTitle">
      <div class="split"><h2 id="refTitle">Nursing Quick Reference</h2><button class="icon-btn" data-action="close-modal" aria-label="Close">✕</button></div>
      <p class="muted" style="margin:4px 0 12px">Available offline anytime — adult bedside &amp; exam values.</p>
      <div class="pills">${pills}</div>
      <div class="ref-grid">${sections}</div>
      <p class="disclaimer">Standard adult reference ranges for nursing study. Always confirm exact cutoffs with local hospital protocols.</p>
    </section>
  </div>`;
}

function starredModal() {
  const { cards, quiz, total } = starredItems();
  const cardRows = cards.map((entry) =>
    `<div class="starred-row">
      <button class="starred-open" data-action="jump-starred" data-subject="${esc(entry.subjectId)}" data-tab="cards" data-card-id="${esc(entry.item.id)}">
        <span class="code">${esc(entry.code)} · Card</span>
        <strong>${esc(entry.item.front)}</strong>
      </button>
      <button class="star-btn is-starred" data-action="toggle-star-card" data-subject="${esc(entry.subjectId)}" data-id="${esc(entry.item.id)}" aria-label="Remove bookmark">★</button>
    </div>`
  ).join('');
  const quizRows = quiz.map((entry) =>
    `<div class="starred-row">
      <button class="starred-open" data-action="jump-starred" data-subject="${esc(entry.subjectId)}" data-tab="quiz" data-quiz-id="${esc(entry.item.id)}">
        <span class="code">${esc(entry.code)} · MCQ</span>
        <strong>${esc(entry.item.question)}</strong>
      </button>
      <button class="star-btn is-starred" data-action="toggle-star-quiz" data-subject="${esc(entry.subjectId)}" data-id="${esc(entry.item.id)}" aria-label="Remove bookmark">★</button>
    </div>`
  ).join('');
  return `<div class="backdrop" data-action="close-modal">
    <section class="modal" data-action="stop" role="dialog" aria-labelledby="starredTitle">
      <div class="split"><h2 id="starredTitle">★ Revise Before Exam</h2><button class="icon-btn" data-action="close-modal" aria-label="Close">✕</button></div>
      <p class="muted" style="margin:4px 0 14px">${total} bookmarked item${total === 1 ? '' : 's'} across all 8 semesters (${cards.length} cards, ${quiz.length} MCQs).</p>
      ${total ? `<div class="stack">${cardRows}${quizRows}</div>` : '<div class="empty panel"><h3>Nothing starred yet</h3><p>Tap ☆ on any flashcard or MCQ question to save it here for rapid pre-exam review.</p></div>'}
    </section>
  </div>`;
}

function uploadModal() {
  const upload = state.upload;
  const showNew = upload.subjectId === '__new__';
  return `<div class="backdrop" data-action="close-modal">
    <section class="modal" data-action="stop" role="dialog" aria-labelledby="uploadTitle">
      <div class="split"><h2 id="uploadTitle">Upload study files</h2><button class="icon-btn" data-action="close-modal" aria-label="Close">✕</button></div>
      <p class="muted">Choose any semester and subject. Add one or many PDFs, full textbooks, or PPTX decks. Text-based files work best. Scanned pages are not OCR'd in the browser.</p>
      <div class="row-2">
        <label class="field"><span>Semester</span><select id="uploadSemester" ${upload.running ? 'disabled' : ''}>${state.data.semesters.map((semester) => `<option value="${semester.id}"${semester.id === Number(upload.semesterId) ? ' selected' : ''}>Semester ${semester.id}</option>`).join('')}</select></label>
        <label class="field"><span>Subject</span><select id="uploadSubject" ${upload.running ? 'disabled' : ''}>${subjectOptions(upload.semesterId, upload.subjectId)}</select></label>
      </div>
      ${showNew ? `<div class="row-2"><label class="field"><span>Course code</span><input id="newCode" type="text" value="${esc(upload.newCode)}" placeholder="NURB 1214"></label><label class="field"><span>Subject name</span><input id="newName" type="text" value="${esc(upload.newName)}" placeholder="Hormones & Endocrine Basics"></label></div>` : ''}
      <label class="field"><span>PDF or PPTX files</span><input id="uploadFiles" type="file" accept=".pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation" multiple ${upload.running ? 'disabled' : ''}></label>
      <div id="fileList">${fileListHtml()}</div>
      <div id="uploadProgress">${uploadProgressHtml()}</div>
      <div class="actions"><button class="btn btn-primary" data-action="start-upload" ${upload.running ? 'disabled' : ''}>${upload.running ? '<span class="spinner"></span> Working…' : 'Generate study pack'}</button>${upload.running ? '<button class="btn btn-ghost" data-action="cancel-upload">Cancel</button>' : ''}</div>
    </section>
  </div>`;
}

function subjectModal() {
  return `<div class="backdrop" data-action="close-modal"><form class="modal" data-action="stop" id="subjectForm" role="dialog" aria-labelledby="subjectTitle">
    <h2 id="subjectTitle">Add subject · Semester ${state.semesterId}</h2>
    <label class="field"><span>Course code</span><input id="subjectCode" type="text" placeholder="NURB 1214" required></label>
    <label class="field"><span>Subject name</span><input id="subjectName" type="text" placeholder="Hormones & Endocrine Basics" required></label>
    <div class="actions"><button class="btn btn-primary" type="submit">Save subject</button><button class="btn btn-ghost" data-action="close-modal" type="button">Cancel</button></div>
  </form></div>`;
}

function examModal() {
  return `<div class="backdrop" data-action="close-modal"><section class="modal" data-action="stop" role="dialog" aria-labelledby="examTitle">
    <h2 id="examTitle">Exam countdown</h2>
    <p class="muted">Pick the date of your next exam. The badge on Home updates from this device.</p>
    <label class="field"><span>Exam date</span><input id="examDate" type="date" value="${esc(state.data.examDate || '')}"></label>
    <div class="actions"><button class="btn btn-primary" data-action="save-exam">Save</button><button class="btn btn-ghost" data-action="clear-exam">Clear</button></div>
  </section></div>`;
}

function importModal() {
  const pack = state.importPack;
  const preview = pack ? `<div class="preview-box"><strong>Ready to import</strong><p>${pack.flashcards.length} flashcards · ${pack.quiz.length} quiz questions · ${pack.cases.length} clinical cases</p><p class="muted">${esc(pack.code ? pack.code + ' — ' : '')}${esc(pack.name)}</p></div>` : '';
  return `<div class="backdrop" data-action="close-modal"><section class="modal" data-action="stop" role="dialog" aria-labelledby="importTitle">
    <div class="split"><h2 id="importTitle">Import from Old Study Hub</h2><button class="icon-btn" data-action="close-modal" aria-label="Close">✕</button></div>
    <p class="muted">Paste the JSON exported from the previous app, or choose the .json file. Then pick the semester and subject that should receive it.</p>
    <label class="field"><span>Exported JSON</span><textarea id="importJson" placeholder='{"module":"...","flashcards":[],"quiz":[],"cases":[]}'>${esc(state.importText)}</textarea></label>
    <div class="actions"><button class="btn btn-ghost" data-action="pick-import-file">Upload .json</button><button class="btn btn-primary" data-action="preview-import">Preview import</button></div>
    ${state.importError ? `<div class="feedback bad">${esc(state.importError)}</div>` : ''}
    ${preview}
    <div class="row-2" style="margin-top:12px">
      <label class="field"><span>Semester</span><select id="importSemester">${state.data.semesters.map((semester) => `<option value="${semester.id}"${semester.id === Number(state.importSemesterId) ? ' selected' : ''}>Semester ${semester.id}</option>`).join('')}</select></label>
      <label class="field"><span>Subject</span><select id="importSubject">${subjectOptions(state.importSemesterId, state.importSubjectId)}</select></label>
    </div>
    ${state.importSubjectId === '__new__' ? `<div class="row-2"><label class="field"><span>Course code</span><input id="importCode" type="text" value="${esc(state.importCode)}"></label><label class="field"><span>Subject name</span><input id="importName" type="text" value="${esc(state.importName)}"></label></div>` : ''}
    <div class="actions"><button class="btn btn-primary" data-action="confirm-import" ${pack ? '' : 'disabled'}>Import into subject</button></div>
    <details style="margin-top:12px"><summary>Expected JSON format</summary><pre class="sample">${esc(IMPORT_EXAMPLE)}</pre></details>
  </section></div>`;
}

function explainHtml() {
  const explain = state.explain;
  const terms = explain.terms.length ? `<ul>${explain.terms.map((term) => `<li><strong>${esc(term.term)}.</strong> ${esc(term.plain)}</li>`).join('')}</ul>` : '';
  const active = state.tts.active && state.tts.sourceId === 'explain:current';
  return `<div class="backdrop" data-action="close-explain"><section class="modal" data-action="stop" role="dialog" aria-labelledby="explainTitle">
    <div class="split"><h2 id="explainTitle">Explain simply</h2><button class="icon-btn" data-action="close-explain" aria-label="Close">✕</button></div>
    <p class="muted">${esc(explain.title)}</p>
    ${explain.loading ? '<p><span class="spinner"></span> Writing a plain-English explanation…</p>' : ''}
    ${explain.error ? `<div class="feedback bad">${esc(explain.error)}</div>` : ''}
    ${explain.simple ? `<p>${esc(explain.simple)}</p>${terms}${explain.mnemonic ? `<div class="analogy"><strong>Mnemonic. </strong>${esc(explain.mnemonic)}</div>` : ''}<div class="actions" style="margin-top:12px"><button class="btn btn-ghost btn-sm btn-listen${active ? ' is-speaking' : ''}" data-action="listen" data-kind="explain" data-id="current">${active ? '🔊 Speaking…' : '🔊 Listen'}</button>${explain.mnemonic ? '<button class="btn btn-ghost btn-sm" data-action="copy-mnemonic">Copy mnemonic</button>' : ''}</div>` : ''}
  </section></div>`;
}

function render() {
  const app = document.getElementById('app');
  const overlay = document.getElementById('overlay');
  try {
    const viewKey = `${state.view}:${state.view === 'study' ? state.semesterId : ''}:${state.subjectId || ''}`;
    const studyTabKey = state.subjectId ? `${state.subjectId}:${state.studyTab}` : '';
    const viewChanged = viewKey !== lastViewKey;
    const tabChanged = !viewChanged && studyTabKey && studyTabKey !== lastStudyTabKey;
    lastViewKey = viewKey;
    lastStudyTabKey = studyTabKey;

    app.innerHTML = viewHtml();
    overlay.innerHTML = overlayHtml();

    if (viewChanged) {
      app.classList.remove('view-enter');
      void app.offsetWidth;
      app.classList.add('view-enter');
    } else if (tabChanged) {
      const panel = document.getElementById('studyPanel');
      if (panel) {
        panel.classList.remove('tab-enter');
        void panel.offsetWidth;
        panel.classList.add('tab-enter');
      }
    }

    syncNav();
    paintToasts();
  } catch (err) {
    app.innerHTML = `<div class="empty panel"><h3>Something went wrong</h3><p>${esc(err.message)}</p></div>`;
    console.error(err);
  }
}

function currentSubject() {
  return findSubject(state.subjectId);
}

function uploadProgressHtml() {
  const upload = state.upload;
  const warnings = upload.warnings && upload.warnings.length
    ? `<div class="warnings-list">${upload.warnings.map((w) => `<div>${esc(w)}</div>`).join('')}</div>`
    : '';
  if (!upload.status && !warnings) return '';
  return `<div class="preview-box">${upload.status ? `<div class="progress-top"><strong>${esc(upload.status)}</strong><span>${upload.pct}%</span></div><div class="bar" style="margin-top:8px"><span style="width:${upload.pct}%"></span></div><p class="muted" style="margin:8px 0 0">${esc(upload.detail)}</p>` : ''}${warnings}</div>`;
}

function patchUploadProgress() {
  const host = document.getElementById('uploadProgress');
  if (!host) {
    render();
    return;
  }
  host.innerHTML = uploadProgressHtml();
}

function setUploadProgress(pct, status, detail) {
  state.upload.pct = Math.max(0, Math.min(100, Math.round(pct)));
  state.upload.status = status;
  state.upload.detail = detail || '';
  patchUploadProgress();
}

class CancelledError extends Error {
  constructor() {
    super('Cancelled');
    this.name = 'Cancelled';
  }
}

function ensureNotCancelled(job) {
  if (!job || job.cancelled) throw new CancelledError();
}

async function extractPdf(file, job, onProgress) {
  if (!window.pdfjsLib) throw new Error('PDF reader failed to load. Check your connection and try again.');
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  let text = '';
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    ensureNotCancelled(job);
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    text += content.items.map((item) => item.str).join(' ') + '\n';
    if (pageNumber === 1 || pageNumber % 4 === 0 || pageNumber === pdf.numPages) onProgress(pageNumber, pdf.numPages);
  }
  return cleanExtract(text);
}

async function extractPptx(file, job, onProgress) {
  if (!window.JSZip) throw new Error('PowerPoint reader failed to load. Check your connection and try again.');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const names = Object.keys(zip.files).filter((name) => /ppt\/(slides|notesSlides)\/(slide|notesSlide)\d+\.xml$/i.test(name));
  names.sort((a, b) => {
    const rank = (name) => name.includes('/slides/') ? 0 : 1;
    const num = (name) => Number((name.match(/(\d+)\.xml$/) || [0, 0])[1]);
    return rank(a) - rank(b) || num(a) - num(b);
  });
  if (!names.length) throw new Error('No slides were found in that PPTX.');
  let text = '';
  for (let index = 0; index < names.length; index += 1) {
    ensureNotCancelled(job);
    const xml = await zip.files[names[index]].async('string');
    const bits = [];
    const pattern = /<a:t[^>]*>([^<]*)<\/a:t>/g;
    let match = pattern.exec(xml);
    while (match) {
      bits.push(decodeXml(match[1]));
      match = pattern.exec(xml);
    }
    if (bits.length) text += bits.join('') + '\n';
    if (index === 0 || index % 3 === 0 || index === names.length - 1) onProgress(index + 1, names.length);
  }
  return cleanExtract(text);
}

function decodeXml(value) {
  return value.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function resolveUploadSubject() {
  const semester = semesterById(state.upload.semesterId);
  if (!semester) {
    toast('Choose a semester.');
    return null;
  }
  if (state.upload.subjectId === '__new__') {
    const code = state.upload.newCode.trim();
    const name = state.upload.newName.trim();
    if (!code || !name) {
      toast('Enter a course code and subject name.');
      return null;
    }
    const subject = blankSubject(code, name);
    semester.subjects.push(subject);
    state.upload.subjectId = subject.id;
    state.data.lastSubjectId = subject.id;
    save();
    return subject;
  }
  const subject = semester.subjects.find((item) => item.id === state.upload.subjectId);
  if (!subject) {
    toast('Choose a subject, or create a new one.');
    return null;
  }
  return subject;
}

async function runUpload() {
  if (state.upload.running) return;
  const files = selectedFiles.filter((file) => /\.(pdf|pptx)$/i.test(file.name));
  if (!files.length) {
    toast('Choose at least one PDF or PPTX file.');
    return;
  }
  const subject = resolveUploadSubject();
  if (!subject) return;
  const job = { cancelled: false };
  uploadJob = job;
  state.upload.running = true;
  state.upload.warnings = [];
  const totals = { notes: 0, flashcards: 0, quiz: 0, cases: 0 };
  render();
  try {
    for (let fileIndex = 0; fileIndex < files.length; fileIndex += 1) {
      const file = files[fileIndex];
      ensureNotCancelled(job);
      const base = (fileIndex / files.length) * 100;
      const span = 100 / files.length;
      setUploadProgress(base + 2, `Reading ${file.name}`, `File ${fileIndex + 1} of ${files.length}`);
      const text = file.name.toLowerCase().endsWith('.pptx')
        ? await extractPptx(file, job, (done, total) => setUploadProgress(base + span * 0.35 * (done / total), `Reading slides in ${file.name}`, `Slide ${done} of ${total}`))
        : await extractPdf(file, job, (done, total) => setUploadProgress(base + span * 0.35 * (done / total), `Reading ${file.name}`, `Page ${done} of ${total}`));
      if (text.length < 40) {
        state.upload.warnings.push(`${file.name} had almost no extractable text. If it is scanned, run OCR first.`);
        continue;
      }
      const chunks = chunkText(text);
      for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex += 1) {
        ensureNotCancelled(job);
        const portion = (chunkIndex + 1) / chunks.length;
        setUploadProgress(base + span * (0.35 + 0.6 * portion), `Generating study pack`, `${file.name} · section ${chunkIndex + 1} of ${chunks.length}`);
        try {
          const json = await geminiJson(studyPrompt(chunks[chunkIndex], file.name, chunkIndex + 1, chunks.length));
          const pack = packFromModel(json, file.name);
          const counts = mergePack(subject, pack);
          totals.notes += counts.notes;
          totals.flashcards += counts.flashcards;
          totals.quiz += counts.quiz;
          totals.cases += counts.cases;
          subject.updatedAt = Date.now();
          state.data.lastSubjectId = subject.id;
          save();
        } catch (err) {
          if (err instanceof CancelledError) throw err;
          state.upload.warnings.push(`${file.name} section ${chunkIndex + 1}: ${friendlyAiError(err)}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 350));
      }
    }
    state.upload.running = false;
    const made = totals.notes + totals.flashcards + totals.quiz + totals.cases;
    if (!made) {
      setUploadProgress(100, 'Nothing new was added', state.upload.warnings[0] || 'The model returned no study materials.');
      toast(state.upload.warnings[0] || 'No study materials were generated.');
      state.upload.running = false;
      render();
      return;
    }
    state.modal = null;
    toast(`Added ${totals.notes} notes, ${totals.flashcards} cards, ${totals.quiz} questions, ${totals.cases} cases.${state.upload.warnings.length ? ' Some sections were skipped.' : ''}`);
    go('study', subject.id);
  } catch (err) {
    state.upload.running = false;
    if (err instanceof CancelledError) {
      toast('Upload stopped. Anything already generated was saved.');
      render();
      return;
    }
    setUploadProgress(state.upload.pct, 'Upload failed', friendlyAiError(err));
    toast(friendlyAiError(err));
    render();
  } finally {
    if (uploadJob === job) uploadJob = null;
  }
}

function explainSource(kind, id) {
  const found = currentSubject();
  const subject = found && found.subject;
  if (kind === 'subject' && subject) {
    const text = [`${subject.code} ${subject.name}`, ...subject.notes.map((note) => `${note.title}\n${note.bullets.join('\n')}`)].join('\n');
    return { title: `${subject.code} ${subject.name}`, text };
  }
  if (!subject) return null;
  if (kind === 'note') {
    const note = subject.notes.find((item) => item.id === id);
    return note ? { title: note.title, text: `${note.title}\n${note.bullets.join('\n')}` } : null;
  }
  if (kind === 'card') {
    const card = subject.flashcards.find((item) => item.id === id);
    return card ? { title: card.front, text: `Question: ${card.front}\nAnswer: ${card.back}` } : null;
  }
  if (kind === 'quiz') {
    const quiz = subject.quiz.find((item) => item.id === id);
    return quiz ? { title: quiz.question, text: `${quiz.question}\n${quiz.options.join('\n')}\n${quiz.explanation}` } : null;
  }
  if (kind === 'case') {
    const item = subject.cases.find((entry) => entry.id === id);
    return item ? { title: item.title, text: `${item.scenario}\n${item.questions.map((question) => `${question.q}\n${question.a}`).join('\n')}` } : null;
  }
  return null;
}

async function runExplain(kind, id) {
  const source = explainSource(kind, id);
  if (!source) return;
  state.explain = { open: true, loading: true, error: '', title: source.title, simple: '', mnemonic: '', terms: [] };
  render();
  try {
    const json = await geminiJson(explainPrompt(source.title, source.text));
    state.explain.loading = false;
    state.explain.simple = String(json.simple || json.explanation || '').trim();
    state.explain.mnemonic = String(json.mnemonic || '').trim();
    state.explain.terms = asArray(json.terms).map((term) => ({ term: String(term.term || '').trim(), plain: String(term.plain || term.meaning || '').trim() })).filter((term) => term.term && term.plain).slice(0, 6);
    if (!state.explain.simple && !state.explain.mnemonic) throw new Error('The explanation came back empty.');
  } catch (err) {
    state.explain.loading = false;
    state.explain.error = friendlyAiError(err);
  }
  render();
}

function normalisePbl(raw) {
  const data = raw && typeof raw === 'object' ? raw : {};
  let patho = data.pathophysiology || data.patho || {};
  if (typeof patho === 'string') patho = { simple: patho, analogy: '' };
  const result = {
    title: String(data.title || 'Key facts').trim(),
    keyFacts: stringList(data.keyFacts || data.key_facts || data.facts, 8),
    learningIssues: stringList(data.learningIssues || data.learning_issues || data.issues, 6),
    pathophysiology: {
      simple: String(patho.simple || patho.explanation || '').trim(),
      analogy: String(patho.analogy || patho.everyday || '').trim()
    },
    adpie: {
      assessment: stringList(data.adpie?.assessment, 5),
      diagnosis: stringList(data.adpie?.diagnosis || data.adpie?.nursingDiagnosis, 5),
      planning: stringList(data.adpie?.planning, 5),
      implementation: stringList(data.adpie?.implementation, 5),
      evaluation: stringList(data.adpie?.evaluation, 5)
    },
    viva: asArray(data.viva || data.vivaQA).slice(0, 5).map((item) => ({
      id: uid(),
      q: String(item.q || item.question || '').trim(),
      a: String(item.a || item.answer || '').trim()
    })).filter((item) => item.q)
  };
  const amount = result.keyFacts.length + result.learningIssues.length + result.viva.length + Object.values(result.adpie).reduce((sum, list) => sum + list.length, 0);
  if (!amount && !result.pathophysiology.simple) throw new Error('The PBL solution came back empty.');
  return result;
}

async function solvePbl() {
  const scenario = (document.getElementById('pblInput')?.value || state.pbl.input || '').trim();
  state.pbl.input = scenario;
  if (scenario.length < 20) {
    toast('Paste a slightly fuller clinical scenario first.');
    return;
  }
  state.pbl.loading = true;
  state.pbl.error = '';
  render();
  try {
    const json = await geminiJson(pblPrompt(scenario));
    state.pbl.result = normalisePbl(json);
  } catch (err) {
    state.pbl.error = friendlyAiError(err);
  } finally {
    state.pbl.loading = false;
    render();
  }
}

function pblPlain(result) {
  const lines = [result.title, '', 'Key facts', ...result.keyFacts.map((item) => '- ' + item), '', 'Learning issues', ...result.learningIssues.map((item) => '- ' + item), '', 'Pathophysiology', result.pathophysiology.simple, result.pathophysiology.analogy ? 'Analogy: ' + result.pathophysiology.analogy : '', '', 'ADPIE'];
  [['Assessment', result.adpie.assessment], ['Diagnosis', result.adpie.diagnosis], ['Planning', result.adpie.planning], ['Implementation', result.adpie.implementation], ['Evaluation', result.adpie.evaluation]].forEach(([title, items]) => {
    lines.push(title, ...items.map((item) => '- ' + item), '');
  });
  lines.push('Viva');
  result.viva.forEach((item) => lines.push('Q: ' + item.q, 'A: ' + item.a, ''));
  return lines.filter((line) => line !== undefined).join('\n');
}

function exportBackup() {
  const payload = {
    app: 'MedBloom',
    version: 1,
    exportedAt: new Date().toISOString(),
    examDate: state.data.examDate,
    lastSubjectId: state.data.lastSubjectId,
    semesters: state.data.semesters
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `medbloom-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  toast('Backup downloaded. Your API key stays on this device.');
}

function restoreBackup(text) {
  let data;
  try {
    data = JSON.parse(String(text || '').replace(/^\uFEFF/, ''));
  } catch (err) {
    toast('That file is not valid JSON.');
    return;
  }
  const semesters = data.semesters || data.data?.semesters;
  if (!Array.isArray(semesters)) {
    toast('This file is not a MedBloom backup.');
    return;
  }
  if (!window.confirm('Replace all 8 semesters on this device with the backup?')) return;
  const next = repair({
    examDate: data.examDate ?? data.data?.examDate ?? '',
    lastSubjectId: data.lastSubjectId ?? data.data?.lastSubjectId ?? '',
    geminiKey: state.data.geminiKey,
    semesters
  });
  state.data.semesters = next.semesters;
  state.data.examDate = next.examDate;
  state.data.lastSubjectId = next.lastSubjectId;
  save();
  toast('Backup restored.');
  go('home');
}

function previewImport(text) {
  state.importText = text;
  try {
    const pack = normalizeImport(JSON.parse(String(text || '').replace(/^\uFEFF/, '')));
    state.importPack = pack;
    state.importError = '';
    state.importCode = pack.code;
    state.importName = pack.name;
  } catch (err) {
    state.importPack = null;
    state.importError = err.message || 'Could not read that JSON.';
  }
  render();
}

function confirmImport() {
  const pack = state.importPack;
  if (!pack) {
    toast('Preview a valid export first.');
    return;
  }
  const semester = semesterById(state.importSemesterId);
  if (!semester) return;
  let subject;
  if (state.importSubjectId === '__new__') {
    const code = state.importCode.trim();
    const name = state.importName.trim() || pack.name;
    if (!code || !name) {
      toast('Add a course code and subject name.');
      return;
    }
    subject = blankSubject(code, name);
    semester.subjects.push(subject);
  } else {
    subject = semester.subjects.find((item) => item.id === state.importSubjectId);
    if (!subject) {
      toast('Choose a subject.');
      return;
    }
  }
  const counts = mergePack(subject, pack);
  subject.updatedAt = Date.now();
  state.data.lastSubjectId = subject.id;
  save();
  state.modal = null;
  state.importPack = null;
  toast(`Imported ${counts.flashcards} cards, ${counts.quiz} questions, and ${counts.cases} cases.`);
  go('study', subject.id);
}

function onClick(event) {
  const nav = event.target.closest('[data-nav]');
  if (nav && !event.target.closest('[data-action]')) {
    go(nav.dataset.nav);
    return;
  }
  const element = event.target.closest('[data-action]');
  if (!element) return;
  const action = element.dataset.action;
  if (action === 'stop') return;
  if (action === 'close-modal' && state.upload.running) return;
  if (action === 'toggle-theme') {
    setTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
    return;
  }
  if (action === 'open-settings') {
    state.drawer = true;
    state.keyDraft = state.data.geminiKey || '';
    render();
    return;
  }
  if (action === 'close-drawer') {
    state.drawer = false;
    render();
    return;
  }
  if (action === 'close-modal') {
    stopSpeech();
    state.modal = null;
    render();
    return;
  }
  if (action === 'close-explain') {
    stopSpeech();
    state.explain.open = false;
    render();
    return;
  }
  if (action === 'open-upload') {
    const semester = semesterById(state.semesterId) || state.data.semesters[0];
    const subjectOk = semester.subjects.some((subject) => subject.id === state.subjectId);
    selectedFiles = [];
    state.upload = emptyUpload();
    state.upload.semesterId = semester.id;
    state.upload.subjectId = subjectOk ? state.subjectId : (semester.subjects[0]?.id || '__new__');
    state.modal = 'upload';
    state.drawer = false;
    render();
    return;
  }
  if (action === 'open-add-subject') {
    state.modal = 'subject';
    render();
    return;
  }
  if (action === 'save-subject') {
    const code = document.getElementById('subjectCode')?.value.trim() || '';
    const name = document.getElementById('subjectName')?.value.trim() || '';
    if (!code || !name) {
      toast('Enter a course code and a name.');
      return;
    }
    const subject = blankSubject(code, name);
    semesterById(state.semesterId).subjects.push(subject);
    state.data.lastSubjectId = subject.id;
    save();
    state.modal = null;
    toast('Subject added.');
    go('study', subject.id);
    return;
  }
  if (action === 'open-semester') {
    state.semesterId = Number(element.dataset.id);
    go('study');
    return;
  }
  if (action === 'set-semester') {
    state.semesterId = Number(element.dataset.id);
    if (state.subjectId) go('study');
    else render();
    return;
  }
  if (action === 'open-subject') {
    go('study', element.dataset.id);
    return;
  }
  if (action === 'close-subject') {
    go('study');
    return;
  }
  if (action === 'continue-study') {
    const found = findSubject(state.data.lastSubjectId);
    if (!found) {
      state.semesterId = 1;
      go('study');
      return;
    }
    state.studyTab = found.subject.flashcards.length ? 'cards' : 'notes';
    go('study', found.subject.id);
    return;
  }
  if (action === 'set-tab') {
    stopSpeech();
    state.studyTab = element.dataset.tab;
    render();
    return;
  }
  if (action === 'flip-card') {
    if (event.target.closest('.star-btn')) return;
    if (state.tts.active && state.tts.sourceId.startsWith('card:')) stopSpeech();
    state.cardFlipped = !state.cardFlipped;
    document.querySelector('.flip-inner')?.classList.toggle('is-flipped', state.cardFlipped);
    recordStudyActivity();
    return;
  }
  if (action === 'next-card' || action === 'prev-card') {
    stopSpeech();
    const found = currentSubject();
    const cards = found ? filteredCards(found.subject) : [];
    if (!cards.length) return;
    state.cardIndex = (state.cardIndex + (action === 'next-card' ? 1 : -1) + cards.length) % cards.length;
    state.cardFlipped = false;
    render();
    return;
  }
  if (action === 'card-filter') {
    stopSpeech();
    state.cardFilter = element.dataset.filter;
    state.cardIndex = 0;
    state.cardFlipped = false;
    render();
    return;
  }
  if (action === 'quiz-filter') {
    state.quizFilter = element.dataset.filter;
    state.quizIndex = 0;
    state.quizPicked = null;
    state.quizScore = 0;
    render();
    return;
  }
  if (action === 'toggle-star-card') {
    event.stopPropagation();
    const found = element.dataset.subject ? findSubject(element.dataset.subject) : currentSubject();
    const card = found?.subject.flashcards.find((item) => item.id === element.dataset.id);
    if (!card) return;
    card.starred = !card.starred;
    found.subject.updatedAt = Date.now();
    save();
    toast(card.starred ? '★ Saved to Revise Before Exam' : 'Removed from starred');
    render();
    return;
  }
  if (action === 'toggle-star-quiz') {
    event.stopPropagation();
    const found = element.dataset.subject ? findSubject(element.dataset.subject) : currentSubject();
    const question = found?.subject.quiz.find((item) => item.id === element.dataset.id);
    if (!question) return;
    question.starred = !question.starred;
    found.subject.updatedAt = Date.now();
    save();
    toast(question.starred ? '★ Saved to Revise Before Exam' : 'Removed from starred');
    render();
    return;
  }
  if (action === 'open-timer') {
    state.drawer = false;
    state.modal = 'timer';
    render();
    return;
  }
  if (action === 'timer-mode') {
    setTimerMode(element.dataset.mode);
    return;
  }
  if (action === 'timer-toggle') {
    if (state.timer.running) stopTimerLoop();
    else startTimer();
    syncTimerUi();
    return;
  }
  if (action === 'timer-reset') {
    stopTimerLoop();
    state.timer.remaining = state.timer.total;
    syncTimerUi();
    return;
  }
  if (action === 'open-reference') {
    state.drawer = false;
    state.modal = 'reference';
    render();
    return;
  }
  if (action === 'ref-filter') {
    state.refFilter = element.dataset.filter;
    render();
    return;
  }
  if (action === 'open-starred') {
    state.drawer = false;
    state.modal = 'starred';
    render();
    return;
  }
  if (action === 'jump-starred') {
    const found = findSubject(element.dataset.subject);
    if (!found) return;
    state.modal = null;
    state.studyTab = element.dataset.tab === 'quiz' ? 'quiz' : 'cards';
    if (state.studyTab === 'cards') {
      state.cardFilter = 'all';
      const idx = found.subject.flashcards.findIndex((c) => c.id === element.dataset.cardId);
      state.cardIndex = idx >= 0 ? idx : 0;
      state.cardFlipped = false;
    } else {
      state.quizFilter = 'all';
      const idx = found.subject.quiz.findIndex((q) => q.id === element.dataset.quizId);
      state.quizIndex = idx >= 0 ? idx : 0;
      state.quizPicked = null;
    }
    go('study', found.subject.id);
    return;
  }
  if (action === 'dismiss-install') {
    state.installDismissed = true;
    try { localStorage.setItem(INSTALL_DISMISS_KEY, '1'); } catch (e) {}
    render();
    return;
  }
  if (action === 'card-status') {
    const found = currentSubject();
    const card = found?.subject.flashcards.find((item) => item.id === element.dataset.id);
    if (!card) return;
    card.status = element.dataset.status;
    if (state.cardFilter !== 'all') state.cardFlipped = false;
    found.subject.updatedAt = Date.now();
    recordStudyActivity();
    save();
    render();
    return;
  }
  if (action === 'quiz-pick') {
    if (state.quizPicked !== null) return;
    const found = currentSubject();
    const list = found ? filteredQuiz(found.subject) : [];
    const question = list[state.quizIndex];
    if (!question) return;
    state.quizPicked = Number(element.dataset.index);
    if (state.quizPicked === question.answer) state.quizScore += 1;
    recordStudyActivity();
    render();
    return;
  }
  if (action === 'quiz-next') {
    state.quizIndex += 1;
    state.quizPicked = null;
    render();
    return;
  }
  if (action === 'quiz-restart') {
    state.quizIndex = 0;
    state.quizPicked = null;
    state.quizScore = 0;
    render();
    return;
  }
  if (action === 'reveal') {
    state.reveals[element.dataset.id] = !state.reveals[element.dataset.id];
    render();
    return;
  }
  if (action === 'listen') {
    handleListen(element.dataset.kind, element.dataset.id);
    return;
  }
  if (action === 'tts-toggle') {
    togglePauseSpeech();
    return;
  }
  if (action === 'tts-stop') {
    stopSpeech();
    return;
  }
  if (action === 'tts-cycle-speed') {
    const idx = SPEECH_SPEEDS.findIndex((sp) => sp.value === Number(state.tts.speed));
    const next = SPEECH_SPEEDS[(idx + 1) % SPEECH_SPEEDS.length];
    setSpeechSpeed(next.value);
    return;
  }
  if (action === 'tts-set-speed') {
    setSpeechSpeed(Number(element.dataset.speed));
    if (state.drawer) render();
    return;
  }
  if (action === 'tts-preview') {
    speakText('Hello, I am your calm MedBloom study companion. Remember, insulin lowers blood glucose by helping cells absorb sugar safely.', 'Voice preview', 'preview:voice');
    return;
  }
  if (action === 'explain') {
    runExplain(element.dataset.kind, element.dataset.id);
    return;
  }
  if (action === 'delete-subject') {
    const located = findSubject(element.dataset.id);
    if (!located) return;
    if (!window.confirm(`Delete ${located.subject.code} and all of its materials?`)) return;
    located.semester.subjects = located.semester.subjects.filter((item) => item.id !== located.subject.id);
    if (state.data.lastSubjectId === located.subject.id) state.data.lastSubjectId = '';
    save();
    toast('Subject deleted.');
    if (state.subjectId === located.subject.id) go('study');
    else render();
    return;
  }
  if (action === 'delete-note' || action === 'delete-card' || action === 'delete-quiz' || action === 'delete-case') {
    const found = currentSubject();
    if (!found) return;
    const key = action === 'delete-note' ? 'notes' : action === 'delete-card' ? 'flashcards' : action === 'delete-quiz' ? 'quiz' : 'cases';
    found.subject[key] = found.subject[key].filter((item) => item.id !== element.dataset.id);
    if (action === 'delete-quiz') {
      state.quizPicked = null;
      if (state.quizIndex >= found.subject.quiz.length) state.quizIndex = Math.max(0, found.subject.quiz.length - 1);
    }
    found.subject.updatedAt = Date.now();
    save();
    render();
    return;
  }
  if (action === 'open-exam') {
    state.modal = 'exam';
    render();
    return;
  }
  if (action === 'save-exam') {
    state.data.examDate = document.getElementById('examDate')?.value || '';
    save();
    state.modal = null;
    render();
    return;
  }
  if (action === 'clear-exam') {
    state.data.examDate = '';
    save();
    state.modal = null;
    render();
    return;
  }
  if (action === 'load-sample') {
    state.pbl.input = SAMPLE_PBL;
    state.pbl.error = '';
    render();
    return;
  }
  if (action === 'solve-pbl') {
    solvePbl();
    return;
  }
  if (action === 'copy-pbl' && state.pbl.result) {
    navigator.clipboard?.writeText(pblPlain(state.pbl.result)).then(() => toast('Care plan copied.')).catch(() => toast('Could not copy from this browser.'));
    return;
  }
  if (action === 'copy-mnemonic') {
    navigator.clipboard?.writeText(state.explain.mnemonic || '').then(() => toast('Mnemonic copied.')).catch(() => toast('Could not copy from this browser.'));
    return;
  }
  if (action === 'open-import') {
    state.modal = 'import';
    state.drawer = false;
    state.importText = '';
    state.importPack = null;
    state.importError = '';
    state.importSemesterId = state.semesterId || 1;
    state.importSubjectId = '__new__';
    state.importCode = '';
    state.importName = '';
    render();
    return;
  }
  if (action === 'pick-import-file') {
    document.getElementById('importFileInput').click();
    return;
  }
  if (action === 'preview-import') {
    previewImport(document.getElementById('importJson')?.value || state.importText || '');
    return;
  }
  if (action === 'confirm-import') {
    confirmImport();
    return;
  }
  if (action === 'export-backup') {
    exportBackup();
    return;
  }
  if (action === 'open-restore') {
    document.getElementById('restoreInput').click();
    return;
  }
  if (action === 'save-key') {
    state.data.geminiKey = (document.getElementById('geminiKey')?.value || '').trim();
    state.keyDraft = state.data.geminiKey;
    save();
    toast(state.data.geminiKey ? 'Gemini key saved on this device.' : 'Key cleared.');
    return;
  }
  if (action === 'test-key') {
    testKey();
    return;
  }
  if (action === 'toggle-key') {
    const input = document.getElementById('geminiKey');
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
    element.textContent = input.type === 'password' ? 'Show' : 'Hide';
    return;
  }
  if (action === 'clear-key') {
    state.data.geminiKey = '';
    state.keyDraft = '';
    save();
    render();
    toast('Gemini key removed from this device.');
    return;
  }
  if (action === 'reset-data') {
    if (!window.confirm('Erase all semesters and restore the starter subject? Your API key is kept.')) return;
    const key = state.data.geminiKey;
    state.data = defaultData();
    state.data.geminiKey = key;
    save();
    state.drawer = false;
    toast('Starter semester restored.');
    go('home');
    return;
  }
  if (action === 'start-upload') {
    runUpload();
    return;
  }
  if (action === 'cancel-upload' && uploadJob) {
    uploadJob.cancelled = true;
    return;
  }
  if (action === 'install-app' && deferredInstall) {
    deferredInstall.prompt();
    deferredInstall = null;
    state.installReady = false;
    render();
  }
}

function onChange(event) {
  const target = event.target;
  if (target.dataset && target.dataset.field && state.subjectId) {
    const found = currentSubject();
    const value = target.value.trim();
    if (!found || !value) {
      render();
      return;
    }
    found.subject[target.dataset.field] = value;
    found.subject.updatedAt = Date.now();
    save();
    document.title = `MedBloom · ${found.subject.code}`;
    return;
  }
  if (target.id === 'uploadSemester') {
    state.upload.semesterId = Number(target.value);
    const nextSem = semesterById(state.upload.semesterId);
    state.upload.subjectId = nextSem?.subjects[0]?.id || '__new__';
    render();
    return;
  }
  if (target.id === 'uploadSubject') {
    state.upload.subjectId = target.value;
    render();
    return;
  }
  if (target.id === 'uploadFiles') {
    const all = Array.from(target.files || []);
    const rejected = all.filter((file) => !/\.(pdf|pptx)$/i.test(file.name));
    selectedFiles = all.filter((file) => /\.(pdf|pptx)$/i.test(file.name));
    if (rejected.length) toast('Only PDF and PPTX files can be processed. Save older PPT files as PPTX first.');
    const host = document.getElementById('fileList');
    if (host) host.innerHTML = fileListHtml();
    else render();
  }
  if (target.id === 'voiceSelect') {
    state.tts.voiceName = target.value;
    try { localStorage.setItem(VOICE_KEY, target.value); } catch (e) {}
    return;
  }
  if (target.id === 'importSemester') {
    state.importSemesterId = Number(target.value);
    state.importSubjectId = '__new__';
    render();
    return;
  }
  if (target.id === 'importSubject') {
    state.importSubjectId = target.value;
    render();
  }
}

function onInput(event) {
  const target = event.target;
  if (target.id === 'librarySearch') {
    state.libraryQuery = target.value;
    const box = document.getElementById('libraryResults');
    if (!box) return;
    const current = viewLibrary();
    const holder = document.createElement('div');
    holder.innerHTML = current;
    const next = holder.querySelector('#libraryResults');
    if (next) box.innerHTML = next.innerHTML;
    return;
  }
  if (target.id === 'pblInput') state.pbl.input = target.value;
  if (target.id === 'importJson') state.importText = target.value;
  if (target.id === 'newCode') state.upload.newCode = target.value;
  if (target.id === 'newName') state.upload.newName = target.value;
  if (target.id === 'importCode') state.importCode = target.value;
  if (target.id === 'importName') state.importName = target.value;
  if (target.id === 'geminiKey') state.keyDraft = target.value;
}

async function testKey() {
  const value = (document.getElementById('geminiKey')?.value || '').trim();
  if (!value) {
    toast('Paste a Gemini API key first.');
    return;
  }
  state.data.geminiKey = value;
  state.keyDraft = value;
  save();
  toast('Checking Gemini key…');
  try {
    const json = await geminiJson('Return JSON {"ok":true} only.');
    if (json && (json.ok === true || json.ok === 'true')) toast('Gemini key works.');
    else toast('Gemini replied, but not in the expected shape. Generation may still work.');
  } catch (err) {
    toast(friendlyAiError(err));
  }
}

function bind() {
  document.body.addEventListener('click', onClick);
  document.body.addEventListener('change', onChange);
  document.body.addEventListener('input', onInput);
  document.body.addEventListener('submit', (event) => {
    event.preventDefault();
    if (event.target && event.target.id === 'subjectForm') {
      const code = document.getElementById('subjectCode')?.value.trim() || '';
      const name = document.getElementById('subjectName')?.value.trim() || '';
      if (!code || !name) {
        toast('Enter a course code and a name.');
        return;
      }
      const subject = blankSubject(code, name);
      semesterById(state.semesterId).subjects.push(subject);
      state.data.lastSubjectId = subject.id;
      save();
      state.modal = null;
      toast('Subject added.');
      go('study', subject.id);
    }
  });
  window.addEventListener('hashchange', applyRoute);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (state.explain.open) {
        stopSpeech();
        state.explain.open = false;
        render();
        return;
      }
      if (state.modal && !state.upload.running) {
        stopSpeech();
        state.modal = null;
        render();
        return;
      }
      if (state.drawer) {
        state.drawer = false;
        render();
      }
      return;
    }
    const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName);
    if (typing || state.view !== 'study' || !state.subjectId || state.studyTab !== 'cards') return;
    if (event.key === ' ') {
      event.preventDefault();
      state.cardFlipped = !state.cardFlipped;
      document.querySelector('.flip-inner')?.classList.toggle('is-flipped', state.cardFlipped);
    }
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const found = currentSubject();
      const cards = found ? filteredCards(found.subject) : [];
      if (!cards.length) return;
      state.cardIndex = (state.cardIndex + (event.key === 'ArrowRight' ? 1 : -1) + cards.length) % cards.length;
      state.cardFlipped = false;
      render();
    }
  });
  document.getElementById('restoreInput').addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;
    restoreBackup(await file.text());
  });
  document.getElementById('importFileInput').addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;
    previewImport(await file.text());
  });
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstall = event;
    state.installReady = true;
    if (state.view === 'home' || state.drawer) render();
  });
  window.addEventListener('appinstalled', () => {
    deferredInstall = null;
    state.installReady = false;
    toast('MedBloom installed on your device!');
    render();
  });
  window.addEventListener('online', () => {
    state.online = true;
    toast('Back online.');
    if (state.view === 'home' || state.drawer) render();
  });
  window.addEventListener('offline', () => {
    state.online = false;
    toast('Offline Mode · Saved notes ready.');
    if (state.view === 'home' || state.drawer) render();
  });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(() => {
      state.swReady = true;
    }).catch(() => {});
  }
  initScrollProgress();
  initRippleEffect();
  initCardTilt();
}

function initScrollProgress() {
  const bar = document.getElementById('scrollProgress');
  if (!bar) return;
  let ticking = false;
  function update() {
    ticking = false;
    const doc = document.documentElement;
    const max = Math.max(0, doc.scrollHeight - doc.clientHeight);
    const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }
  function schedule() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('hashchange', () => setTimeout(schedule, 40));
  update();
}

function initRippleEffect() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.body.addEventListener('pointerdown', (event) => {
    if (reduced.matches) return;
    if (event.button && event.button !== 0) return;
    const target = event.target.closest('.btn, .upload-btn, .icon-btn, .pill, .nav-link, .bn-item, .seg-btn, .option, .exam-badge, .tool-card, .sem-card');
    if (!target || target.disabled) return;
    const rect = target.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 1.6;
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${event.clientX - rect.left - size / 2}px`;
    ripple.style.top = `${event.clientY - rect.top - size / 2}px`;
    target.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
    setTimeout(() => ripple.remove(), 650);
  });
}

function initCardTilt() {
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let activeCard = null;
  let rafId = 0;
  let lastX = 0;
  let lastY = 0;

  function applyTilt() {
    rafId = 0;
    if (!activeCard || !canHover.matches || reduced.matches) return;
    const rect = activeCard.getBoundingClientRect();
    const px = (lastX - rect.left) / Math.max(1, rect.width);
    const py = (lastY - rect.top) / Math.max(1, rect.height);
    const rotY = (px - 0.5) * 10; // max ±5 deg
    const rotX = (0.5 - py) * 10; // max ±5 deg
    activeCard.style.transform = `perspective(900px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-4px)`;
  }

  function resetCard(card) {
    if (!card) return;
    card.style.transform = '';
    card.classList.remove('is-tilting');
  }

  document.body.addEventListener('pointermove', (event) => {
    if (!canHover.matches || reduced.matches) return;
    const card = event.target.closest('.sem-card, .subject-card');
    if (card !== activeCard) {
      resetCard(activeCard);
      activeCard = card;
      if (activeCard) activeCard.classList.add('is-tilting');
    }
    if (!activeCard) return;
    lastX = event.clientX;
    lastY = event.clientY;
    if (!rafId) rafId = requestAnimationFrame(applyTilt);
  }, { passive: true });

  document.body.addEventListener('pointerleave', () => {
    resetCard(activeCard);
    activeCard = null;
  }, true);
}

let starfieldCtrl = null;

function initStarfield() {
  const canvas = document.getElementById('starfield');
  if (!canvas || !canvas.getContext) return null;
  const ctx = canvas.getContext('2d');
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let stars = [];
  let rafId = 0;
  let width = 0;
  let height = 0;

  function makeStar(randomY) {
    const roll = Math.random();
    let rgb = '248, 250, 252'; // crisp starlight white
    if (roll < 0.12) rgb = '168, 130, 221'; // faint lavender
    else if (roll < 0.22) rgb = '34, 197, 94'; // faint emerald
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + 4,
      r: 0.5 + Math.random() * 0.6, // 1px - 2.2px diameter
      baseAlpha: 0.18 + Math.random() * 0.38,
      twinkleAmp: 0.08 + Math.random() * 0.18,
      twinkleSpeed: 0.0005 + Math.random() * 0.0012,
      phase: Math.random() * Math.PI * 2,
      vy: 0.07 + Math.random() * 0.2,
      vx: (Math.random() - 0.5) * 0.05,
      rgb
    };
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(60, Math.max(45, Math.round((width * height) / 22000)));
    stars = Array.from({ length: count }, () => makeStar(true));
  }

  function draw(now, animate) {
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < stars.length; i += 1) {
      const s = stars[i];
      if (animate) {
        s.y -= s.vy;
        s.x += s.vx;
        if (s.y < -4) Object.assign(s, makeStar(false));
        if (s.x < -4) s.x = width + 4;
        else if (s.x > width + 4) s.x = -4;
      }
      const twinkle = animate ? Math.sin(now * s.twinkleSpeed + s.phase) * s.twinkleAmp : 0;
      const alpha = Math.max(0.06, Math.min(0.68, s.baseAlpha + twinkle));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${s.rgb}, ${alpha.toFixed(3)})`;
      ctx.fill();
      if (s.r > 0.92) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * 2.4, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${s.rgb}, ${(alpha * 0.16).toFixed(3)})`;
        ctx.fill();
      }
    }
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function tick(now) {
    if (document.hidden || document.documentElement.getAttribute('data-theme') !== 'dark' || reducedQuery.matches) {
      stop();
      return;
    }
    draw(now, true);
    rafId = requestAnimationFrame(tick);
  }

  function sync() {
    stop();
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (!isDark) {
      ctx.clearRect(0, 0, width, height);
      return;
    }
    if (reducedQuery.matches) {
      draw(performance.now(), false);
      return;
    }
    if (!document.hidden) rafId = requestAnimationFrame(tick);
  }

  resize();
  sync();
  window.addEventListener('resize', () => {
    resize();
    sync();
  }, { passive: true });
  document.addEventListener('visibilitychange', sync);
  if (reducedQuery.addEventListener) reducedQuery.addEventListener('change', sync);
  else if (reducedQuery.addListener) reducedQuery.addListener(sync);

  return { sync };
}

let ttsChunks = [];
let ttsChunkIndex = 0;
let ttsRunId = 0;
let activeUtterance = null;

function speedMeta(value) {
  return SPEECH_SPEEDS.find((sp) => sp.value === Number(value)) || SPEECH_SPEEDS[1];
}

function loadVoices() {
  if (!state.tts.supported) return [];
  const all = window.speechSynthesis.getVoices() || [];
  const en = all.filter((v) => /^en([-_]|$)/i.test(v.lang || ''));
  state.tts.voices = en.length ? en : all;
  return state.tts.voices;
}

function scoreVoice(voice) {
  const name = String(voice.name || '').toLowerCase();
  const lang = String(voice.lang || '').toLowerCase();
  let score = lang.startsWith('en') ? 10 : 0;
  for (let i = 0; i < PREFERRED_VOICES.length; i += 1) {
    if (name.includes(PREFERRED_VOICES[i])) {
      score += 200 - i * 6;
      break;
    }
  }
  if (/female|woman|girl/i.test(name)) score += 35;
  if (/natural|neural|online|enhanced|premium/i.test(name)) score += 18;
  if (/\b(male|david|mark|george|daniel|james|ryan|richard|paul|guy|fred|thomas|alex)\b/i.test(name)) score -= 60;
  return score;
}

function pickPreferredVoice() {
  const voices = state.tts.voices.length ? state.tts.voices : loadVoices();
  if (!voices.length) return null;
  if (state.tts.voiceName) {
    const manual = voices.find((v) => v.name === state.tts.voiceName);
    if (manual) return manual;
  }
  return [...voices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] || null;
}

function voiceOptionsHtml() {
  const voices = state.tts.voices.length ? state.tts.voices : loadVoices();
  return [...voices]
    .sort((a, b) => scoreVoice(b) - scoreVoice(a))
    .map((v) => `<option value="${esc(v.name)}"${v.name === state.tts.voiceName ? ' selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`)
    .join('');
}

function splitSpeechChunks(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const parts = clean.match(/[^.!?;\n]+[.!?;\n]*/g) || [clean];
  const chunks = [];
  let buf = '';
  for (const raw of parts) {
    const part = raw.trim();
    if (!part) continue;
    if ((buf + ' ' + part).trim().length <= 220) buf = (buf + ' ' + part).trim();
    else {
      if (buf) chunks.push(buf);
      buf = part.slice(0, 220);
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

function paintMiniPlayer() {
  const host = document.getElementById('ttsBar');
  if (host) {
    if (!state.tts.active) {
      host.innerHTML = '';
    } else {
      const sp = speedMeta(state.tts.speed);
      host.innerHTML = `<div class="tts-player${state.tts.paused ? ' is-paused' : ''}" role="region" aria-label="Read-aloud player">
        <div class="sound-wave" aria-hidden="true"><span></span><span></span><span></span></div>
        <span class="tts-label">${esc(state.tts.label || 'Reading aloud')}</span>
        <button class="tts-ctrl" data-action="tts-cycle-speed" title="Change reading speed">${sp.label}</button>
        <button class="tts-icon-btn" data-action="tts-toggle" aria-label="${state.tts.paused ? 'Resume' : 'Pause'}">${state.tts.paused ? '▶' : '❚❚'}</button>
        <button class="tts-icon-btn" data-action="tts-stop" aria-label="Stop reading">✕</button>
      </div>`;
    }
  }
  document.querySelectorAll('.btn-listen[data-kind]').forEach((btn) => {
    const id = `${btn.dataset.kind}:${btn.dataset.id}`;
    const isThis = state.tts.active && state.tts.sourceId === id;
    btn.classList.toggle('is-speaking', isThis);
    if (btn.dataset.kind === 'pbl-full') btn.textContent = isThis ? '🔊 Speaking…' : '🔊 Listen to full PBL';
    else btn.textContent = isThis ? '🔊 Speaking…' : '🔊 Listen';
  });
}

function speakNextChunk(runId) {
  if (runId !== ttsRunId || !state.tts.active) return;
  if (ttsChunkIndex >= ttsChunks.length) {
    stopSpeech();
    return;
  }
  const utterance = new SpeechSynthesisUtterance(ttsChunks[ttsChunkIndex]);
  activeUtterance = utterance;
  const voice = pickPreferredVoice();
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang || 'en-GB';
  } else {
    utterance.lang = 'en-GB';
  }
  utterance.rate = speedMeta(state.tts.speed).rate;
  utterance.pitch = 1.03;
  utterance.volume = 0.96;
  utterance.onend = () => {
    if (runId !== ttsRunId) return;
    activeUtterance = null;
    ttsChunkIndex += 1;
    speakNextChunk(runId);
  };
  utterance.onerror = (err) => {
    if (runId !== ttsRunId) return;
    activeUtterance = null;
    const reason = err && err.error ? err.error : '';
    if (reason === 'interrupted' || reason === 'canceled') return;
    stopSpeech();
    if (reason) toast(`Voice unavailable (${reason}). Try another voice in Settings.`);
  };
  window.speechSynthesis.speak(utterance);
}

function speakText(text, label, sourceId) {
  if (!state.tts.supported) {
    toast('Read-aloud is not supported in this browser.');
    return;
  }
  if (state.tts.active && state.tts.sourceId === sourceId) {
    togglePauseSpeech();
    return;
  }
  const chunks = splitSpeechChunks(text);
  if (!chunks.length) return;
  try { window.speechSynthesis.cancel(); } catch (e) {}
  ttsRunId += 1;
  const runId = ttsRunId;
  ttsChunks = chunks;
  ttsChunkIndex = 0;
  state.tts.active = true;
  state.tts.paused = false;
  state.tts.label = label;
  state.tts.sourceId = sourceId;
  paintMiniPlayer();
  setTimeout(() => speakNextChunk(runId), 45);
}

function togglePauseSpeech() {
  if (!state.tts.supported || !state.tts.active) return;
  if (state.tts.paused) {
    state.tts.paused = false;
    window.speechSynthesis.resume();
  } else {
    state.tts.paused = true;
    window.speechSynthesis.pause();
  }
  paintMiniPlayer();
}

function stopSpeech() {
  ttsRunId += 1;
  activeUtterance = null;
  ttsChunks = [];
  ttsChunkIndex = 0;
  if (state.tts.supported) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }
  if (state.tts.active || state.tts.paused) {
    state.tts.active = false;
    state.tts.paused = false;
    state.tts.label = '';
    state.tts.sourceId = '';
  }
  paintMiniPlayer();
}

function setSpeechSpeed(value) {
  const sp = speedMeta(value);
  state.tts.speed = sp.value;
  try { localStorage.setItem(SPEED_KEY, String(sp.value)); } catch (e) {}
  if (state.tts.supported && state.tts.active && ttsChunks.length) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
    ttsRunId += 1;
    const runId = ttsRunId;
    state.tts.paused = false;
    paintMiniPlayer();
    setTimeout(() => speakNextChunk(runId), 45);
  } else {
    paintMiniPlayer();
  }
}

function handleListen(kind, id) {
  if (kind === 'note') {
    const found = currentSubject();
    const note = found?.subject.notes.find((item) => item.id === id);
    if (!note) return;
    speakText(`${note.title}. ${note.bullets.join('. ')}`, note.title, `note:${note.id}`);
    return;
  }
  if (kind === 'card') {
    const found = currentSubject();
    const card = found?.subject.flashcards.find((item) => item.id === id);
    if (!card) return;
    const text = state.cardFlipped ? `Answer. ${card.back}` : `Question. ${card.front}`;
    const label = state.cardFlipped ? 'Flashcard Answer' : 'Flashcard Question';
    speakText(text, label, `card:${card.id}`);
    return;
  }
  if (kind === 'explain') {
    const ex = state.explain;
    const termText = ex.terms.map((t) => `${t.term}: ${t.plain}`).join('. ');
    const mnem = ex.mnemonic ? `Mnemonic to remember: ${ex.mnemonic}.` : '';
    speakText(`${ex.title}. ${ex.simple}. ${termText}. ${mnem}`, 'Explain Simply', 'explain:current');
    return;
  }
  if (kind === 'pbl-patho' && state.pbl.result) {
    const p = state.pbl.result.pathophysiology;
    speakText(`Simple pathophysiology. ${p.simple}. ${p.analogy ? 'Everyday analogy: ' + p.analogy : ''}`, 'Pathophysiology', 'pbl:patho');
    return;
  }
  if (kind === 'pbl-adpie' && state.pbl.result) {
    const a = state.pbl.result.adpie;
    const text = [
      `Assessment. ${a.assessment.join('. ')}`,
      `Diagnosis. ${a.diagnosis.join('. ')}`,
      `Planning. ${a.planning.join('. ')}`,
      `Implementation. ${a.implementation.join('. ')}`,
      `Evaluation. ${a.evaluation.join('. ')}`
    ].join('. ');
    speakText(text, 'ADPIE Care Plan', 'pbl:adpie');
    return;
  }
  if (kind === 'pbl-full' && state.pbl.result) {
    speakText(pblPlain(state.pbl.result), state.pbl.result.title || 'PBL Solution', 'pbl:full');
  }
}

function initSpeech() {
  if (!state.tts.supported) return;
  try {
    state.tts.voiceName = localStorage.getItem(VOICE_KEY) || '';
    const savedSpeed = Number(localStorage.getItem(SPEED_KEY));
    if (SPEECH_SPEEDS.some((sp) => sp.value === savedSpeed)) state.tts.speed = savedSpeed;
  } catch (e) {}
  loadVoices();
  if (typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', () => {
      loadVoices();
      if (state.drawer) {
        const sel = document.getElementById('voiceSelect');
        if (sel) sel.innerHTML = `<option value="">Auto (softest English female voice)</option>${voiceOptionsHtml()}`;
      }
    });
  } else {
    window.speechSynthesis.onvoiceschanged = () => loadVoices();
  }
  window.addEventListener('pagehide', stopSpeech);
  window.addEventListener('beforeunload', stopSpeech);
}

function init() {
  state.data = loadData();
  state.theme = document.documentElement.getAttribute('data-theme') || 'dark';
  state.online = navigator.onLine !== false;
  try { state.installDismissed = localStorage.getItem(INSTALL_DISMISS_KEY) === '1'; } catch (e) {}
  state.semesterId = findSubject(state.data.lastSubjectId)?.semester.id || 1;
  if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }
  initSpeech();
  starfieldCtrl = initStarfield();
  bind();
  applyRoute();
  syncTimerUi();
  setTimeout(() => document.getElementById('splash')?.remove(), 1500);
}

document.addEventListener('DOMContentLoaded', init);

import { ProgressState, SubjectData, SubjectCode } from './types';

export const PHY_DATA: SubjectData[] = [
  { sec: 'Section A (35 Marks)', unit: 'Unit 1 — Electrostatics', marks: 8, chapters: ['Electric Charges & Fields', 'Electrostatic Potential & Capacitance'] },
  { sec: '', unit: 'Unit 2 — Current Electricity', marks: 7, chapters: ['Current Electricity'] },
  { sec: '', unit: 'Unit 3 — Magnetic Effects of Current & Magnetism', marks: 8, chapters: ['Moving Charges & Magnetism', 'Magnetism & Matter'] },
  { sec: '', unit: 'Unit 4 — Electromagnetic Induction & AC', marks: 8, chapters: ['Electromagnetic Induction', 'Alternating Current'] },
  { sec: '', unit: 'Unit 5 — Electromagnetic Waves', marks: 4, chapters: ['Electromagnetic Waves'] },
  { sec: 'Section B (35 Marks)', unit: 'Unit 6 — Optics', marks: 13, chapters: ['Ray Optics & Optical Instruments', 'Wave Optics'] },
  { sec: '', unit: 'Unit 7 — Dual Nature', marks: 6, chapters: ['Dual Nature of Radiation & Matter'] },
  { sec: '', unit: 'Unit 8 — Atoms & Nuclei', marks: 8, chapters: ['Atoms', 'Nuclei'] },
  { sec: '', unit: 'Unit 9 — Electronic Devices', marks: 8, chapters: ['Semiconductor Electronics'] },
];

export const CHEM_DATA: SubjectData[] = [
  { unit: 'Unit 1', marks: 8, branch: 'Physical', chapters: ['Solutions'] },
  { unit: 'Unit 2', marks: 7, branch: 'Physical', chapters: ['Electrochemistry'] },
  { unit: 'Unit 3', marks: 7, branch: 'Physical', chapters: ['Chemical Kinetics'] },
  { unit: 'Unit 4', marks: 6, branch: 'Inorganic', chapters: ['The d- and f-Block Elements'] },
  { unit: 'Unit 5', marks: 7, branch: 'Inorganic', chapters: ['Coordination Compounds'] },
  { unit: 'Unit 6', marks: 7, branch: 'Organic', chapters: ['Haloalkanes & Haloarenes'] },
  { unit: 'Unit 7', marks: 7, branch: 'Organic', chapters: ['Alcohols, Phenols & Ethers'] },
  { unit: 'Unit 8', marks: 8, branch: 'Organic', chapters: ['Aldehydes, Ketones & Carboxylic Acids'] },
  { unit: 'Unit 9', marks: 6, branch: 'Organic', chapters: ['Amines'] },
  { unit: 'Unit 10', marks: 7, branch: 'Organic', chapters: ['Biomolecules'] },
];

export const MATH_DATA: SubjectData[] = [
  { unit: 'Unit 1 — Relations and Functions', marks: 10, chapters: ['Relations & Functions', 'Inverse Trigonometric Functions'] },
  { unit: 'Unit 2 — Algebra', marks: 15, chapters: ['Matrices', 'Determinants'] },
  { unit: 'Unit 3 — Calculus', marks: 44, chapters: ['Continuity & Differentiability', 'Applications of Derivatives', 'Integrals', 'Applications of Integrals', 'Differential Equations'] },
  { unit: 'Unit 4 — Vectors and Three-Dimensional Geometry', marks: 18, chapters: ['Vectors', 'Three-Dimensional Geometry'] },
  { unit: 'Unit 5 — Linear Programming', marks: 5, chapters: ['Linear Programming'] },
  { unit: 'Unit 6 — Probability', marks: 8, chapters: ['Probability'] },
];

// UP Board 2026-27 syllabus: English (117), one paper of 100 marks.
export const ENG_DATA: SubjectData[] = [
  {
    unit: 'Unit 1 — Reading',
    marks: 15,
    note: 'One long unseen passage: 4 very short answers (4 × 3 = 12) + 3 vocabulary questions (3 × 1 = 3)',
    chapters: ['Unseen Passage'],
  },
  {
    unit: 'Unit 2 — Writing',
    marks: 20,
    note: 'Article (10) + Letter (10)',
    chapters: ['Article Writing', 'Letter Writing'],
    details: {
      'Article Writing': 'Descriptive, argumentative or autobiographical · about 150 words',
      'Letter Writing': 'To the Editor · Complaint · Business (orders, booking or cancellation, enquiries)',
    },
  },
  {
    unit: 'Unit 3 — Grammar',
    marks: 20,
    note: '10 MCQs (10 × 1) + 5 very short answers (5 × 2)',
    chapters: [
      'Direct & Indirect',
      'Synthesis',
      'Transformation',
      'Syntax',
      'Idioms & Phrases',
      'Phrasal Verbs',
      'Synonyms',
      'Antonyms',
      'One Word Substitution',
      'Homophones',
    ],
    details: { 'Direct & Indirect': 'Narration' },
  },
  {
    unit: 'Unit 3 — Translation',
    title: 'Translation (Hindi to English)',
    marks: 5,
    note: 'A Hindi passage of 7–8 sentences into English',
    chapters: ['Translation (Hindi to English)'],
  },
  {
    sec: 'Literature (40 Marks)',
    unit: 'Unit 4',
    title: 'Flamingo — Prose',
    marks: 15,
    note: '2 short answers (4 + 4) + 1 long answer (7)',
    chapters: ['The Last Lesson', 'Lost Spring', 'Deep Water', 'The Rattrap', 'Indigo', 'Poets And Pancakes', 'The Interview', 'Going Places'],
    details: {
      'The Last Lesson': 'Alphonse Daudet',
      'Lost Spring': 'Anees Jung',
      'Deep Water': 'William Douglas',
      'The Rattrap': 'Selma Lagerlöf',
      Indigo: 'Louis Fischer',
      'Poets And Pancakes': 'Asokamitran',
      'The Interview': 'Christopher Silvester · Part I and Part II',
      'Going Places': 'A.R. Barton',
    },
  },
  {
    unit: 'Unit 4',
    title: 'Flamingo — Poetry',
    marks: 10,
    note: '3 questions on a given extract (3 × 2), including figures of speech + central idea of a poem (4)',
    chapters: ['My Mother At Sixty-Six', 'Keeping Quiet', 'A Thing Of Beauty', 'A Roadside Stand', "Aunt Jennifer's Tigers"],
    details: {
      'My Mother At Sixty-Six': 'Kamala Das',
      'Keeping Quiet': 'Pablo Neruda',
      'A Thing Of Beauty': 'John Keats',
      'A Roadside Stand': 'Robert Frost',
      "Aunt Jennifer's Tigers": 'Adrienne Rich',
    },
  },
  {
    unit: 'Unit 4',
    title: 'Vistas — Supplementary Reader',
    marks: 15,
    note: '2 short answers (4 + 4) + 1 long answer (7)',
    chapters: ['The Third Level', 'The Tiger King', 'Journey to the End of the Earth', 'The Enemy', 'On the Face of It', 'Memories of Childhood'],
    details: {
      'The Third Level': 'Jack Finney',
      'The Tiger King': 'Kalki',
      'Journey to the End of the Earth': 'Tishani Doshi',
      'The Enemy': 'Pearl S. Buck',
      'On the Face of It': 'Susan Hill',
      'Memories of Childhood': 'Zitkala-Sa & Bama',
    },
  },
];

// UP Board 2026-27 syllabus: General Hindi (102), one paper of 100 marks.
// Grouped by the syllabus units (इकाई); the section shows which half of the paper (खण्ड) it is in.
const KHAND_A = 'खण्ड-क (50 Marks)';
const KHAND_B = 'खण्ड-ख (50 Marks)';

const HIN_PROSE_WRITERS = [
  'वासुदेव शरण अग्रवाल',
  'डॉ० हजारी प्रसाद द्विवेदी',
  'प्रो० जी० सुन्दर रेड्डी',
  'डॉ० ए०पी०जे० अब्दुल कलाम',
  'कन्हैयालाल मिश्र ‘प्रभाकर’',
  'हरिशंकर परसाई',
];

const HIN_POETS = [
  'अयोध्या सिंह उपाध्याय ‘हरिऔध’',
  'मैथिलीशरण गुप्त',
  'जयशंकर प्रसाद',
  'सुमित्रानन्दन पन्त',
  'महादेवी वर्मा',
  'रामधारी सिंह ‘दिनकर’',
  'सच्चिदानन्द हीरानन्द वात्स्यायन ‘अज्ञेय’',
];

export const HIN_DATA: SubjectData[] = [
  {
    sec: KHAND_A,
    unit: 'Unit 1 (i)',
    title: 'हिन्दी गद्य साहित्य का इतिहास',
    marks: 5,
    note: 'प्रश्न 1 · 5 प्रश्न × 1 अंक',
    chapters: ['गद्य का उद्भव एवं विकास', 'शुक्ल युग', 'शुक्लोत्तर युग', 'गद्य की प्रमुख विधाएँ'],
    details: { 'गद्य की प्रमुख विधाएँ': 'निबन्ध, उपन्यास, कहानी, आलोचना आदि' },
  },
  {
    sec: KHAND_A,
    unit: 'Unit 1 (ii)',
    title: 'गद्य खण्ड — पाठ',
    marks: 10,
    note: 'प्रश्न 3 · दिए गए गद्यांश पर 5 प्रश्न × 2 अंक',
    chapters: ['राष्ट्र का स्वरूप', 'अशोक के फूल', 'भाषा और आधुनिकता', 'तेजस्वी मन', 'रॉबर्ट नर्सिंग होम', 'निंदा रस'],
    details: {
      'राष्ट्र का स्वरूप': 'वासुदेव शरण अग्रवाल',
      'अशोक के फूल': 'डॉ० हजारी प्रसाद द्विवेदी',
      'भाषा और आधुनिकता': 'प्रो० जी० सुन्दर रेड्डी',
      'तेजस्वी मन': 'डॉ० ए०पी०जे० अब्दुल कलाम · सम्पादित अंश',
      'रॉबर्ट नर्सिंग होम': 'कन्हैयालाल मिश्र ‘प्रभाकर’',
      'निंदा रस': 'हरिशंकर परसाई',
    },
  },
  {
    sec: KHAND_A,
    unit: 'Unit 1 (ii)',
    title: 'गद्य खण्ड — लेखक परिचय',
    marks: 5,
    note: 'प्रश्न 5 (क) · साहित्यिक परिचय 3 + कृतियाँ 2 अंक (अधिकतम 80 शब्द)',
    chapters: HIN_PROSE_WRITERS,
  },
  {
    sec: KHAND_A,
    unit: 'Unit 1 (iii)',
    title: 'कहानी',
    marks: 5,
    note: 'प्रश्न 6 · कहानी का सारांश या उद्देश्य (अधिकतम 80 शब्द)',
    chapters: ['ध्रुव यात्रा', 'पंचलाइट', 'लाठी', 'बहादुर'],
    details: {
      'ध्रुव यात्रा': 'जैनेन्द्र कुमार',
      'पंचलाइट': 'फणीश्वरनाथ ‘रेणु’',
      'लाठी': 'शिवानी',
      'बहादुर': 'अमरकान्त',
    },
  },
  {
    sec: KHAND_A,
    unit: 'Unit 2 (i)',
    title: 'हिन्दी पद्य साहित्य का इतिहास',
    marks: 5,
    note: 'प्रश्न 2 · आधुनिक काल · 5 प्रश्न × 1 अंक',
    chapters: ['भारतेन्दु युग', 'द्विवेदी युग', 'छायावाद', 'प्रगतिवाद', 'नयी कविता'],
  },
  {
    sec: KHAND_A,
    unit: 'Unit 2 (ii)',
    title: 'पद्य खण्ड — कविताएँ',
    marks: 10,
    note: 'प्रश्न 4 · दिए गए पद्यांश पर 5 प्रश्न × 2 अंक',
    chapters: [
      'पवन दूतिका',
      'कैकेयी का अनुताप',
      'गीत (गुप्त)',
      'श्रद्धा-मनु',
      'गीत (प्रसाद)',
      'नौका विहार',
      'बापू के प्रति',
      'परिवर्तन',
      'गीत (महादेवी)',
      'अभिनव मनुष्य',
      'पुरुरवा',
      'उर्वशी',
      'मैंने आहुति बनकर देखा',
      'हिरोशिमा',
    ],
    details: {
      'पवन दूतिका': 'अयोध्या सिंह उपाध्याय ‘हरिऔध’',
      'कैकेयी का अनुताप': 'मैथिलीशरण गुप्त',
      'गीत (गुप्त)': 'मैथिलीशरण गुप्त',
      'श्रद्धा-मनु': 'जयशंकर प्रसाद',
      'गीत (प्रसाद)': 'जयशंकर प्रसाद',
      'नौका विहार': 'सुमित्रानन्दन पन्त',
      'बापू के प्रति': 'सुमित्रानन्दन पन्त',
      'परिवर्तन': 'सुमित्रानन्दन पन्त',
      'गीत (महादेवी)': 'महादेवी वर्मा',
      'अभिनव मनुष्य': 'रामधारी सिंह ‘दिनकर’',
      'पुरुरवा': 'रामधारी सिंह ‘दिनकर’',
      'उर्वशी': 'रामधारी सिंह ‘दिनकर’',
      'मैंने आहुति बनकर देखा': 'सच्चिदानन्द हीरानन्द वात्स्यायन ‘अज्ञेय’',
      'हिरोशिमा': 'सच्चिदानन्द हीरानन्द वात्स्यायन ‘अज्ञेय’',
    },
  },
  {
    sec: KHAND_A,
    unit: 'Unit 2 (ii)',
    title: 'पद्य खण्ड — कवि परिचय',
    marks: 5,
    note: 'प्रश्न 5 (ख) · साहित्यिक परिचय 3 + कृतियाँ 2 अंक (अधिकतम 80 शब्द)',
    chapters: HIN_POETS,
  },
  {
    sec: KHAND_A,
    unit: 'Unit 2 (iii)',
    title: 'खण्डकाव्य',
    marks: 5,
    pickOne: true,
    note: 'प्रश्न 7 · कथावस्तु या प्रमुख पात्र का चरित्र-चित्रण (अधिकतम 80 शब्द)। केवल अपने ज़िले का एक खण्डकाव्य पढ़ना है, बस उसी पर टिक करें।',
    chapters: ['मुक्ति यज्ञ', 'सत्य की जीत', 'रश्मिरथी', 'आलोक वृत्त', 'त्यागपथी', 'श्रवण कुमार'],
    details: {
      'मुक्ति यज्ञ': 'सुमित्रानन्दन पन्त',
      'सत्य की जीत': 'द्वारिका प्रसाद माहेश्वरी',
      'रश्मिरथी': 'रामधारी सिंह ‘दिनकर’',
      'आलोक वृत्त': 'गुलाब खण्डेलवाल',
      'त्यागपथी': 'रामेश्वर शुक्ल ‘अंचल’',
      'श्रवण कुमार': 'शिव बालक शुक्ल',
    },
  },
  {
    sec: KHAND_B,
    unit: 'Unit 2 (iv)',
    title: 'काव्य सौन्दर्य के तत्व',
    marks: 6,
    note: 'प्रश्न 12 · रस 2 + अलंकार 2 + छन्द 2 अंक (लक्षण एवं उदाहरण)',
    chapters: ['रस', 'शब्दालंकार', 'अर्थालंकार', 'छन्द'],
    details: {
      'रस': 'श्रृंगार, करुण, हास्य, वीर, शान्त',
      'शब्दालंकार': 'अनुप्रास, यमक, श्लेष',
      'अर्थालंकार': 'उपमा, रूपक, उत्प्रेक्षा, भ्रान्तिमान, सन्देह',
      'छन्द': 'मात्रिक: चौपाई, दोहा, सोरठा, कुण्डलियाँ',
    },
  },
  {
    sec: KHAND_B,
    unit: 'Unit 3',
    title: 'संस्कृत खण्ड',
    marks: 14,
    note: 'प्रश्न 8 · गद्यांश का सन्दर्भ सहित हिन्दी अनुवाद (2 + 5) + श्लोक का सन्दर्भ सहित हिन्दी अनुवाद (2 + 5)',
    chapters: ['भोजस्यौदार्यम्', 'आत्मज्ञ एवं सर्वज्ञ', 'संस्कृतभाषाया: महत्त्वम्', 'जातक कथा', 'सुभाषितरत्नानि', 'महामना मालवीय:', 'पञ्चशील-सिद्धान्ता:'],
    details: { 'सुभाषितरत्नानि': 'श्लोक (पद्य)' },
  },
  {
    sec: KHAND_B,
    unit: 'Unit 4 (i)',
    title: 'निबन्ध',
    marks: 9,
    note: 'प्रश्न 14 · दिए गए विषयों में से किसी एक पर निबन्ध (2 + 7 अंक)',
    chapters: ['विज्ञान', 'वाणिज्य', 'शिक्षा', 'कृषि', 'सामाजिक एवं राजनैतिक चेतना', 'यातायात के नियम', 'जनसंख्या', 'स्वास्थ्य शिक्षा', 'पर्यावरण'],
  },
  {
    sec: KHAND_B,
    unit: 'Unit 4 (ii)',
    title: 'पत्र लेखन',
    marks: 6,
    note: 'प्रश्न 13 · किसी एक पर पत्र (2 + 4 अंक)',
    chapters: ['नियुक्ति हेतु आवेदन-पत्र', 'व्यवसाय हेतु बैंक से ऋण का आवेदन-पत्र', 'नगर या गाँव की सफ़ाई हेतु प्रार्थना-पत्र'],
  },
  {
    sec: KHAND_B,
    unit: 'Unit 4 (iii)',
    title: 'व्याकरण',
    marks: 10,
    note: 'प्रश्न 9 और 11 · हर भाग 2 अंक (1 + 1)',
    chapters: ['लोकोक्तियाँ एवं मुहावरे', 'शब्दों में सूक्ष्म अन्तर', 'अनेकार्थी शब्द', 'अनेक शब्दों के लिए एक शब्द', 'वाक्य-शुद्धि'],
    details: {
      'लोकोक्तियाँ एवं मुहावरे': 'अर्थ एवं वाक्य प्रयोग',
      'अनेक शब्दों के लिए एक शब्द': 'वाक्यांश के लिए एक शब्द',
      'वाक्य-शुद्धि': 'लिंग, वचन, कारक, काल एवं वर्तनी की त्रुटियाँ',
    },
  },
  {
    sec: KHAND_B,
    unit: 'Unit 4 (iv)',
    title: 'अपठित गद्यांश एवं पद्यांश',
    marks: 5,
    note: 'प्रश्न 10',
    chapters: ['अपठित गद्यांश एवं पद्यांश'],
  },
];

export interface SubjectConfig {
  id: SubjectCode;
  name: string;
  code: string;
  /** Short name, used where space is tight. */
  label: string;
  paperType: string;
  lightAccent: string;
  darkAccent: string;
  color: string;
  /** Board exam date for the 2026-27 session (YYYY-MM-DD). */
  examDate: string;
  data: SubjectData[];
}

export const SUBJECTS: SubjectConfig[] = [
  {
    id: 'phy',
    name: 'Physics',
    code: 'PHY-101',
    label: 'Physics',
    paperType: '70 Marks Theory + 30 Practical',
    lightAccent: '#2563EB',
    darkAccent: '#60A5FA',
    color: '#2563EB',
    examDate: '2027-02-17',
    data: PHY_DATA,
  },
  {
    id: 'chem',
    name: 'Chemistry',
    code: 'CHE-102',
    label: 'Chemistry',
    paperType: '70 Marks Theory + 30 Practical',
    lightAccent: '#D97706',
    darkAccent: '#FBBF24',
    color: '#D97706',
    examDate: '2027-02-15',
    data: CHEM_DATA,
  },
  {
    id: 'math',
    name: 'Mathematics',
    code: 'MAT-103',
    label: 'Mathematics',
    paperType: '100 Marks Written Paper',
    lightAccent: '#7C3AED',
    darkAccent: '#A78BFA',
    color: '#7C3AED',
    examDate: '2027-02-12',
    data: MATH_DATA,
  },
  {
    id: 'eng',
    name: 'English',
    code: 'ENG-104',
    label: 'English',
    paperType: '100 Marks Written Paper',
    lightAccent: '#0D9488',
    darkAccent: '#2DD4BF',
    color: '#0D9488',
    examDate: '2027-02-08',
    data: ENG_DATA,
  },
  {
    id: 'hin',
    name: 'General Hindi',
    code: 'HIN-105',
    label: 'Hindi',
    paperType: '100 Marks Written Paper',
    lightAccent: '#E11D48',
    darkAccent: '#FB7185',
    color: '#E11D48',
    examDate: '2027-02-05',
    data: HIN_DATA,
  },
];

/** Storage key for a chapter's done/not-done flag. */
export const chapterKey = (subjectId: string, chapter: string) =>
  `${subjectId}__${chapter.trim().replace(/\s+/g, '_')}`;

/**
 * Done and total counts for one unit. A pick-one unit (such as the khandkavya, where only the
 * book set for your district is studied) counts as a single item that is done once any is ticked.
 */
export function unitProgress(
  subjectId: string,
  unit: SubjectData,
  progress: ProgressState
): { done: number; total: number } {
  const done = unit.chapters.filter((ch) => Boolean(progress[chapterKey(subjectId, ch)])).length;
  if (unit.pickOne) {
    return { done: done > 0 ? 1 : 0, total: unit.chapters.length > 0 ? 1 : 0 };
  }
  return { done, total: unit.chapters.length };
}

/** A chapter's stage: 0 not done, 1 done, 2 revised, 3 practised previous-year questions (PYQs). */
export type Stage = 0 | 1 | 2 | 3;

export function stageOf(value: boolean | number | undefined): Stage {
  if (value === true) return 1;
  if (typeof value === 'number' && value >= 1) return Math.min(3, Math.floor(value)) as Stage;
  return 0;
}

/** How a stage is stored in the progress map */
export function stageValue(stage: Stage): boolean | number {
  return stage === 0 ? false : stage === 1 ? true : stage;
}

export interface StageCounts {
  done: number;
  revised: number;
  practised: number;
  total: number;
}

/** Chapters done / revised / practised in a unit ("pick one" units count once, by their best chapter). */
export function unitStages(subjectId: string, unit: SubjectData, progress: ProgressState): StageCounts {
  const stages = unit.chapters.map((ch) => stageOf(progress[chapterKey(subjectId, ch)]));
  if (unit.pickOne) {
    const best = stages.length ? Math.max(...stages) : 0;
    return { done: best >= 1 ? 1 : 0, revised: best >= 2 ? 1 : 0, practised: best >= 3 ? 1 : 0, total: stages.length ? 1 : 0 };
  }
  return {
    done: stages.filter((s) => s >= 1).length,
    revised: stages.filter((s) => s >= 2).length,
    practised: stages.filter((s) => s >= 3).length,
    total: stages.length,
  };
}

export function subjectStages(subject: SubjectConfig, progress: ProgressState): StageCounts {
  return subject.data.reduce<StageCounts>(
    (acc, unit) => {
      const u = unitStages(subject.id, unit, progress);
      return { done: acc.done + u.done, revised: acc.revised + u.revised, practised: acc.practised + u.practised, total: acc.total + u.total };
    },
    { done: 0, revised: 0, practised: 0, total: 0 }
  );
}

/** Readable unit name: the title, else the part of `unit` after the dash, else the first chapter. */
export function unitLabel(unit: SubjectData, index: number): string {
  return (
    unit.title ||
    (unit.unit && unit.unit.includes(' — ')
      ? unit.unit.split(' — ').slice(1).join(' — ')
      : unit.chapters.length === 1
      ? unit.chapters[0]
      : unit.unit || `Unit ${index + 1}`)
  );
}

/** Number of syllabus units, counting parts such as "Unit 1 (i)" and "Unit 1 (ii)" once. */
export function syllabusUnitCount(units: SubjectData[]): number {
  const codes = units.map((u, i) => (u.unit ? u.unit.split(' — ')[0].replace(/\s*\(.*\)$/, '') : `#${i}`));
  return new Set(codes).size;
}

// Chapters that were replaced by more detailed ones: a tick on the old one ticks all of its parts.
const REPLACED_PROGRESS_KEYS: Record<string, string[]> = {
  [chapterKey('hin', 'लेखक (Prose Writers)')]: HIN_PROSE_WRITERS.map((w) => chapterKey('hin', w)),
  [chapterKey('hin', 'कवि (Poets)')]: HIN_POETS.map((p) => chapterKey('hin', p)),
};

/** Moves ticks saved under old chapter names to the current ones. Returns the same object if nothing changed. */
export function migrateProgress(state: ProgressState): ProgressState {
  let next: ProgressState | null = null;
  Object.entries(REPLACED_PROGRESS_KEYS).forEach(([oldKey, newKeys]) => {
    if (!(oldKey in state)) return;
    next = next || { ...state };
    if (state[oldKey]) {
      newKeys.forEach((k) => {
        if (!(k in next!)) next![k] = true;
      });
    }
    delete next[oldKey];
  });
  return next || state;
}

/** Whole days from today (local time) until a YYYY-MM-DD date; negative once it has passed. */
export function daysUntil(date: string, from: Date = new Date()): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const [y, m, d] = date.split('-').map((n) => parseInt(n, 10));
  return Math.round((new Date(y, m - 1, d).getTime() - start.getTime()) / 86400000);
}

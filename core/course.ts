// The language being learned. Everything the app needs that differs between courses lives here,
// so the screens read it instead of assuming Korean. Course data has the same shapes for every
// course (core/types.ts): the `ko` field holds the sentence in the language being learned and
// `rom` holds its romanization (pinyin for Chinese).
import type { Lang } from './lang';

export type CourseId = 'ko' | 'zh';
export const COURSE_IDS: CourseId[] = ['ko', 'zh'];

export interface Course {
  id: CourseId;
  /** English name, for English app text ("Korean"). */
  name: string;
  /** The name in its own language (한국어, 中文). */
  nativeName: string;
  /** BCP-47 tag for speech and the `lang` attribute. */
  speechLang: string;
  /** Voices whose language starts with this are offered. */
  voicePrefix: string;
  /** Where the course's JSON files are served from. */
  dataPath: string;
  /** Home heading. */
  heading: string;
  /** What the `rom` field is called. */
  romName: string;
  /** Sentences carry polite / formal / casual labels. */
  speechLevels: boolean;
  /** Entries can have hanja and a pronunciation spelling. */
  hanja: boolean;
  /** Meaning languages offered for this course. */
  meaningLangs: Lang[];
  /** Sample text for the Reader. */
  sample: string;
  /** Lines for the Settings voice test: greeting, slow request, longer line. */
  voiceTest: [string, string, string];
  /** Placeholder for typed answers. */
  typePlaceholder: string;
  /** IndexedDB key of this course's progress. */
  storeKey: string;
}

export const COURSES: Record<CourseId, Course> = {
  ko: {
    id: 'ko',
    name: 'Korean',
    nativeName: '한국어',
    speechLang: 'ko-KR',
    voicePrefix: 'ko',
    dataPath: './',
    heading: '오늘의 한국어',
    romName: 'romanization',
    speechLevels: true,
    hanja: true,
    meaningLangs: ['en', 'zh'],
    sample:
      '안녕하세요! 저는 요즘 한국어를 공부하고 있어요. 어제는 친구랑 같이 시장에 가서 떡볶이를 먹었어요. 조금 매웠지만 정말 맛있었어요. 주말에는 집에서 영화를 보고 싶어요.',
    voiceTest: ['안녕하세요', '천천히 말해 주세요', '안녕하세요, 만나서 반가워요.'],
    typePlaceholder: '한국어로',
    storeKey: 'progress',
  },
  zh: {
    id: 'zh',
    name: 'Chinese',
    nativeName: '中文',
    speechLang: 'zh-CN',
    voicePrefix: 'zh',
    dataPath: './courses/zh/',
    heading: '今天的中文',
    romName: 'pinyin',
    speechLevels: false,
    hanja: false,
    meaningLangs: ['en'],
    sample: '你好！我叫小王。我很喜欢喝茶。昨天我和朋友去饭店吃饭了。今天天气很好，我想去商店买东西。',
    voiceTest: ['你好', '请慢一点儿说', '你好，认识你很高兴。'],
    typePlaceholder: '汉字或拼音',
    storeKey: 'progress:zh',
  },
};

/** The saved course choice; anything unknown means Korean. */
export function courseFromStorage(raw: string | null): CourseId {
  return COURSE_IDS.includes(raw as CourseId) ? (raw as CourseId) : 'ko';
}

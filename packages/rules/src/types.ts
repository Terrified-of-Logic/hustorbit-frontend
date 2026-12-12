export type CollegeId = string;

export type Grade = '大一' | '大二' | '大三' | '大四';

export type Interest =
  | '算法'
  | 'AI'
  | '数据分析'
  | '数模'
  | '科研'
  | '硬件'
  | '机器人'
  | '嵌入式'
  | '电子'
  | '机械'
  | '写作'
  | '设计'
  | '摄影'
  | '音乐'
  | '运动'
  | '推免'
  | '考研'
  | '出国深造'
  | '就业'
  | '创业';

export type CompetitionLevel = '国际级' | '国家级' | '省级' | '校级';

export type CourseCategory = '必修' | '限选' | '任选' | '实践';

/** 推荐规则使用的画像字段。 */
export interface Profile {
  college: CollegeId;
  grade: Grade;
  interests: string[];
}

export interface Competition {
  recognized?: boolean;
  recognitionReference?: boolean;
  id: string;
  name: string;
  level: CompetitionLevel;
  category: string;
  organizer: string;
  /** YYYY-MM-DD */
  registrationStart: string;
  /** YYYY-MM-DD */
  registrationEnd: string;
  eventStart: string;
  eventEnd: string;
  eligibleGrades: Grade[];
  status?: 'open' | 'upcoming' | 'unannounced' | 'closed';
  entryUrl?: string;
  teamMode?: 'solo' | 'team' | 'both';
  teamModeKnown?: boolean;
  requirements?: string[];
  /** 往届本校最好成绩 */
  pastBest?: { year: number; team: string; award: string; college: string };
  /** 建议备赛周数 */
  prepWeeks: number;
  tags: string[];
  sourceUrl?: string;
  sourceCollege?: string;
  /** 数据截至日期 YYYY-MM-DD */
  crawledAt: string;
}

export interface AdmissionPolicy {
  college: CollegeId;
  collegeName: string;
  year: number;
  sourceUrl: string;
  crawledAt: string;
  weighted: {
    description: string;
    includedCategories: CourseCategory[];
    note: string;
  };
}

export type CourseStatus = 'completed' | 'in_progress';

export type Difficulty = '吃力' | '正常' | '轻松';

export interface CourseRecord {
  id: string;
  code: string;
  name: string;
  credits: number;
  category: CourseCategory;
  /** 建议修读学期 1..8 */
  semester: number;
  status: CourseStatus;
  /** 在修课程为 null */
  score: number | null;
  instructor?: string;
  gradedOn?: string;
  gradeLabel?: string;
  moduleId?: string;
  categorySource?: 'user' | 'curriculum' | 'bingyan';
  term?: string;
  syncedId?: string;
  gradeId?: string;
  retake?: boolean;
  categoryKnown?: boolean;
  extracurricular?: boolean;
  creditCandidate?: number;
  creditStatus?: 'missing' | 'candidate' | 'confirmed';
  creditSource?: string;
  evaluationUrl?: string;
  /** 1037wiki 对应页面，不是搜索页 */
  wikiUrl?: string;
  /** 考试日期（由课表里的 [考试] 条目按学期起始周推算），ISO 日期 */
  examAt?: string;
  /** 本人预估分（在修课程没出成绩时用于复习规划），0..100 */
  expectedScore?: number;
  difficulty?: Difficulty;
  /** 没有课表/成绩时按培养方案学期推断出来的「已修」，只算学分进度，不进加权 */
  assumed?: boolean;
  source: 'bingyan' | 'manual';
}

export interface CurriculumCourse {
  moduleId?: string;
  code: string;
  name: string;
  credits: number;
  category: CourseCategory;
  semester: number;
  semesterEnd?: number;
  semesterList?: number[];
}

export interface Curriculum {
  college: CollegeId;
  collegeName: string;
  major: string;
  version: string;
  sourceUrl: string;
  crawledAt: string;
  categories: { name: CourseCategory; requiredCredits: number }[];
  courses: CurriculumCourse[];
  extracurricularCourses?: { name: string; credits: number }[];
}

import type { Area } from '../types';
import essentials from '../data/essentialGuides.json';

export interface ExerciseGuide {
  id: string;
  /** 中文动作名 */
  name: string;
  englishName: string;
  keywords?: string;
  area: Area;
  equipment: string;
  target: string;
  secondary: string[];
  steps: string[];
}

interface CatalogEntry {
  name: string;
  english: string;
  area: Area;
  equipment: string;
  target: string;
  secondary: string[];
  steps: string[];
}

export const EXERCISE_GUIDE_COUNT = 1324 + 1157 - 416;

/**
 * 自带常用动作的口语化中文名 → 标准动作目录编号，用作中文名称索引。
 * 标准目录的完整数据在 src/data/exerciseCatalog.json，只在第一次打开动作说明或搜索时加载。
 */
export const EXERCISE_GUIDE_ALIASES: Record<string, string> = {
  杠铃卧推: '0025',
  平板卧推: '0025',
  杠铃上斜推胸: '0047',
  器械坐姿推胸: '0577',
  坐姿器械推胸: '0577',
  坐姿平推: '0577',
  坐姿胸推: '0577',
  器械推胸: '0577',
  推胸机: '0577',
  器械侧平举: '0584',
  龙门架绳索三头: '0200',
  绳索三头下压: '0200',
  杠铃站姿实力推: '1457',
  坐姿反向飞鸟: '0602',
  器械俯卧腿弯举: '0586',
  坐姿内收: '0598',
  坐姿外展: '0597',
  跑步机爬坡: '3666',
  上斜杠铃卧推: '0047',
  哑铃卧推: '0289',
  上斜哑铃卧推: '0314',
  哑铃飞鸟: '0308',
  绳索夹胸: '0155',
  双杠臂屈伸: '0251',
  俯卧撑: '0662',
  蝴蝶机夹胸: '0596',
  引体向上: '0652',
  高位下拉: '0150',
  杠铃划船: '0027',
  坐姿划船: '0861',
  哑铃单臂划船: '0292',
  直臂下压: '0238',
  反向划船: '0499',
  坐姿哑铃肩推: '0405',
  杠铃推举: '0091',
  哑铃侧平举: '0334',
  俯身反向飞鸟: '0383',
  绳索面拉: '0233',
  阿诺德推举: '2137',
  器械肩推: '0603',
  杠铃深蹲: '0043',
  前蹲: '0042',
  罗马尼亚硬拉: '0085',
  腿举: '0739',
  保加利亚分腿蹲: '0410',
  坐姿腿屈伸: '0585',
  坐姿腿弯举: '0599',
  站姿提踵: '1372',
  杠铃臀推: 'oe-barbell-hip-thrust',
  相扑硬拉: '0117',
  坐姿髋外展: '0597',
  杠铃弯举: '0031',
  哑铃交替弯举: '0285',
  锤式弯举: '0313',
  绳索下压: '0200',
  仰卧臂屈伸: '0061',
  过头绳索臂屈伸: '0194',
  卷腹: '0274',
  悬垂举腿: '0472',
  俄罗斯转体: '0687',
  死虫式: '0276',
  健腹轮: '0857',
};

const aliasesById = new Map<string, string[]>();
for (const [name, id] of Object.entries(EXERCISE_GUIDE_ALIASES)) {
  aliasesById.set(id, [...(aliasesById.get(id) ?? []), name]);
}

const EQUIPMENT_LABELS: Record<string, string> = {
  assisted: '辅助器械',
  band: '弹力带',
  barbell: '杠铃',
  'body weight': '自重',
  'bosu ball': '波速球',
  cable: '绳索',
  dumbbell: '哑铃',
  'elliptical machine': '椭圆机',
  'ez barbell': 'EZ 曲杆',
  hammer: '锤式器械',
  kettlebell: '壶铃',
  'leverage machine': '固定器械',
  'medicine ball': '药球',
  'olympic barbell': '奥林匹克杠铃',
  'resistance band': '阻力带',
  roller: '泡沫轴',
  rope: '战绳',
  'skierg machine': '滑雪机',
  'sled machine': '雪橇器械',
  'smith machine': '史密斯机',
  'stability ball': '瑞士球',
  'stationary bike': '健身车',
  'stepmill machine': '爬楼机',
  tire: '轮胎',
  'trap bar': '六角杠铃',
  'upper body ergometer': '上肢功率车',
  weighted: '负重',
  'wheel roller': '健腹轮',
};

const MUSCLE_LABELS: Record<string, string> = {
  abdominals: '腹部',
  abductors: '髋外展肌',
  abs: '腹肌',
  adductors: '髋内收肌',
  'ankle stabilizers': '踝稳定肌',
  ankles: '踝部',
  back: '背部',
  biceps: '肱二头肌',
  brachialis: '肱肌',
  calves: '小腿',
  'cardiovascular system': '心肺',
  chest: '胸部',
  core: '核心',
  deltoids: '三角肌',
  delts: '三角肌',
  feet: '足部',
  forearms: '前臂',
  glutes: '臀肌',
  'grip muscles': '握力肌',
  groin: '腹股沟',
  hamstrings: '腘绳肌',
  hands: '手部',
  'hip flexors': '髋屈肌',
  'inner thighs': '大腿内侧',
  'latissimus dorsi': '背阔肌',
  lats: '背阔肌',
  'levator scapulae': '肩胛提肌',
  'lower abs': '下腹',
  'lower back': '下背',
  obliques: '腹斜肌',
  pectorals: '胸大肌',
  quads: '股四头肌',
  quadriceps: '股四头肌',
  'rear deltoids': '三角肌后束',
  rhomboids: '菱形肌',
  'rotator cuff': '肩袖',
  'serratus anterior': '前锯肌',
  shins: '小腿前侧',
  shoulders: '肩部',
  soleus: '比目鱼肌',
  spine: '脊柱',
  sternocleidomastoid: '胸锁乳突肌',
  trapezius: '斜方肌',
  traps: '斜方肌',
  triceps: '肱三头肌',
  'upper back': '上背',
  'upper chest': '上胸',
  'wrist extensors': '腕伸肌',
  'wrist flexors': '腕屈肌',
  wrists: '腕部',
};

const AREA_LABELS: Record<Area, string> = {
  chest: '胸部',
  back: '背部',
  shoulders: '肩部',
  legs: '腿部',
  arms: '手臂',
  core: '核心',
  glutes: '臀部',
  cardio: '有氧',
  other: '其他',
};

function muscleLabel(raw: string): string {
  return MUSCLE_LABELS[raw.toLowerCase()] ?? raw;
}

function equipmentLabel(raw: string): string {
  if (!raw) return '未注明器械';
  return EQUIPMENT_LABELS[raw.toLowerCase()] ?? raw;
}

function buildGuide(id: string, entry: CatalogEntry): ExerciseGuide {
  return {
    id,
    name: entry.name,
    englishName: entry.english,
    area: entry.area,
    equipment: equipmentLabel(entry.equipment),
    target: muscleLabel(entry.target),
    secondary: entry.secondary.map(muscleLabel),
    steps: entry.steps,
  };
}

export const essentialGuides = Object.entries(essentials).map(([id, row]) => buildGuide(id, row as CatalogEntry));

let catalogPromise: Promise<ExerciseGuide[]> | null = null;
let catalogById: Map<string, ExerciseGuide> | null = null;
let catalogByName: Map<string, string> | null = null;
let catalogByEnglish: Map<string, string> | null = null;

/** 首次打开动作库或「怎么练」时懒加载完整目录。 */
export function loadExerciseCatalog(): Promise<ExerciseGuide[]> {
  if (!catalogPromise) {
    catalogPromise = Promise.all([import('../data/exerciseCatalog.json'), import('../data/openExercises.json')]).then(([module, open]) => {
      const raw = module.default as unknown as Record<string, CatalogEntry>;
      const extra = open.default as unknown as Record<string, CatalogEntry & { keywords: string }>;
      const list = [...new Set([...Object.keys(raw), ...Object.keys(extra)])].map(id => ({
        ...buildGuide(id, raw[id] ?? extra[id]), keywords: extra[id]?.keywords,
      }));
      catalogById = new Map(list.map((guide) => [guide.id, guide]));
      catalogByName = new Map();
      catalogByEnglish = new Map();
      for (const guide of list) {
        if (!catalogByName.has(guide.name)) catalogByName.set(guide.name, guide.id);
        const english = guide.englishName.trim().toLowerCase();
        if (!catalogByEnglish.has(english)) catalogByEnglish.set(english, guide.id);
      }
      for (const [name, id] of Object.entries(EXERCISE_GUIDE_ALIASES)) {
        if (catalogById?.has(id)) catalogByName.set(name, id);
      }
      return list.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'));
    }).catch(error => {
      catalogPromise = null;
      throw error;
    });
  }
  return catalogPromise;
}

/** 按中文名、英文名或动作 ID 取动作说明；自己起的自定义名字通常返回 null。 */
export async function getExerciseGuide(
  nameOrId: string | null | undefined,
): Promise<ExerciseGuide | null> {
  if (!nameOrId) return null;
  const value = nameOrId.trim();
  if (!value) return null;
  try {
    await loadExerciseCatalog();
  } catch {
    return essentialGuides.find(item => item.id === value || item.id === EXERCISE_GUIDE_ALIASES[value]
      || item.name === value || item.englishName.toLowerCase() === value.toLowerCase()) ?? null;
  }
  const id =
    (catalogById?.has(value) ? value : null) ??
    catalogByName?.get(value) ??
    catalogByEnglish?.get(value.toLowerCase()) ??
    null;
  return id ? catalogById?.get(id) ?? null : null;
}

export interface CatalogSearchResult {
  items: ExerciseGuide[];
  total: number;
}

export function matchesGuide(guide: ExerciseGuide, query: string): boolean {
  return !query || guide.id === query || !!aliasesById.get(guide.id)?.some(name => name.includes(query)) || [
    guide.name, guide.englishName, guide.keywords, guide.equipment,
    AREA_LABELS[guide.area], guide.target, ...guide.secondary,
  ].join(' ').toLowerCase().includes(query.toLowerCase());
}

/**
 * 在完整动作目录里搜索（中文名 / 英文名 / 器械 / 部位 / 肌肉）。
 * 搜索框为空时不返回整张表；调用方先展示精选的常用动作。
 */
export async function searchExerciseCatalog(
  query: string,
  excludeGuideIds: Set<string> = new Set(),
  limit = 60,
): Promise<CatalogSearchResult> {
  const q = query.trim().toLowerCase();
  if (!q) return { items: [], total: 0 };
  const catalog = await loadExerciseCatalog();
  const hits = catalog.filter(guide => !excludeGuideIds.has(guide.id) && matchesGuide(guide, q));
  return { items: hits.slice(0, Math.max(1, limit)), total: hits.length };
}

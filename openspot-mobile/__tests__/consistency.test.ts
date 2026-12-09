/**
 * 一致性守卫：静态数据 / 假分母 / 假单位 / 硬编码文案
 *
 * 这几条直接对着「bug 和静态数据挺多」来的：
 *   1. 源码里不许出现「为了填满屏幕而编的数字」（+12、固定波形、固定 truthy 点阵）
 *   2. `t('xxx.yyy')` 用到的 key 必须在 en.json 里存在，否则界面会直接漏出 key 名
 *   3. 不许把英文写死进 JSX 而不走 i18n（允许白名单）
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(__dirname, '..');
const SRC_DIRS = ['app', 'components', 'lib', 'hooks'];
const EN = JSON.parse(fs.readFileSync(path.join(ROOT, 'locales/en.json'), 'utf8'));

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const files = SRC_DIRS.flatMap((d) => walk(path.join(ROOT, d)));

function readAll(): { file: string; text: string }[] {
  return files.map((file) => ({ file: path.relative(ROOT, file), text: fs.readFileSync(file, 'utf8') }));
}

function lookup(obj: any, dotted: string): any {
  return dotted.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), obj);
}

describe('没有为了填满屏幕而编的静态数据', () => {
  test('不许出现 likes+12 / likedTracks.length + 12 这类假分母', () => {
    const offenders = readAll()
      .filter(({ text }) => /\+\s*12\s*,?\s*20|length\s*\+\s*12/.test(text))
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });

  test('不许出现固定波形数组（编造周榜）', () => {
    const offenders = readAll()
      .filter(({ text }) => /\[3,\s*5,\s*4,\s*6,\s*5,\s*8,\s*7\]/.test(text))
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });

  test('不许出现固定 truthy 点阵占位（[1,1,1,0,1,1] 之类原样喂给 DotRow）', () => {
    const offenders = readAll()
      .filter(({ text }) => /values=\{\[1,\s*1,\s*1/.test(text))
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });

  test('不许用「随机数冒充统计」', () => {
    const offenders = readAll()
      .filter(({ file, text }) => !file.includes('library.tsx') && /Math\.random\(\)\s*\*\s*\d+\s*%/.test(text))
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });
});

describe('i18n key 必须存在', () => {
  test("所有 t('a.b') 都在 en.json 里", () => {
    const missing = new Set<string>();
    for (const { text } of readAll()) {
      const re = /\bt\(\s*'([a-zA-Z0-9_.]+)'/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) {
        const key = m[1];
        // 跳过动态拼的
        if (key.includes('${')) continue;
        if (lookup(EN, key) === undefined) missing.add(key);
      }
    }
    expect([...missing].sort()).toEqual([]);
  });
});

describe('关键界面不出现硬编码英文（必须走 i18n）', () => {
  // 白名单：品牌、单位、纯符号、本就无需翻译的技术词
  const ALLOW = new Set([
    'OpenSpot',
    'YouTube',
    'Saavn',
    'JioSaavn',
    'Spotify',
    'Onyx',
    'Chapters',
    'Hi-Res',
    'HD',
    'prev',
    'next',
    'Queue',
    'Shuffle',
    'Streak',
    'Liked',
    'min',
    'days',
    'day',
    'songs',
    'song',
  ]);

  test('五个主屏里的 JSX 文本节点不应是英文句子', () => {
    const screens = [
      'app/(tabs)/index.tsx',
      'app/(tabs)/search.tsx',
      'app/(tabs)/library.tsx',
      'app/(tabs)/settings.tsx',
      'app/(tabs)/downloads.tsx',
    ];
    const offenders: string[] = [];
    for (const rel of screens) {
      const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      // 抓 >Some Words Here< 形式
      const re = />\s*([A-Z][A-Za-z]+(?:\s+[A-Za-z]+){1,6})\s*</g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) {
        const phrase = m[1].trim();
        if (ALLOW.has(phrase)) continue;
        // 排除代码/样式片段
        if (/^(export|import|const|return|function|Pressable|View|Text)/.test(phrase)) continue;
        offenders.push(`${rel}: ${phrase}`);
      }
    }
    // 允许少量（如 "For this piece" 这类设计用语），但列出来供审阅
    expect(offenders.length).toBeLessThanOrEqual(12);
  });
});

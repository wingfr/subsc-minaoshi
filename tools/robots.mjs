// robots.txt を読んで、そのページを自動で取りにいってよいかを決める（料金チェックが使う）。
// User-agent: * の決まりを見る（料金チェックは自分の名前で特別に許されていないので）。
// Allow / Disallow は、いちばん長く一致したものを使う（同じ長さなら Allow）。* と $ に対応。

function toRegex(rule) {
  const esc = rule.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp('^' + (esc.endsWith('\\$') ? esc.slice(0, -2) + '$' : esc));
}

/** robots.txt の文から、User-agent: * の決まりを取り出す */
export function parseRobots(text) {
  const groups = [];
  let cur = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) continue;
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === 'user-agent') {
      if (!lastWasAgent || !cur) {
        cur = { agents: [], rules: [] };
        groups.push(cur);
      }
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!cur) continue;
    if (key === 'allow' || key === 'disallow') cur.rules.push({ allow: key === 'allow', path: val });
  }
  return groups.filter((g) => g.agents.includes('*')).flatMap((g) => g.rules);
}

/** そのパス（クエリを含む）を取りにいってよいか */
export function allowed(rules, pathWithQuery) {
  let best = null;
  for (const r of rules) {
    if (r.path === '') continue; // 「Disallow:」だけは「全部よい」
    if (!toRegex(r.path).test(pathWithQuery)) continue;
    const len = r.path.length;
    if (!best || len > best.len || (len === best.len && r.allow)) best = { len, allow: r.allow };
  }
  return best ? best.allow : true;
}

const cache = new Map();

/** URL を取りにいってよいか。robots.txt が読めないとき（404 など）は「よい」とする */
export async function robotsAllows(url, headers) {
  const u = new URL(url);
  if (!cache.has(u.origin)) {
    let rules = [];
    try {
      const res = await fetch(`${u.origin}/robots.txt`, { headers, redirect: 'follow' });
      if (res.ok) rules = parseRobots(await res.text());
    } catch {
      // 読めなければ決まりなし
    }
    cache.set(u.origin, rules);
  }
  return allowed(cache.get(u.origin), u.pathname + u.search);
}

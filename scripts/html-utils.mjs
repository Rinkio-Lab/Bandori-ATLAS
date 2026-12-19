/**
 * html-utils.mjs — 抓取脚本共用的极简 HTML 解析助手（零依赖）
 * 只处理 Our Notes Wiki / OtoNote 这类静态生成的规整 HTML，不用完整 DOM 解析器。
 * 被 scrape-ournotes.mjs 引用；单独运行无效果。
 */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#x27': "'", hellip: '…', middot: '·', copy: '©' };

export function decode(s) {
  return String(s ?? '').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, k) => {
    if (ENT[k]) return ENT[k];
    if (ENT[k.toLowerCase()]) return ENT[k.toLowerCase()];
    if (k[0] === '#') {
      const n = k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return m;
  });
}
export const strip = s => decode(String(s ?? '').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
export const main = html => {
  const a = html.indexOf('<main');
  const b = html.indexOf('</main>', a);
  return a < 0 ? '' : html.slice(a, b < 0 ? undefined : b);
};
/** 提取所有 <a class="card ..." href="/kind/id" ...>...</a> */
export function cards(html) {
  const out = [];
  const re = /<a\s+class="card([^"]*)"\s+href="\/([a-z-]+)\/(\d+)"([^>]*)>([\s\S]*?)<\/a>/g;
  let m;
  while ((m = re.exec(html))) {
    const body = m[5];
    const g = re2 => { const x = re2.exec(body); return x ? strip(x[1]) : ''; };
    out.push({
      kind: m[2], id: Number(m[3]), cls: m[1].trim(), style: (m[4].match(/style="([^"]*)"/) || [])[1] || '',
      img: (body.match(/<img[^>]*src="([^"]*)"/) || [])[1] || '',
      title: g(/<span class="card-t">([\s\S]*?)<\/span>/),
      sub: g(/<span class="card-s">([\s\S]*?)<\/span>/),
      num: g(/<span class="card-n">([\s\S]*?)<\/span>/),
      rar: g(/<span class="rar">([\s\S]*?)<\/span>/),
      attr: g(/<span class="attr">([\s\S]*?)<\/span>/),
    });
  }
  return out;
}
/** <dl class="kv"> 的 dt/dd 对 */
export function kv(html) {
  const out = {};
  const area = (html.match(/<dl class="kv"[^>]*>([\s\S]*?)<\/dl>/) || [])[1] || '';
  const re = /<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g;
  let m;
  while ((m = re.exec(area))) out[strip(m[1])] = strip(m[2]);
  return out;
}
/** 取 <div class="ph"><h1>…</h1><span class="jp|note">…</span></div> */
export function pageHead(html) {
  const m = html.match(/<div class="ph"[^>]*>\s*<h1[^>]*>([\s\S]*?)<\/h1>(?:\s*<span class="[^"]*"[^>]*>([\s\S]*?)<\/span>)?/);
  return { title: m ? strip(m[1]) : '', sub: m ? strip(m[2] || '') : '' };
}
/** 文本表格（<table class="atx...">），返回二维数组 */
export function table(html) {
  const area = (html.match(/<table[^>]*>([\s\S]*?)<\/table>/) || [])[1] || '';
  const rows = [];
  const re = /<tr[^>]*>([\s\S]*?)<\/tr>/g;
  let m;
  while ((m = re.exec(area))) {
    const cells = [];
    const cr = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g;
    let c;
    while ((c = cr.exec(m[1]))) cells.push(strip(c[1]));
    rows.push(cells);
  }
  return rows;
}
/** 拿到所有同类型详情页 id，如 /characters/7 */
export function ids(html, kind) {
  const out = new Set();
  const re = new RegExp(`href="/${kind}/(\\d+)"`, 'g');
  let m;
  while ((m = re.exec(html))) out.add(Number(m[1]));
  return [...out].sort((a, b) => a - b);
}
export const uniq = a => [...new Set(a)];

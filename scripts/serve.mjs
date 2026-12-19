/**
 * 零依赖静态服务（本机 + 局域网）
 *   node scripts/serve.mjs [port] [--local] [--host <addr>] [--no-open]
 *   npm run serve
 *
 * 默认监听 0.0.0.0，启动时打印本机与所有局域网 IPv4 地址，
 * 手机 / 平板等同一局域网设备可直接打开；用 --local 回到只监听 127.0.0.1。
 * 含正确 MIME、目录穿越防护、隐藏目录与 node_modules 拦截、缓存头。
 * 注意：暴露到局域网时 Windows 防火墙可能要求放行 Node.js（专用网络）。
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, log } from './common.mjs';

const arg = process.argv.slice(2);
const port = Number(arg.find(a => /^\d+$/.test(a)) || process.env.PORT || 8931);
const hostArgIdx = arg.indexOf('--host');
const HOST = (hostArgIdx >= 0 && arg[hostArgIdx + 1]) || (arg.includes('--local') ? '127.0.0.1' : '0.0.0.0');
const LAN = HOST !== '127.0.0.1' && HOST !== 'localhost' && HOST !== '::1';
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.md': 'text/markdown; charset=utf-8',
  '.py': 'text/x-python; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2',
};
/** 列出本机非回环 IPv4 及其网卡名（含虚拟网卡），供局域网设备访问 */
function lanAddresses() {
  const out = new Map();
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) out.set(i.address, name);
  }
  return [...out].map(([ip, name]) => ({ ip, name }));
}
const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]); }
  catch (e) { res.writeHead(400).end('Bad Request'); return; }
  if (p === '/' || p === '') p = '/index.html';
  // 暴露到局域网时不外泄 .git / 其他隐藏目录与依赖目录
  if (p.split('/').some(seg => (seg.startsWith('.') && seg !== '.' && seg !== '..') || seg === 'node_modules')) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' }).end('403 Forbidden');
    return;
  }
  const file = path.resolve(ROOT, '.' + p);
  if (!file.startsWith(ROOT)) { res.writeHead(403).end('Forbidden'); return; }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404 ' + p); return; }
    // 始终校验新鲜度（no-cache）但不重复传文件体：ETag / Last-Modified 命中即 304，
    // 让「原立绘 ↔ 11周年」反复切换、以及页面内预热下一套时直接用缓存。
    const etag = 'W/"' + st.size.toString(36) + '-' + Math.floor(st.mtimeMs).toString(36) + '"';
    const lastMod = st.mtime.toUTCString();
    const inm = req.headers['if-none-match'];
    if (inm && inm.split(',').some(t => t.trim() === etag)) {
      res.writeHead(304, { ETag: etag, 'Last-Modified': lastMod, 'Cache-Control': 'no-cache' }).end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': 'no-cache',
      ETag: etag,
      'Last-Modified': lastMod,
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).pipe(res);
  });
});
server.on('error', e => {
  if (e.code === 'EADDRINUSE') log(`端口 ${port} 已被占用：换一个端口（node scripts/serve.mjs 8933）或停掉旧服务`);
  else if (e.code === 'EACCES') log(`无法绑定 ${HOST}:${port}（权限不足或地址不可用）`);
  else log(`服务启动失败：${e.message}`);
  process.exitCode = 1;
});
server.listen(port, HOST, () => {
  log(`BanG Dream! ATLAS → http://127.0.0.1:${port}/`);
  if (LAN) {
    const ips = lanAddresses();
    if (ips.length) ips.forEach(({ ip, name }) => log(`局域网访问 [${name}]：http://${ip}:${port}/`));
    else log('未检测到局域网 IPv4 地址（可能未联网），仍监听 ' + HOST);
  }
  log(`监听地址：${HOST}:${port}（${LAN ? '局域网可访问' : '仅本机'}）`);
  log(`静态根目录：${ROOT}`);
  if (LAN) log('若其他设备打不开，请在 Windows 防火墙中允许 Node.js 的「专用网络」入站连接');
  log('Ctrl+C 停止');
});

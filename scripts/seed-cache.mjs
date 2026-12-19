/**
 * 一次性迁移：把 legacy/BestDORI 里 2026-08-12 的快照转成当前的 raw 缓存 + manifest。
 * 原项目文件完全不改动。迁移后 check / update 就能做增量对比。
 * 只在本仓库第一次构建时运行；日常更新不需要它。
 */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {
  LEGACY, ENDPOINTS_DIR, CHARS_DIR, endpointFile, charFile,
  ensure, readJSON, writeJSON, short, stripLocal, manifest, saveManifest, log,
} from './common.mjs';

ensure(ENDPOINTS_DIR); ensure(CHARS_DIR);
const legacyData = path.join(LEGACY, 'bestdori_data.json');
const legacyJS = path.join(LEGACY, 'bestdori-character-browser', 'data.js');
const old = readJSON(legacyData);
if (!old) throw new Error('找不到 legacy/BestDORI/bestdori_data.json');

// 乐队数据：用旧快照作为基线，让 check-update 能报出上游的新增/改名
writeJSON(endpointFile('bands/main.1.json'), old.bands);
writeJSON(endpointFile('bands/all.1.json'), old.bands_all);
log('seed bands/main', Object.keys(old.bands).length, 'bands/all', Object.keys(old.bands_all).length);

// 角色详情：优先用 data.js（含 profile），去掉本地 _ 字段
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(legacyJS, 'utf8') + ';globalThis.__D=BESTDORI_DATA;', ctx);
const chars = ctx.__D.characters;
const m = manifest();
for (const [id, c] of Object.entries(chars)) {
  const pure = stripLocal(c);
  writeJSON(charFile(id), pure);
  m.characters[id] = { sha: short(pure), from: 'legacy snapshot 2026-08-12' };
}
log('seed character details', Object.keys(chars).length);

m.endpoints.bandsMain = { hash: short(old.bands), from: 'legacy' };
m.endpoints.bandsAll = { hash: short(old.bands_all), from: 'legacy' };
m.generated = new Date().toISOString();
m.note = '由 seed-cache.mjs 从 legacy/BestDORI 迁移；之后的变更由 update.mjs 增量写入';
saveManifest(m);
log('manifest written');

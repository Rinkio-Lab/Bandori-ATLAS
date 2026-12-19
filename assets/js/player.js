/**
 * player.js — 站内播放器（参照 LyricEx 的底部播放条 / 扩展控制 / 队列 / 迷你模式）
 * 不下载音频：Bestdori 与 OtoNote 的直链按需加载，版权归原权利人所有。
 * 由 main.js 通过 AtlasPlayer.* 调度；设置由 configure() 注入。
 */
(() => {
  const $ = s => document.querySelector(s);
  const fmt = s => { if (!Number.isFinite(s)) return '0:00'; const m = Math.floor(s / 60), x = Math.floor(s % 60); return m + ':' + String(x).padStart(2, '0'); };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = m => { try { window.toast(m); } catch (e) { /* main.js 尚未加载 */ } };
  // main.js 顶层 const 不挂 window，通过 globalThis.ATLAS.u 显式桥接五语字典
  const U = k => (globalThis.ATLAS && typeof globalThis.ATLAS.u === 'function') ? globalThis.ATLAS.u(k) : k;

  const P = {
    queue: [], map: new Map(), index: -1, audio: null,
    mode: 'off', shuffle: false, volume: 0.8, speed: 1, muted: false,
    expanded: false, mini: false, queueOpen: false, hydrated: false,
    cfg: { autoNext: true, visualBars: true, defaultVolume: 80, loop: 'off', restoreQueue: true },
  };
  const KEY = 'atlas-player-queue';
  const BLANK = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect width="64" height="64" fill="%231c1c1f"/%3E%3Ctext x="32" y="42" text-anchor="middle" font-size="28" fill="%235a5a64"%3E%E2%99%AB%3C/text%3E%3C/svg%3E';

  function register(key, track) {
    if (!key) return null;
    if (!P.map.has(key)) {
      if (!track || !track.url) return null;
      const t = { key, url: track.url, title: track.title || key, sub: track.sub || '', cover: track.cover || '', src: track.src || '', group: track.group || '' };
      P.map.set(key, t); P.queue.push(t); scheduleSave(); return t;
    }
    const t = P.map.get(key);
    if (track) Object.assign(t, track, { key, url: track.url || t.url });
    return t;
  }
  function current() { return P.queue[P.index] || null; }
  function audio() {
    if (P.audio) return P.audio;
    const a = new Audio(); a.preload = 'none'; a.volume = P.volume; a.playbackRate = P.speed;
    a.addEventListener('timeupdate', renderTime);
    a.addEventListener('loadedmetadata', renderTime);
    a.addEventListener('play', () => { $('#player').dataset.state = 'playing'; renderTime(); });
    a.addEventListener('pause', () => { $('#player').dataset.state = 'paused'; renderTime(); });
    a.addEventListener('ended', () => {
      if (P.mode === 'one') { a.currentTime = 0; a.play().catch(() => {}); return; }
      next(true);
    });
    a.addEventListener('error', () => { if (a.src) toast(U('pl.loadFail') + String(a.src).split('/').pop()); $('#player').dataset.state = 'error'; });
    P.audio = a; return a;
  }
  function renderTime() {
    const a = P.audio, t = current();
    const dur = a && Number.isFinite(a.duration) ? a.duration : 0, cur = a ? a.currentTime : 0;
    const pct = dur ? Math.min(100, cur / dur * 100) : 0;
    for (const id of ['#plFill', '#ppFill']) { const el = $(id); if (el) el.style.width = pct + '%'; }
    for (const id of ['#plThumb', '#ppThumb']) { const el = $(id); if (el) el.style.left = pct + '%'; }
    for (const id of ['#plTime', '#ppTime']) { const el = $(id); if (el) el.textContent = fmt(cur) + ' / ' + fmt(dur); }
    if (t && a && !a.paused) document.title = '▶ ' + t.title + ' · BanG Dream! ATLAS';
    else document.title = U('x.docTitle');
  }
  function render() {
    const t = current(), a = P.audio;
    $('#player').dataset.state = a && !a.paused ? 'playing' : (t ? 'paused' : 'idle');
    const cover = t?.cover || BLANK;
    $('#plCover').src = cover; $('#ppCover').src = cover; $('#miniCover').src = cover;
    $('#plTitle').textContent = t?.title || U('pl.idle');
    $('#plSub').textContent = t ? (t.sub || t.group || U('pl.audioLazy')) : U('pl.idleHint');
    $('#ppTitle').textContent = t?.title || U('pl.idle');
    $('#ppSub').textContent = t?.sub || '';
    $('#miniTitle').textContent = t?.title || U('pl.idle');
    $('#ppFields').innerHTML = t ? [t.group, t.src, P.speed + 'x', 'VOL ' + Math.round(P.volume * 100)].filter(Boolean).map(x => '<span>' + esc(x) + '</span>').join('') : '';
    $('#plQueueN').textContent = P.queue.length;
    $('#plMode').textContent = P.mode === 'one' ? '↻1' : P.mode === 'all' ? '↻' : '→';
    $('#plMode').classList.toggle('on', P.mode !== 'off');
    $('#plShuffle').classList.toggle('on', P.shuffle);
    $('#plMute').classList.toggle('on', P.muted);
    $('#plPlay').innerHTML = a && !a.paused
      ? '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zm6 0h4v14h-4z"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5l11 7-11 7z"/></svg>';
    $('[data-act="player-mini-play"]').textContent = a && !a.paused ? '❚❚' : '▶';
    $('#player').dataset.mini = String(P.mini);
    $('#miniPlayer').hidden = !P.mini;
    $('#playerPanel').hidden = !P.expanded;
    $('#queueDrawer').hidden = !P.queueOpen;
    $('#qdTitle').textContent = U('tip.queueTitle') + ' · ' + P.queue.length;
    $('#queueList').innerHTML = P.queue.length ? P.queue.map((x, i) =>
      '<div class="qd-item' + (i === P.index ? ' on' : '') + '" data-act="player-pick" data-i="' + i + '">'
      + (x.cover ? '<img src="' + esc(x.cover) + '" alt="" loading="lazy">' : '<span style="width:30px">♪</span>')
      + '<span class="qt">' + esc(x.title) + '</span><span class="qx" data-act="player-remove" data-i="' + i + '">×</span></div>').join('')
      : '<div class="qd-empty">' + esc(U('pl.queueEmpty')) + '</div>';
    const playTxt = U('x.play'), pauseTxt = U('x.pause');
    document.querySelectorAll('.play-btn[data-key]').forEach(b => {
      const on = !!(t && b.dataset.key === t.key && a && !a.paused);
      b.classList.toggle('playing', on); b.textContent = (on ? '❚❚ ' : '▶ ') + (on ? pauseTxt : playTxt);
    });
    $('#plVol').value = Math.round(P.volume * 100); $('#plSpeed').value = String(P.speed);
    $('#ppCtrl').innerHTML = '<button class="pl-btn" data-act="player-prev">⏮</button>'
      + '<button class="pl-btn pl-play" data-act="player-toggle">' + (a && !a.paused ? '❚❚' : '▶') + '</button>'
      + '<button class="pl-btn" data-act="player-next">⏭</button>'
      + '<button class="pl-btn' + (P.mode !== 'off' ? ' on' : '') + '" data-act="player-mode">↻</button>'
      + '<button class="pl-btn' + (P.shuffle ? ' on' : '') + '" data-act="player-shuffle">⤨</button>';
    renderTime();
  }
  function playIndex(i) {
    if (i < 0 || i >= P.queue.length) return;
    P.index = i; const t = P.queue[i], a = audio();
    if (a.src !== t.url) a.src = t.url;
    a.playbackRate = P.speed; a.volume = P.muted ? 0 : P.volume;
    a.play().catch(() => toast(U('pl.noNetwork')));
    scheduleSave(); render();
  }
  function toggle(key, track) {
    const t = register(key, track);
    if (!t) return;
    const i = P.queue.indexOf(t);
    if (i === P.index && P.audio && !P.audio.paused) { P.audio.pause(); render(); return; }
    playIndex(i);
  }
  function next(auto) {
    if (!P.queue.length) return;
    if (auto && !P.cfg.autoNext && P.mode !== 'one') { stop(); return; }
    let i = P.index;
    if (P.shuffle && P.queue.length > 1) { do { i = Math.floor(Math.random() * P.queue.length); } while (i === P.index); }
    else i = P.index + 1;
    if (i >= P.queue.length) { if (P.mode === 'all' || !auto) i = 0; else { stop(); return; } }
    playIndex(i);
  }
  function prev() { if (!P.queue.length) return; playIndex((P.index - 1 + P.queue.length) % P.queue.length); }
  function stop() { if (P.audio) { P.audio.pause(); P.audio.currentTime = 0; } $('#player').dataset.state = 'paused'; render(); }
  function seek(ratio) { const a = P.audio; if (a && Number.isFinite(a.duration)) a.currentTime = Math.max(0, Math.min(a.duration, ratio * a.duration)); renderTime(); }
  function setVolume(v) { P.volume = v / 100; P.muted = false; if (P.audio) P.audio.volume = P.volume; render(); }
  function setMode() { P.mode = { off: 'all', all: 'one', one: 'off' }[P.mode]; render(); toast(U('pl.loopToast') + U('pl.loop' + P.mode[0].toUpperCase() + P.mode.slice(1))); scheduleSave(); }
  function toggleShuffle() { P.shuffle = !P.shuffle; render(); }
  function toggleMute() { P.muted = !P.muted; if (P.audio) P.audio.volume = P.muted ? 0 : P.volume; render(); }
  function toggleQueue() { P.queueOpen = !P.queueOpen; render(); }
  function toggleExpand() { P.expanded = !P.expanded; if (P.expanded) { P.mini = false; P.queueOpen = false; } render(); }
  function toggleMini() { P.mini = !P.mini; if (P.mini) { P.expanded = false; P.queueOpen = false; } render(); }
  function remove(i) {
    const removed = P.queue[i]; if (!removed) return;
    P.map.delete(removed.key); P.queue.splice(i, 1);
    if (i < P.index) P.index--;
    else if (i === P.index) { stop(); P.index = Math.min(i, P.queue.length - 1); }
    scheduleSave(); render();
  }
  function clear() {
    P.queue.length = 0; P.map.clear(); P.index = -1;
    if (P.audio) { P.audio.pause(); P.audio.currentTime = 0; }
    save(); render();
  }
  // 队列持久化：保存精简元数据，刷新后 hydrate() 重建，不自动播放、不触发网络请求
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        tracks: P.queue.map(({ key, url, title, sub, cover, src, group }) => ({ key, url, title, sub, cover, src, group })),
        index: P.index,
      }));
    } catch (e) { /* file:// 下可能不可用 */ }
  }
  let saveTimer = null;
  function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 120); }
  function hydrate() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (!Array.isArray(d.tracks)) return;
      for (const t of d.tracks) if (t && t.key && t.url) register(t.key, t);
      P.index = Number.isInteger(d.index) && d.index >= 0 && d.index < P.queue.length ? d.index : -1;
    } catch (e) { /* 忽略损坏的持久化数据 */ }
    render();
  }
  function configure(cfg) {
    // 必须在任何 register()/save() 之前恢复队列，否则首屏渲染会先覆盖持久化数据
    if (!P.hydrated) { P.hydrated = true; hydrate(); }
    Object.assign(P.cfg, cfg || {});
    P.volume = P.cfg.defaultVolume / 100;
    P.mode = P.cfg.loop || 'off';
    if (P.audio) { P.audio.volume = P.muted ? 0 : P.volume; }
    $('#plVol').value = P.cfg.defaultVolume;
    $('#plVisual').style.display = P.cfg.visualBars ? '' : 'none';
    render();
  }

  function init() {
    const bars = $('#plVisual');
    for (let i = 0; i < 18; i++) bars.appendChild(document.createElement('i'));
    const bindSeek = el => {
      const move = e => { const r = el.getBoundingClientRect(); seek((e.clientX - r.left) / r.width); };
      el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); move(e); el.addEventListener('pointermove', move); });
      el.addEventListener('pointerup', () => el.removeEventListener('pointermove', move));
    };
    bindSeek($('#plProgress')); bindSeek($('#ppProgress'));
    $('#plVol').addEventListener('input', e => setVolume(Number(e.target.value)));
    $('#plSpeed').addEventListener('change', e => { P.speed = Number(e.target.value); if (P.audio) P.audio.playbackRate = P.speed; render(); });
    document.addEventListener('keydown', e => {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
      if (!$('#searchOverlay').hidden || $('#modal').classList.contains('active')) return;
      if (e.code === 'Space' && !e.repeat) { e.preventDefault(); P.audio && P.audio.paused ? (P.index >= 0 ? playIndex(P.index) : null) : P.audio?.pause(); render(); }
      else if (e.key === 'ArrowRight' && e.altKey) { e.preventDefault(); seek(((P.audio?.currentTime || 0) + 5) / (P.audio?.duration || 1)); }
      else if (e.key === 'ArrowLeft' && e.altKey) { e.preventDefault(); seek(((P.audio?.currentTime || 0) - 5) / (P.audio?.duration || 1)); }
      else if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey) { toggleMute(); }
    });
    render();
  }

  window.AtlasPlayer = {
    init, configure, register, toggle, playIndex, next, prev, stop, seek, setVolume, setMode, toggleShuffle,
    toggleMute, toggleQueue, toggleExpand, toggleMini, remove, clear, hydrate, save, render,
    get state() { return P; },
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

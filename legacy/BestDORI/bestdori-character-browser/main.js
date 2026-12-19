/**
 * Bestdori Character Browser v2.0
 * Core logic: sorting, filtering, i18n, modal, theme
 */

// ============================================
// Constants & Mappings
// ============================================

const LANG_CODES = ['ja', 'en', 'zh-TW', 'zh-CN', 'ko'];
const LANG_NAMES = { 'ja': '日本語', 'en': 'English', 'zh-TW': '繁中', 'zh-CN': '简中', 'ko': '한국어' };

/** locale string for String.localeCompare() per language */
const LOCALE_MAP = {
  'ja': 'ja', 'en': 'en',
  'zh-TW': 'zh-Hant', 'zh-CN': 'zh-Hans', 'ko': 'ko'
};

/** Constellation name mapping: [JP, EN, TW, CN, KR] */
const CONSTELLATION_MAP = {
  'aquarius':    ['水瓶座','Aquarius','水瓶座','水瓶座','물병자리'],
  'pisces':      ['魚座','Pisces','雙魚座','双鱼座','물고기자리'],
  'aries':       ['牡羊座','Aries','牡羊座','白羊座','양자리'],
  'taurus':      ['牡牛座','Taurus','金牛座','金牛座','황소자리'],
  'gemini':      ['双子座','Gemini','雙子座','双子座','쌍둥이자리'],
  'cancer':      ['蟹座','Cancer','巨蟹座','巨蟹座','게자리'],
  'leo':         ['獅子座','Leo','獅子座','狮子座','사자자리'],
  'virgo':       ['乙女座','Virgo','處女座','处女座','처녀자리'],
  'libra':       ['天秤座','Libra','天秤座','天秤座','천칭자리'],
  'scorpio':     ['蠍座','Scorpio','天蠍座','天蝎座','전갈자리'],
  'sagittarius': ['射手座','Sagittarius','射手座','射手座','사수자리'],
  'capricorn':   ['山羊座','Capricorn','摩羯座','摩羯座','염소자리'],
};

/** Part/Position mapping: [JP, EN, TW, CN, KR]
 *  Note: Bestdori API uses "base" instead of "bass" for bass guitar.
 */
const PART_MAP = {
  'guitar_vocal': ['ギター＆ボーカル','Guitar & Vocal','吉他＆主唱','吉他＆主唱','기타 & 보컬'],
  'guitar':       ['ギター','Guitar','吉他','吉他','기타'],
  'vocal':        ['ボーカル','Vocal','主唱','主唱','보컬'],
  'base':         ['ベース','Bass','貝斯','贝斯','베이스'],
  'base_vocal':   ['ベース＆ボーカル','Bass & Vocal','貝斯＆主唱','贝斯＆主唱','베이스 & 보컬'],
  'drum':         ['ドラム','Drum','鼓手','鼓手','드럼'],
  'keyboard':     ['キーボード','Keyboard','鍵盤','键盘','키보드'],
  'dj':           ['DJ','DJ','DJ','DJ','DJ'],
  'violin':       ['ヴァイオリン','Violin','小提琴','小提琴','바이올린'],
};

// ============================================
// State
// ============================================

let currentLang = 'zh-CN';   // default language
let currentData = null;      // characters dict
let currentBands = null;     // bands dict
let i18n = {};               // loaded translation strings

// Filter / Sort state
let activeBand = 'all';      // 'all' or bandId string
let sortField = 'id';        // 'id' | 'name' | 'surname' | 'birthday' | 'height'
let sortOrder = 'asc';       // 'asc' | 'desc'
let searchQuery = '';        // search input text
let filterConstellation = 'all';  // 'all' or constellation key

// ============================================
// Text Helpers
// ============================================

/** Get text in current language from a 5-lang array */
function getText(arr, lang) {
  const idx = LANG_CODES.indexOf(lang);
  if (!arr || !Array.isArray(arr)) return arr || '';
  return arr[idx] || arr[0] || '';
}

/** Get Japanese text (index 0) from a 5-lang array */
function getJpText(arr) {
  if (!arr || !Array.isArray(arr)) return arr || '';
  return arr[0] || '';
}

/** Format birthday timestamp (ms) to "M月D日" */
function fmtBirthday(tsStr) {
  if (!tsStr) return '';
  const ts = parseInt(tsStr);
  if (isNaN(ts)) return tsStr;
  const d = new Date(ts);
  return `${d.getMonth()+1}月${d.getDate()}日`;
}

/** Get today's date string in current locale format */
function getTodayString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const weekdays = {
    'ja': ['日','月','火','水','木','金','土'],
    'en': ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],
    'zh-TW': ['日','一','二','三','四','五','六'],
    'zh-CN': ['日','一','二','三','四','五','六'],
    'ko': ['일','월','화','수','목','금','토']
  };
  const wd = weekdays[currentLang] || weekdays['zh-CN'];
  const w = wd[now.getDay()];

  if (currentLang === 'en') {
    return `${w}, ${m}/${d}/${y}`;
  } else if (currentLang === 'ja') {
    return `${y}年${m}月${d}日 (${w})`;
  } else if (currentLang === 'ko') {
    return `${y}년 ${m}월 ${d}일 (${w}요일)`;
  } else {
    return `${y}年${m}月${d}日 星期${w}`;
  }
}

/** Calculate days between two month-day dates (handles year wrap) */
function getDaysUntilBirthday(birthTs) {
  if (!birthTs) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const bday = new Date(parseInt(birthTs));
  const thisYearBday = new Date(today.getFullYear(), bday.getMonth(), bday.getDate());

  let diff = Math.floor((thisYearBday - today) / (1000 * 60 * 60 * 24));
  if (diff < 0) {
    // Birthday already passed this year, check next year
    const nextYearBday = new Date(today.getFullYear() + 1, bday.getMonth(), bday.getDate());
    diff = Math.floor((nextYearBday - today) / (1000 * 60 * 60 * 24));
  }
  return diff;
}

/** Get upcoming birthdays (sorted by days until, show at least 2) */
function getUpcomingBirthdays() {
  const list = Object.entries(currentData).map(([id, c]) => {
    const days = getDaysUntilBirthday(c.profile?.birthday);
    return { id, char: c, days };
  }).filter(item => item.days !== null).sort((a, b) => a.days - b.days);

  // Show at least 2, or all that share the same nearest day
  if (list.length === 0) return [];
  const nearestDay = list[0].days;
  const sameDay = list.filter(item => item.days === nearestDay);
  const result = sameDay.length >= 2 ? sameDay : list.slice(0, 2);
  return result;
}

/** Get constellation names [currentLang, JP] */
function getConstellation(c) {
  const key = (c.profile && c.profile.constellation) || '';
  const mapped = CONSTELLATION_MAP[key.toLowerCase()];
  return mapped || [key, key, key, key, key];
}

/** Get part/position names [currentLang, JP] */
function getPart(c) {
  const key = (c.profile && c.profile.part) || '';
  const mapped = PART_MAP[key];
  return mapped || [key, key, key, key, key];
}

/** Expand combined parts (e.g. guitar_vocal -> ['guitar','vocal']) */
function expandPart(part) {
  if (part === 'guitar_vocal') return ['guitar', 'vocal'];
  if (part === 'base_vocal') return ['base', 'vocal'];
  return [part];
}

/** Escape HTML special chars */
function escapeHtml(s) {
  if (s === null || s === undefined) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

/** Get translated string by key */
function t(key) {
  return i18n[key] || key;
}

/** Convert hex color to "RGB(r, g, b)" string */
function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return `RGB(${r}, ${g}, ${b})`;
}

/** Calculate contrast color (black or white) for given hex background */
function getContrastColor(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  // YIQ luminance formula
  const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
  return yiq >= 128 ? '#1a1a1e' : '#ffffff';
}

/** Copy text to clipboard with fallback */
function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => alert('已复制: ' + text));
  } else {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    alert('已复制: ' + text);
  }
}

/** Render bilingual text: primary + gray JP subtext */
function renderBilingual(primary, jpText) {
  if (currentLang === 'ja') {
    return `<span class="jp-only">${escapeHtml(jpText)}</span>`;
  }
  if (!jpText || primary === jpText) {
    return escapeHtml(primary);
  }
  return `${escapeHtml(primary)}<span class="jp-sub">${escapeHtml(jpText)}</span>`;
}

// ============================================
// Initialization
// ============================================

async function init() {
  // Load i18n
  await loadI18n(currentLang);

  // Load embedded data
  if (typeof BESTDORI_DATA !== 'undefined') {
    currentData = BESTDORI_DATA.characters || BESTDORI_DATA;
    currentBands = BESTDORI_DATA.bands || {};
  }

  // Ensure all bands have entries
  const bids = [...new Set(Object.values(currentData).map(c => String(c.bandId || 0)))];
  bids.forEach(bid => {
    if (!currentBands[bid]) {
      currentBands[bid] = { bandName: ['Band '+bid,'Band '+bid,'Band '+bid,'Band '+bid,'Band '+bid] };
    }
  });

  // Restore saved theme
  const savedTheme = localStorage.getItem('theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeButton();

  // Build filter options
  buildPositionFilters();
  buildConstellationOptions();

  // Initial render
  renderAll();
}

/** Load i18n JSON for given language code */
async function loadI18n(lang) {
  try {
    const resp = await fetch(`lang/${lang}.json`);
    i18n = await resp.json();
  } catch (e) {
    console.error('Failed to load i18n:', e);
  }
}

// ============================================
// Theme
// ============================================

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
  updateThemeButton();
}

function updateThemeButton() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const btn = document.getElementById('themeBtn');
  if (btn) btn.textContent = current === 'dark' ? t('lightMode') : t('darkMode');
}

// ============================================
// Language
// ============================================

async function setLang(lang) {
  currentLang = lang;
  await loadI18n(lang);

  // Update active button
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });

  updateThemeButton();
  buildPositionFilters();  // rebuild with new language labels
  buildConstellationOptions();  // rebuild constellation labels
  renderAll();
}

// ============================================
// Position Filter Checkboxes
// ============================================

function buildPositionFilters() {
  const posSet = new Set();
  Object.values(currentData).forEach(c => {
    if (c.profile && c.profile.part) {
      // Only add base parts, not combined ones
      const parts = expandPart(c.profile.part);
      parts.forEach(p => posSet.add(p));
    }
  });

  const container = document.getElementById('positionFilters');
  container.innerHTML = '';

  [...posSet].sort().forEach(p => {
    const mapped = PART_MAP[p];
    const label = mapped ? (mapped[LANG_CODES.indexOf(currentLang)] || mapped[0]) : p;
    const labelEl = document.createElement('label');
    labelEl.className = 'pos-checkbox';
    labelEl.innerHTML = `
      <input type="checkbox" value="${p}" onchange="onPositionFilterChange(event)">
      <span>${escapeHtml(label)}</span>
    `;
    container.appendChild(labelEl);
  });
}

/** Build constellation dropdown options */
function buildConstellationOptions() {
  const constSet = new Set();
  Object.values(currentData).forEach(c => {
    if (c.profile && c.profile.constellation) {
      constSet.add(c.profile.constellation);
    }
  });

  const select = document.getElementById('filterConstellation');
  const currentVal = select.value;
  select.innerHTML = `<option value="all">${escapeHtml(t('all'))}</option>`;

  [...constSet].sort().forEach(c => {
    const mapped = CONSTELLATION_MAP[c.toLowerCase()];
    const label = mapped ? (mapped[LANG_CODES.indexOf(currentLang)] || mapped[0]) : c;
    select.innerHTML += `<option value="${c}">${escapeHtml(label)}</option>`;
  });

  select.value = currentVal;
}

function onPositionFilterChange(e) {
  const lbl = e.target.closest('.pos-checkbox');
  if (lbl) lbl.classList.toggle('checked', e.target.checked);
  renderGrid();
  renderStats();
}

function onFilterModeChange(e) {
  renderGrid();
  renderStats();
}

// ============================================
// Sort
// ============================================

function setSort(field) {
  if (sortField === field) {
    sortOrder = sortOrder === 'asc' ? 'desc' : 'asc';
  } else {
    sortField = field;
    sortOrder = 'asc';
  }
  updateSortButtons();
  renderGrid();
  renderStats();
}

function updateSortButtons() {
  document.querySelectorAll('.sort-btn').forEach(btn => {
    const field = btn.dataset.sort;
    const isActive = sortField === field;
    btn.classList.toggle('active', isActive);
    const baseText = t('sortBy' + field.charAt(0).toUpperCase() + field.slice(1));
    btn.textContent = baseText + (isActive ? (sortOrder === 'asc' ? ' ↑' : ' ↓') : '');
  });
}

// ============================================
// Search & Filter Events
// ============================================

function onSearch(e) {
  searchQuery = e.target.value.trim().toLowerCase();
  renderGrid();
  renderStats();
}

function onFilterConstellation(e) {
  filterConstellation = e.target.value;
  renderGrid();
  renderStats();
}

// ============================================
// Reset All
// ============================================

function resetFilters() {
  // Reset all state variables
  activeBand = 'all';
  sortField = 'id';
  sortOrder = 'asc';
  searchQuery = '';
  filterConstellation = 'all';

  // Reset DOM inputs
  const searchInput = document.getElementById('searchInput');
  if (searchInput) searchInput.value = '';

  const constSelect = document.getElementById('filterConstellation');
  if (constSelect) constSelect.value = 'all';

  // Reset position checkboxes
  document.querySelectorAll('#positionFilters input').forEach(cb => {
    cb.checked = false;
    const lbl = cb.closest('.pos-checkbox');
    if (lbl) lbl.classList.remove('checked');
  });

  // Reset filter mode to OR
  const orRadio = document.querySelector('input[name="filterMode"][value="or"]');
  if (orRadio) orRadio.checked = true;

  // Re-render everything
  updateSortButtons();
  renderAll();
}

// ============================================
// Data Processing (Filter + Sort)
// ============================================

function getProcessedData() {
  let entries = Object.entries(currentData);

  // 1. Filter by band
  if (activeBand !== 'all') {
    entries = entries.filter(([id, c]) => String(c.bandId) === activeBand);
  }

  // 2. Filter by position (checkbox + and/or mode)
  const checkedPos = Array.from(document.querySelectorAll('#positionFilters input:checked')).map(cb => cb.value);
  if (checkedPos.length > 0) {
    const mode = document.querySelector('input[name="filterMode"]:checked')?.value || 'or';
    entries = entries.filter(([id, c]) => {
      if (!c.profile || !c.profile.part) return false;
      const roleParts = expandPart(c.profile.part);
      if (mode === 'or') {
        // OR: match ANY checked position
        return checkedPos.some(p => roleParts.includes(p));
      } else {
        // AND: match ALL checked positions (enables guitar+vocal -> guitar_vocal)
        return checkedPos.every(p => roleParts.includes(p));
      }
    });
  }

  // 3. Filter by constellation
  if (filterConstellation !== 'all') {
    entries = entries.filter(([id, c]) => c.profile && c.profile.constellation === filterConstellation);
  }

  // 4. Search by name (any language)
  if (searchQuery) {
    entries = entries.filter(([id, c]) => {
      const names = c.characterName || [];
      return names.some(n => n && n.toLowerCase().includes(searchQuery));
    });
  }

  // 5. Sort
  entries.sort(([idA, a], [idB, b]) => {
    let cmp = 0;
    const locale = LOCALE_MAP[currentLang] || 'ja';
    switch (sortField) {
      case 'name':
        cmp = (getText(a.firstName, currentLang) || '').localeCompare(getText(b.firstName, currentLang) || '', locale);
        break;
      case 'surname':
        cmp = (getText(a.lastName, currentLang) || '').localeCompare(getText(b.lastName, currentLang) || '', locale);
        break;
      case 'birthday':
        cmp = (parseInt(a.profile?.birthday) || 0) - (parseInt(b.profile?.birthday) || 0);
        break;
      case 'height':
        cmp = (parseInt(a.profile?.height) || 0) - (parseInt(b.profile?.height) || 0);
        break;
      case 'id':
      default:
        cmp = parseInt(idA) - parseInt(idB);
        break;
    }
    return sortOrder === 'asc' ? cmp : -cmp;
  });

  return entries;
}

// ============================================
// Render
// ============================================

function renderAll() {
  // Update toolbar labels
  document.querySelectorAll('.toolbar-label').forEach(el => {
    const key = el.dataset.i18n;
    if (key && i18n[key]) el.textContent = i18n[key] + ':';
  });

  // Update search placeholder
  const searchInput = document.getElementById('searchInput');
  if (searchInput) searchInput.placeholder = t('search') + '...';

  // Update filter mode radio labels (fix: use span class)
  document.querySelectorAll('.filter-mode-text').forEach((span, idx) => {
    const key = idx === 0 ? 'filterModeOr' : 'filterModeAnd';
    span.textContent = ' ' + t(key);
  });

  // Update reset button
  const resetBtn = document.getElementById('resetBtn');
  if (resetBtn) resetBtn.textContent = t('reset');

  // Update main footer
  const mainFooter = document.querySelector('.main-footer');
  if (mainFooter) {
    mainFooter.innerHTML = `<p>${escapeHtml(t('footerSite'))}</p><p>${escapeHtml(t('footerSiteLine2'))}</p>`;
  }

  // Render date bar
  renderDateBar();

  renderStats();
  renderTabs();
  renderGrid();
  updateSortButtons();
}

/** Render today's date and upcoming birthdays */
function renderDateBar() {
  const dateEl = document.getElementById('todayDate');
  const bdayEl = document.getElementById('upcomingBirthdays');
  if (!dateEl || !bdayEl) return;

  dateEl.textContent = getTodayString();

  const upcoming = getUpcomingBirthdays();
  if (upcoming.length === 0) {
    bdayEl.innerHTML = '';
    return;
  }

  const isToday = upcoming[0].days === 0;
  let html = '';

  upcoming.forEach(item => {
    const c = item.char;
    const name = getText(c.characterName, currentLang);
    const icon = c._icon_url || `https://bestdori.com/res/icon/chara_icon_${item.id}.png`;
    const color = c.colorCode || '#e94560';

    if (item.days === 0) {
      html += `<div class="birthday-item today" style="border-color:${color}">
        <img src="${icon}" alt="" onerror="this.style.display='none'">
        <span class="bday-name">${escapeHtml(name)}</span>
        <span class="bday-badge" style="background:${color};color:${getContrastColor(color)}">🎂 ${t('happyBirthday')}</span>
      </div>`;
    } else {
      html += `<div class="birthday-item">
        <img src="${icon}" alt="" onerror="this.style.display='none'">
        <span class="bday-name">${escapeHtml(name)}</span>
        <span class="bday-days">${t('daysUntil').replace('{days}', item.days)}</span>
      </div>`;
    }
  });

  bdayEl.innerHTML = html;
}

function renderStats() {
  const entries = getProcessedData();
  const total = Object.keys(currentData).length;
  document.getElementById('stats').innerHTML = `
    <div class="stat"><b>${total}</b>${t('characters')}</div>
    <div class="stat"><b>${entries.length}</b>${t('resultCount')}</div>
    <div class="stat"><b>${LANG_NAMES[currentLang]}</b></div>
  `;
}

function renderTabs() {
  const chars = Object.values(currentData);
  const bandIds = [...new Set(chars.map(c => String(c.bandId || 0)))];

  let html = `<button class="band-tab ${activeBand==='all'?'active':''}" onclick="filterBand('all')">${t('all')}</button>`;

  bandIds.forEach(bid => {
    const b = currentBands[bid];
    const name = b ? getText(b.bandName, currentLang) : `Band ${bid}`;
    const icon = `https://bestdori.com/res/icon/band_${bid}.svg`;
    html += `<button class="band-tab ${activeBand===bid?'active':''}" onclick="filterBand('${bid}')">
      <img src="${icon}" onerror="this.style.display='none'">${escapeHtml(name)}
    </button>`;
  });

  document.getElementById('bandTabs').innerHTML = html;
}

function filterBand(bid) {
  activeBand = bid;
  renderTabs();
  renderGrid();
  renderStats();
}

function renderGrid() {
  const entries = getProcessedData();
  const grid = document.getElementById('charGrid');

  if (entries.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px;color:var(--text2)">${t('noData')}</div>`;
    return;
  }

  grid.innerHTML = entries.map(([id, c]) => {
    const name = getText(c.characterName, currentLang);
    const nameEn = getText(c.characterName, 'en');
    const cv = c.profile ? getText(c.profile.characterVoice, currentLang) : '';
    const bandId = c.bandId || 0;
    const band = currentBands[String(bandId)] ? getText(currentBands[String(bandId)].bandName, currentLang) : '';
    const color = c.colorCode || '#e94560';
    const icon = c._icon_url || `https://bestdori.com/res/icon/chara_icon_${id}.png`;
    const kv = c._kv_url || `https://bestdori.com/assets/jp/ui/character_kv_image/${String(id).padStart(3,'0')}_rip/image.png`;

    return `
      <div class="char-card" onclick="showDetail('${id}')">
        <div class="color-bar" style="background:${color}"></div>
        <div class="img-wrap">
          <img class="kv-img" src="${kv}" alt="" loading="lazy" onerror="this.style.display='none'">
          <div class="kv-overlay"></div>
          <img class="char-icon" src="${icon}" alt="" loading="lazy" onerror="this.style.display='none'">
        </div>
        <div class="card-body">
          <div class="name">${escapeHtml(name)}</div>
          <div class="name-en">${escapeHtml(nameEn)}</div>
          <div class="tags">
            <span class="tag">${escapeHtml(band)}</span>
            <span class="tag cv">CV: ${escapeHtml(cv)}</span>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// ============================================
// Detail Modal
// ============================================

function showDetail(id) {
  const c = currentData[id];
  if (!c) return;

  // Extract all text fields
  const name = getText(c.characterName, currentLang);
  const nameJp = getJpText(c.characterName);
  const nameEn = getText(c.characterName, 'en');
  const first = getText(c.firstName, currentLang);
  const firstJp = getJpText(c.firstName);
  const last = getText(c.lastName, currentLang);
  const lastJp = getJpText(c.lastName);
  const ruby = getText(c.ruby, currentLang);

  const cv = c.profile ? getText(c.profile.characterVoice, currentLang) : '';
  const cvJp = c.profile ? getJpText(c.profile.characterVoice) : '';
  const fav = c.profile ? getText(c.profile.favoriteFood, currentLang) : '';
  const favJp = c.profile ? getJpText(c.profile.favoriteFood) : '';
  const hate = c.profile ? getText(c.profile.hatedFood, currentLang) : '';
  const hateJp = c.profile ? getJpText(c.profile.hatedFood) : '';
  const hobby = c.profile ? getText(c.profile.hobby, currentLang) : '';
  const hobbyJp = c.profile ? getJpText(c.profile.hobby) : '';
  const intro = c.profile ? getText(c.profile.selfIntroduction, currentLang) : '';
  const introJp = c.profile ? getJpText(c.profile.selfIntroduction) : '';

  const bandId = c.bandId || 0;
  const band = currentBands[String(bandId)] ? getText(currentBands[String(bandId)].bandName, currentLang) : '';
  const bandJp = currentBands[String(bandId)] ? getJpText(currentBands[String(bandId)].bandName) : '';

  const color = c.colorCode || '#e94560';
  const icon = c._icon_url || `https://bestdori.com/res/icon/chara_icon_${id}.png`;
  const kv = c._kv_url || `https://bestdori.com/assets/jp/ui/character_kv_image/${String(id).padStart(3,'0')}_rip/image.png`;

  const partArr = getPart(c);
  const part = partArr[LANG_CODES.indexOf(currentLang)] || partArr[0];
  const partJp = partArr[0];

  const constArr = getConstellation(c);
  const constellation = constArr[LANG_CODES.indexOf(currentLang)] || constArr[0];
  const constellationJp = constArr[0];

  const bday = c.profile ? fmtBirthday(c.profile.birthday) : '';
  const bdayDays = getDaysUntilBirthday(c.profile?.birthday);
  let bdayHint = '';
  if (bdayDays !== null) {
    if (bdayDays === 0) {
      bdayHint = '🎂 ' + t('happyBirthday');
    } else if (bdayDays <= 30) {
      bdayHint = t('daysUntil').replace('{days}', bdayDays);
    }
  }
  const height = c.profile ? c.profile.height : '';

  const school = c.profile ? getText(c.profile.school, currentLang) : '';
  const schoolJp = c.profile ? getJpText(c.profile.school) : '';
  const schoolYear = c.profile ? getText(c.profile.schoolYear, currentLang) : '';
  const schoolYearJp = c.profile ? getJpText(c.profile.schoolYear) : '';
  const schoolCls = c.profile ? getText(c.profile.schoolCls, currentLang) : '';
  const schoolClsJp = c.profile ? getJpText(c.profile.schoolCls) : '';

  const rgb = hexToRgb(color);

  // Helper to build a profile table row
  function tr(labelKey, content, jpContent) {
    if (!content && !jpContent) return '';
    const val = renderBilingual(content, jpContent);
    return `<tr><td>${escapeHtml(t(labelKey))}</td><td>${val}</td></tr>`;
  }

  // Build Live2D HTML
  let l2dHtml = `<p style="color:var(--text2);font-size:0.8rem">${t('noData')}</p>`;
  if (c._live2d_links && c._live2d_links.length) {
    const seen = new Set();
    const unique = c._live2d_links.filter(l => { if(seen.has(l.name))return false; seen.add(l.name); return true; });
    l2dHtml = `<div class="l2d-list">${unique.map(l => `
      <div class="l2d-item">
        <div class="l2d-title">${escapeHtml(l.name)}</div>
        <div class="l2d-meta">${escapeHtml(l.costumeType)} | ${escapeHtml(l.seasonType)}</div>
        <div class="l2d-actions">
          <a class="primary" href="${escapeHtml(l.viewer_url)}" target="_blank" style="background:${color};border-color:${color};color:${getContrastColor(color)}">${t('preview')}</a>
          <a href="${escapeHtml(l.builddata_url)}" download>${t('download')}</a>
        </div>
      </div>
    `).join('')}</div>`;
  }

  // SVG icons for buttons
  const svgZoom = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`;
  const svgDownload = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;

  document.getElementById('modalInner').innerHTML = `
    <button class="modal-close" onclick="closeModal()">&times;</button>

    <div class="modal-header">
      <div class="portrait-wrap">
        <img src="${kv}" alt="" onerror="this.style.display='none'">
        <img class="icon-overlay" src="${icon}" alt="" onerror="this.style.display='none'">
        <div class="portrait-actions">
          <a class="portrait-btn" href="${escapeHtml(kv)}" target="_blank" title="${escapeHtml(t('preview'))}">${svgZoom}</a>
          <a class="portrait-btn" href="${escapeHtml(kv)}" download="character_${id}_kv.png" title="${escapeHtml(t('download'))}">${svgDownload}</a>
        </div>
      </div>

      <div class="info-wrap">
        <div class="title-row">
          <h2 style="color:${color}">${escapeHtml(name)}</h2>
          <img class="mini-icon" src="${icon}" alt="" onerror="this.style.display='none'">
          <a class="icon-download-btn" href="${escapeHtml(icon)}" download="character_${id}_icon.png" title="${escapeHtml(t('download'))}">${svgDownload}</a>
        </div>
        <div class="sub">${escapeHtml(nameEn)}${ruby ? ' · ' + escapeHtml(ruby) : ''}</div>

        <table class="profile-table">
          ${tr('name', name, nameJp)}
          ${tr('surname', last, lastJp)}
          ${tr('givenName', first, firstJp)}
          ${tr('voiceActor', cv, cvJp)}
          <tr><td>${escapeHtml(t('color'))}</td><td>
            <span class="color-dot" style="background:${color}"></span>
            ${escapeHtml(color)}
            <span style="color:var(--text2);margin-left:8px;">${escapeHtml(rgb)}</span>
            <span class="color-label" style="margin-left:8px;color:var(--text2);font-size:0.75rem;">HEX</span>
            <a class="icon-btn" href="javascript:void(0)" onclick="copyText('${escapeHtml(color)}');event.preventDefault();" title="Copy HEX">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            </a>
            <span class="color-label" style="margin-left:8px;color:var(--text2);font-size:0.75rem;">RGB</span>
            <a class="icon-btn" href="javascript:void(0)" onclick="copyText('${escapeHtml(rgb)}');event.preventDefault();" title="Copy RGB">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            </a>
          </td></tr>
          ${tr('band', band, bandJp)}
          ${tr('position', part, partJp)}
          <tr><td>${escapeHtml(t('birthday'))}</td><td>
            ${escapeHtml(bday)}
            ${bdayHint ? `<span class="bday-hint">${escapeHtml(bdayHint)}</span>` : ''}
          </td></tr>
          <tr><td>${escapeHtml(t('constellation'))}</td><td>${renderBilingual(constellation, constellationJp)}</td></tr>
          <tr><td>${escapeHtml(t('height'))}</td><td>${height ? escapeHtml(height) + ' cm' : '—'}</td></tr>
          ${tr('school', school, schoolJp)}
          <tr><td>${escapeHtml(t('grade'))}</td><td>${renderBilingual(schoolYear + (schoolCls ? ' - ' + schoolCls : ''), schoolYearJp + (schoolClsJp ? ' - ' + schoolClsJp : ''))}</td></tr>
          ${tr('favoriteFood', fav, favJp)}
          ${tr('hatedFood', hate, hateJp)}
          ${tr('hobby', hobby, hobbyJp)}
          <tr><td>ID</td><td>#${id}</td></tr>
        </table>
      </div>
    </div>

    <div class="intro-section">
      <h3 style="color:${color}">${escapeHtml(t('selfIntroduction'))}</h3>
      <p>${escapeHtml(intro).replace(/\n/g,'<br>')}</p>
      ${currentLang !== 'ja' && introJp ? `<span class="jp-sub">${escapeHtml(introJp).replace(/\n/g,'<br>')}</span>` : ''}
    </div>

    <div class="l2d-section">
      <h3 style="color:${color}">${escapeHtml(t('live2d'))}</h3>
      ${l2dHtml}
      <p style="color:var(--text3);font-size:0.72rem;margin-top:10px">${escapeHtml(t('buildDataHint'))}</p>
    </div>

    <div class="modal-footer">
      <p>${escapeHtml(t('footerSource'))}</p>
      <p>${escapeHtml(t('footerCopyright'))}</p>
    </div>
  `;

  document.getElementById('modal').classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.getElementById('modal').classList.remove('active');
  document.body.style.overflow = '';
}

// ============================================
// Event Listeners
// ============================================

document.getElementById('modal').addEventListener('click', e => {
  if (e.target.id === 'modal') closeModal();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
});

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', init);

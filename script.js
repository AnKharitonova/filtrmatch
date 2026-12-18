const $ = (id) => document.getElementById(id);
const themeNames = ['pink', 'vanilla', 'pistachio', 'blue', 'lavender', 'peach'];
const swatches = {pink:'#e9b4cc', vanilla:'#eadb9b', pistachio:'#c9d9a9', blue:'#b9d7e8', lavender:'#d0c1e5', peach:'#e8c4aa'};
const themeColors = {pink:'#f8e8f0', vanilla:'#f8efc9', pistachio:'#e8f1d8', blue:'#e1eff7', lavender:'#eee7f7', peach:'#f8e9dc'};
function applyTheme(theme) {
  const safe = themeNames.includes(theme) ? theme : 'pink';
  document.documentElement.dataset.theme = safe;
  document.querySelectorAll('.theme-option').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themeChoice === safe)));
  document.querySelector('.theme-dot').style.background = swatches[safe];
  document.querySelector('meta[name="theme-color"]').content = themeColors[safe];
  try { localStorage.setItem('pink-tools-theme', safe); } catch {}
}
try { applyTheme(localStorage.getItem('pink-tools-theme') || 'pink'); } catch { applyTheme('pink'); }
$('themeToggle').addEventListener('click', () => { const menu = $('themeOptions'); menu.hidden = !menu.hidden; $('themeToggle').setAttribute('aria-expanded', String(!menu.hidden)); });
document.querySelectorAll('.theme-option').forEach(b => b.addEventListener('click', () => { applyTheme(b.dataset.themeChoice); $('themeOptions').hidden = true; $('themeToggle').setAttribute('aria-expanded', 'false'); }));
document.addEventListener('click', e => { if (!e.target.closest('.theme-picker')) { $('themeOptions').hidden = true; $('themeToggle').setAttribute('aria-expanded', 'false'); } });

const normalize = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[()\[\],.;:]/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
const aliases = [
  [/^количество конфорок$/, ['количество зон нагрева','число конфорок','зоны нагрева']],
  [/^материал варочной поверхности$/, ['материал поверхности','материал панели','тип материала варочной поверхности']],
  [/^тип установки$/, ['тип установки вар поверхность варочная поверхность','тип установки варочная поверхность','тип установки вар поверхность']],
  [/^тип панели$/, ['тип варочной панели','тип плиты']],
  [/^управление$/, ['тип управления']],
  [/^потребляемая мощность вт$/, ['мощность потребляемая вт','мощность вт','потребляемая мощность']],
  [/^цвет$/, ['цветовая гамма вар поверхность','цветовая гамма','цвет корпуса']],
  [/^материал решетки$/, ['материал решетки','материал решётки']],
  [/^газконтроль$/, ['газ контроль']],
  [/^встроенная вытяжка$/, ['наличие встроенной вытяжки']],
  [/^наличие вилки$/, ['вилка']], [/^длина сетевого шнура м$/, ['длина шнура','длина сетевого шнура']],
  [/^wok конфорка$/, ['вок конфорка','wok']],
  [/^индикация остаточного тепла$/, ['остаточное тепло']],
  [/^защита от детей$/, ['блокировка от детей','детская защита']],
  [/^быстрый нагрев$/, ['ускоренный нагрев']]
];
function keyForms(label) {
  const n = normalize(label);
  const forms = [n];
  for (const [re, extra] of aliases) if (re.test(n)) forms.push(...extra.map(normalize));
  // Частые сокращения и варианты написания.
  forms.push(n.replace(/варочная поверхность|вар поверхности|вар панель/g, '').trim());
  if (n.startsWith('тип установки')) forms.push('тип установки');
  if (n.startsWith('мощность потребляемая')) forms.push('мощность потребляемая вт');
  return [...new Set(forms.filter(Boolean))];
}
function extractFilters(text) {
  const found = [];
  const entries = [];
  const re = /([^\n:]{2,100}?)\s*\[([^\]]+)\]\s*:/g;
  let m;
  while ((m = re.exec(text))) entries.push({ index: m.index, name: m[1].trim() });
  const brand = /(?:^|\n)\s*(Бренд)\s*:/i.exec(text);
  if (brand) entries.push({ index: brand.index, name: 'Бренд' });
  entries.sort((a, b) => a.index - b.index);
  for (const entry of entries) {
    if (entry.name && !found.some(x => normalize(x) === normalize(entry.name))) found.push(entry.name);
  }
  return found;
}
function extractSpecs(text) {
  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const specs = [];
  // Формат «Название: значение».
  for (const line of lines) {
    const m = line.match(/^([^:]{2,90}):\s*(.+)$/);
    if (m && !/\[[^\]]+\]/.test(m[1])) specs.push({key:m[1].trim(), value:m[2].trim()});
  }
  // Формат из карточки характеристик: название на одной строке, значение — на следующей.
  const ignored = /^(газовая панель|электрическая панель|индукционная панель)$/i;
  for (let i = 0; i < lines.length - 1; i++) {
    const key = lines[i].replace(/:\s*$/, '').trim(), value = lines[i + 1];
    if (ignored.test(key) || key.length > 90 || value.length > 120) continue;
    if (/^[\p{L}][\p{L}\p{N} ,()./-]*$/u.test(key) && /^(да|нет|[\p{L}\p{N}][\p{L}\p{N} ,().хx/-]*)$/iu.test(value)) {
      specs.push({key, value});
    }
  }
  // Из краткого описания товара: «Цвет: чёрный» и аналогичные строки уже учтены выше.
  const unique = new Map();
  for (const s of specs) unique.set(normalize(s.key), s);
  return [...unique.values()];
}
function similarity(a, b) {
  if (a === b) return 1;
  if (!a || !b) return 0;
  if (a.includes(b) || b.includes(a)) return Math.min(a.length, b.length) / Math.max(a.length, b.length) > .58 ? .91 : .72;
  const aa = new Set(a.split(' ')), bb = new Set(b.split(' '));
  const overlap = [...aa].filter(x => bb.has(x)).length;
  return overlap / new Set([...aa, ...bb]).size;
}
function cleanValue(value) {
  return String(value || '').trim().replace(/(?<![\p{L}\p{N}])(-?\d+)[.,]0+(?![\p{L}\p{N}])/gu, '$1');
}
function findValue(filter, specs) {
  const filterKey = normalize(filter);
  const dimension = filterKey.match(/^(ширина|высота|глубина)(?: см)?$/)?.[1];
  // Для одноимённых размерных фильтров допускаем только ту же ось измерения.
  const eligibleSpecs = dimension
    ? specs.filter(spec => normalize(spec.key).match(/^(ширина|высота|глубина)(?: см)?$/)?.[1] === dimension)
    : specs;
  const exact = eligibleSpecs.find(spec => normalize(spec.key) === filterKey);
  if (exact) return { value: cleanValue(exact.value), needsReview: false, alternatives: [] };
  const forms = keyForms(filter);
  const ranked = [];
  for (const spec of eligibleSpecs) {
    const specForms = keyForms(spec.key);
    const score = Math.max(...forms.flatMap(a => specForms.map(b => similarity(a, b))));
    if (score >= .58) ranked.push({ ...spec, score });
  }
  ranked.sort((a,b) => b.score - a.score);
  if (!ranked.length) return null;

  const best = ranked[0];
  const alternatives = ranked.filter(item =>
    item !== best && best.score - item.score < .13 && normalize(item.value) !== normalize(best.value)
  );
  // Точное совпадение и известные соответствия считаем уверенными.
  // Нечёткие совпадения и близкие конкурирующие варианты отправляем на проверку.
  const needsReview = best.score < .78 || alternatives.length > 0;
  return {
    value: cleanValue(best.value),
    needsReview,
    alternatives: alternatives.map(item => `${item.key}: ${cleanValue(item.value)}`)
  };
}
function runMatcher() {
  const text = $('sourceText').value;
  const filters = extractFilters(text);
  const specs = extractSpecs(text);
  const confident = [];
  const review = [];
  for (const filter of filters) {
    const match = findValue(filter, specs);
    if (!match) {
      review.push(`⚠ ПРОВЕРИТЬ — ${filter}: значение не найдено`);
      continue;
    }
    if (match.needsReview) {
      const alternatives = match.alternatives.length ? ` (также подходит: ${match.alternatives.join('; ')})` : '';
      review.push(`⚠ ПРОВЕРИТЬ — ${filter}: ${match.value}${alternatives}`);
    } else {
      confident.push(`${filter}: ${match.value}`);
    }
  }
  $('resultText').value = confident.join('\n');
  $('reviewText').value = review.join('\n');
  $('outputCount').textContent = `${confident.length} найдено`;
  $('reviewCount').textContent = `${review.length} на проверку`;
  $('matchSummary').textContent = filters.length
    ? `Всего фильтров: ${filters.length}. Уверенных совпадений: ${confident.length}. Требуют проверки: ${review.length}.`
    : 'Не удалось распознать список фильтров. Проверь, что в скопированном тексте есть названия фильтров с категориями в квадратных скобках.';
}
$('sourceText').addEventListener('input', () => $('inputCount').textContent = `${$('sourceText').value.length} символов`);
$('matchButton').addEventListener('click', runMatcher);
$('clearInput').addEventListener('click', () => { $('sourceText').value = ''; $('resultText').value = ''; $('reviewText').value = ''; $('inputCount').textContent = '0 символов'; $('outputCount').textContent = '—'; $('reviewCount').textContent = '—'; $('matchSummary').textContent = 'Сюда попадают неоднозначные совпадения и фильтры, для которых значение не найдено.'; });
$('copyButton').addEventListener('click', async () => { const value = $('resultText').value; if (!value) return; try { await navigator.clipboard.writeText(value); $('copyStatus').textContent = 'Скопировано'; } catch { $('resultText').select(); document.execCommand('copy'); $('copyStatus').textContent = 'Скопировано'; } setTimeout(() => $('copyStatus').textContent = '', 1800); });

$('copyReviewButton').addEventListener('click', async () => { const value = $('reviewText').value; if (!value) return; try { await navigator.clipboard.writeText(value); $('reviewCopyStatus').textContent = 'Скопировано'; } catch { $('reviewText').select(); document.execCommand('copy'); $('reviewCopyStatus').textContent = 'Скопировано'; } setTimeout(() => $('reviewCopyStatus').textContent = '', 1800); });

#!/usr/bin/env node
/* v1.9.6 static validation: extracts the real classification / fatigue /
   period / recommendation / week-plan / badge code from www/index.html and
   asserts the 50-muscle, 12-base-group, menstrual-293 and badge contracts. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
let failures = 0;
function ok(cond, msg) {
  console.log((cond ? 'PASS ' : 'FAIL ') + msg);
  if (!cond) failures++;
}

const html = read('www/index.html');
const ctx = { window: {}, console };
vm.createContext(ctx);
vm.runInContext(read('www/data/exercises.js'), ctx);
vm.runInContext(read('www/data/muscle50.js'), ctx);
const EXS = ctx.window.EXERCISES;
const M50 = ctx.window.MUSCLE50;
ok(EXS.length === 682, `682 exercises (${EXS.length})`);
ok(M50.regions.length === 50, '50 regions');
ok(new Set(M50.regions.map(r => r.key)).size === 50, 'region keys unique');
ok(Object.keys(M50.shares).length === 682, 'shares cover 682 exercises');
ok(EXS.every(e => (M50.shares[e.id] || []).length >= 1), 'every exercise has shares');
ok(EXS.every(e => Math.max(...M50.shares[e.id].map(p => p[1])) >= 0.8), 'every exercise has a primary >=0.8');
ok(EXS.every(e => Math.max(...M50.shares[e.id].map(p => p[1])) === 1), 'audit3 every exercise primary exactly 100%');
ok(Object.values(M50.shares).every(v => v.every(p => p[1] >= 0.15 && p[1] <= 1 && Math.abs(p[1] * 20 - Math.round(p[1] * 20)) < 1e-9)), 'audit3 shares 0.15-1.0 in 5% steps');
ok(Object.values(M50.shares).reduce((a, v) => a + v.length, 0) >= 11000, 'audit3 target muscles written in full >=11000 entries');
const menIds = Object.keys(M50.menstrual.items);
ok(menIds.length === 293, `menstrual library 293 (${menIds.length})`);
ok(M50.menstrual.categories.reduce((a, c) => a + c.ids.length, 0) === 293, 'menstrual categories sum to 293');
ok(menIds.every(id => EXS.some(e => e.id === id)), 'menstrual ids all exist');

// geometry files parse and carry 50 meta regions
for (const sex of ['male', 'female']) {
  const c2 = { window: {} };
  vm.createContext(c2);
  vm.runInContext(read(`www/data/muscle50-${sex}.js`), c2);
  const m = c2.window.MUSCLE50_MODELS[sex];
  ok(m && m.meta.length === 50 && m.nt > 40000, `${sex} geometry meta=50 nt=${m && m.nt}`);
}

// extract real code segments from index.html
function segment(startMarker, endMarker) {
  const a = html.indexOf(startMarker);
  const b = html.indexOf(endMarker, a);
  if (a < 0 || b < 0) throw new Error('segment not found: ' + startMarker);
  return html.slice(a, b);
}
const classify = segment('    const PERIOD_LEVEL_KEYS', '    const INITIAL_CUSTOM_HIIT_PRESETS') + segment('    const MUSCLE50', '    /* ===== v1.9.6: 50 肌群疲劳度');
const fatigueHead = segment('    const FATIGUE_TAU', '    function fatigueIntensity');
const periodHelpers = segment('    function sanitizePeriodDays', '    function parseRepRange');
const dateHelpers =
  segment('    function pad2', '    const todayObj') +
  segment('    function addDaysToDateKey', '    function computeStreakStats') +
  segment('    function dateKeyDiffDays', '    function getTodayRecommendation');
const recommend = segment('    function getTodayRecommendation', '    function computeMilestones');
const milestones = segment('    function computeMilestones', '    // 持久化解锁状态');
const weekPlan = segment('    function getWeekPlan', '    function shouldShowReminder');

const today = new Date();
const pad = n => String(n).padStart(2, '0');
const todayKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

const sandbox = {
  window: ctx.window, console,
  state: { periodDays: [todayKey], checkins: { liu: [], youhu: [] } },
  writeJSON: () => {},
  STORAGE_KEYS: { PERIOD_DAYS: 'x' },
  // badge stubs
  computeStreakStats: () => ({ bestStreak: 0, totalDays: 50, currentStreak: 0 }),
  countPrBreakthroughs: () => 0,
  aggregateExerciseSets: null, // set below, needs baseGroupsOf first
  // week-plan stubs
  getPlanOverride: () => null,
  computeFatigue: () => new Map(),
  modeMainFatigueGroups: () => [],
};
vm.createContext(sandbox);
vm.runInContext(classify + fatigueHead + periodHelpers + dateHelpers + recommend + milestones + weekPlan +
  ';Object.assign(globalThis,{PRO_GROUPS,BASE_GROUPS,FATIGUE_BASE_H,REGION_BY_KEY,proGroupsOf,baseGroupsOf,exFatigueShares,getLibraryGroups,libMethodsFor,sanitizePeriodDays,isPeriodDay,togglePeriodDay,getTodayRecommendation,getWeekPlan,computeMilestones,MUSCLE_BADGE_NICK,MUSCLE_BADGE_TIERS,BIG_BADGE_DEF,BIG_BADGE_TIERS,badgeIconSvg,fatigueRecoveryHours,fatiguePctFromUnits,fatigueUnitsFromPct,fatigueHalfLife});', sandbox);

ok(sandbox.PRO_GROUPS.length === 50, `PRO_GROUPS=50 (${sandbox.PRO_GROUPS.length})`);
ok(Object.keys(sandbox.FATIGUE_BASE_H).length === 50, 'FATIGUE_BASE_H=50');
ok(sandbox.PRO_GROUPS.every(([k]) => sandbox.FATIGUE_BASE_H[k] > 0), 'every pro group has base hours');
ok(sandbox.BASE_GROUPS.length === 12, 'BASE_GROUPS=12 (9+core/cardio/mobility)');
const proCounts = {}, baseCounts = {};
let orphans = 0;
for (const ex of EXS) {
  sandbox.proGroupsOf(ex).forEach(k => { proCounts[k] = (proCounts[k] || 0) + 1; });
  const bg = sandbox.baseGroupsOf(ex);
  if (!bg.size) orphans++;
  bg.forEach(k => { baseCounts[k] = (baseCounts[k] || 0) + 1; });
  const shares = sandbox.exFatigueShares(ex);
  if (!Object.keys(shares).every(k => sandbox.REGION_BY_KEY[k])) { ok(false, 'fatigue share key outside 50: ' + ex.id); break; }
}
ok(Object.keys(proCounts).length === 50, `all 50 pro groups non-empty (min ${Math.min(...Object.values(proCounts))})`);
ok(Object.keys(baseCounts).length === 12, `all 12 base groups non-empty ${JSON.stringify(baseCounts)}`);
ok(orphans === 0, 'base groups zero orphans');
const liuGroups = sandbox.getLibraryGroups({ id: 'liu', exercises: EXS }, 'menstrual');
ok(liuGroups.reduce((a, g) => a + g.items.length, 0) === 293, 'library menstrual groups total 293');
ok(sandbox.getLibraryGroups({ id: 'youhu', exercises: EXS }, 'menstrual').length === 0, 'menstrual library hidden for youhu');
ok(sandbox.libMethodsFor({ id: 'youhu' }).every(m => m.key !== 'menstrual'), 'menstrual method hidden for youhu');
ok(sandbox.libMethodsFor({ id: 'liu' }).some(m => m.key === 'menstrual'), 'menstrual method shown for liu');

// period recommendation + week plan
const liuUser = { id: 'liu', modes: [{ key: 'posture', label: '体态调整' }, { key: 'menstrual', label: '生理期轻练' }], exercises: EXS, categories: {} };
const rec = sandbox.getTodayRecommendation(liuUser, [], todayKey);
ok(rec.modeKey === 'menstrual' && rec.isMenstrual, 'period day recommendation = menstrual');
sandbox.state.periodDays = [];
const rec2 = sandbox.getTodayRecommendation(liuUser, [], todayKey);
ok(rec2.modeKey === 'posture', 'non-period recommendation unchanged');
sandbox.state.periodDays = [todayKey];
const plan = sandbox.getWeekPlan(liuUser, [], todayKey);
const todayPlan = plan.find(d => d.dateKey === todayKey);
ok(todayPlan && todayPlan.modeKey === 'menstrual' && todayPlan.isPeriod, 'week plan period day = menstrual');
ok(sandbox.togglePeriodDay(todayKey) === false && sandbox.togglePeriodDay(todayKey) === true, 'period toggle on/off');
ok(sandbox.sanitizePeriodDays(['2026-12-30', 'bad', '2026-12-30']).length === 1, 'period sanitize dedupes/validates');

// badges: 277 total (100 achievement + 27 big-region 150/600/1500 + 150 muscle 50/200/500)
const coverList = [];
for (const [bk] of sandbox.BASE_GROUPS) {
  const ex = EXS.find(e => sandbox.baseGroupsOf(e).size === 1 && sandbox.baseGroupsOf(e).has(bk)) || EXS.find(e => sandbox.baseGroupsOf(e).has(bk));
  coverList.push({ exId: ex.id, sets: 100, cat: ex.cat });
}
sandbox.aggregateExerciseSets = () => ({ list: coverList, totalSets: 100 * coverList.length });
sandbox.state.checkins.liu = Array.from({ length: 150 }, () => ({ dateStr: todayKey + ' 10:00', mode: 'posture' }));
const ms = sandbox.computeMilestones({ ...liuUser, categories: { chest: {}, back: {}, legs: {}, glutes: {}, shoulders: {}, arms: {}, core: {}, cardio: {}, mobility: {} } });
ok(ms.length === 277, `badges total 277 = 100 achievement + 27 big + 150 muscle (${ms.length})`);
ok(ms.filter(m => !m.muscleKey && !m.bigKey).length === 100, 'achievement badges 100');
ok(new Set(ms.map(m => m.id)).size === ms.length, 'badge ids unique');
const muscleMs = ms.filter(m => m.muscleKey);
ok(muscleMs.length === 150, `muscle badges 150 (${muscleMs.length})`);
ok(new Set(muscleMs.map(m => m.muscleKey)).size === 50, 'muscle badges cover 50 muscles');
ok([1, 2, 3].every(t => muscleMs.filter(m => m.tier === t).length === 50), 'muscle badges 50 per tier');
ok(Object.keys(sandbox.MUSCLE_BADGE_NICK).length === 50 && new Set(Object.values(sandbox.MUSCLE_BADGE_NICK).flatMap(v => v[0])).size === 150, '150 unique muscle nicknames (3 per muscle)');
ok(muscleMs.every(m => !/[ⅠⅡⅢ]/.test(m.title)), 'muscle badge titles are nicknames, no roman tiers');
ok(sandbox.MUSCLE_BADGE_TIERS.map(t => t.need).join('/') === '50/200/500', 'muscle badge thresholds 50/200/500 effective sets');
ok(muscleMs.every(m => m.nickname && m.iconKind && m.bodyKind && m.hx && m.hy && m.regionColor && m.badgeGroup), 'muscle badges carry nickname/icon/body-highlight/colour/group');
const bigMs = ms.filter(m => m.bigKey);
ok(bigMs.length === 27 && new Set(bigMs.map(m => m.bigKey)).size === 9, `big-region badges 27 = 9 groups x 3 nicknames (${bigMs.length})`);
ok([1, 2, 3].every(t => bigMs.filter(m => m.tier === t).length === 9), 'big badges 9 per tier');
ok(sandbox.BIG_BADGE_TIERS.map(t => t.need).join('/') === '150/600/1500', 'big badge harsh thresholds 150/600/1500 effective sets');
ok(bigMs.every(m => m.nickname && m.iconKind && m.bodyKind && m.regionColor && m.badgeGroup.startsWith('大部位徽章') && !/[ⅠⅡⅢ]/.test(m.title)), 'big badges carry nickname/icon/body/colour/group, no roman tiers');
ok(['D杯胸','倒三角','公牛颈','太平洋肩','麒麟臂','公狗腰','保时捷发动机','参天巨柱','第二心脏'].every(n => bigMs.some(m => m.title === n)), 'big badge top nicknames are netizen names');
// recovery baseline: user-approved 50-muscle table (30-84h)
const EXPECT_BASE = { 'chest-upper':60,'chest-mid':66,'chest-lower':60,'serratus':36,'trap-upper':42,'trap-mid':42,'trap-lower':36,'rhomboids':42,'lats':60,'erectors':84,'teres-major':54,'neck-scm':36,'neck-extensors':42,'delt-front':54,'delt-mid':42,'delt-rear':42,'rotator':36,'biceps-long':48,'biceps-short':42,'brachialis':42,'triceps-long':54,'triceps-lateral':42,'triceps-medial':36,'forearm-flex':36,'forearm-ext':36,'brachioradialis':36,'abs-upper':36,'abs-lower':36,'obliques':36,'transverse':30,'quadratus-lumborum':48,'glute-max':60,'glute-med':42,'glute-min':36,'hipflexor':48,'tfl':36,'quad-rectus':60,'quad-lateral':60,'quad-medial':54,'ham-biceps':66,'ham-semi':66,'adductors':66,'sartorius':36,'gracilis':48,'pectineus':42,'gastroc-medial':48,'gastroc-lateral':42,'soleus':36,'tibialis':30,'peroneus':36 };
ok(Object.entries(EXPECT_BASE).every(([k, v]) => sandbox.FATIGUE_BASE_H[k] === v), '50-muscle recovery baseline matches approved table');
ok(Math.round(sandbox.fatiguePctFromUnits(4)) === 65, '4-set bench regular chest-mid fatigue 65%');
ok(Math.round(sandbox.fatiguePctFromUnits(4 * 1.35)) === 76, '4-set bench near-failure fatigue 76% red');
ok(Math.round(sandbox.fatiguePctFromUnits(4 * 0.85)) === 59, '4-set isolation regular fatigue 59%');
ok(Math.round(sandbox.fatiguePctFromUnits(10)) === 93, '10-set primary fatigue 93% saturation');
ok(Math.round(sandbox.fatiguePctFromUnits(4 * Math.pow(0.8, 1.3))) === 55 && Math.round(sandbox.fatiguePctFromUnits(4 * Math.pow(0.5, 1.3))) === 35, 'assist share^1.3 compression 0.8->55% 0.5->35%');
ok(sandbox.fatigueRecoveryHours(35, 'chest-mid') === 0 && sandbox.fatigueRecoveryHours(70, 'chest-mid') === 40 && sandbox.fatigueRecoveryHours(70, 'chest-mid', 1) === 48, 'exponential recovery half-life 0.6*baseH, near-failure x1.2');
ok(Math.abs(sandbox.fatigueUnitsFromPct(sandbox.fatiguePctFromUnits(4)) - 4) < 1e-9, 'fatigue units/pct inverse for residual stacking');
ok(html.includes('.cal-day.is-period.p-mid::before') && html.includes('linear-gradient(145deg,#fb7185'), 'period calendar rose ribbon segmented CSS');
ok(!html.includes('.cal-day.is-period{background:#dc2626'), 'period calendar no solid red square');
for (const id of ['checkin_25', 'checkin_50', 'cats12_all']) {
  const m = ms.find(x => x.id === id);
  ok(!!m && m.unlocked, `badge ${id} present and unlocks (${m && m.progress})`);
}

{ const m = ms.find(x => x.id === 'weak_catchup'); ok(!!m && m.desc.includes('80 组') && m.desc.includes('60%'), `badge weak_catchup harsh threshold (${m && m.progress})`); }

// badge embossed images: 213 files + lazy load only on open
{ const fs2=require('fs'); const missing=ms.filter(m=>!fs2.existsSync('www/data/badges/'+m.id+'.js')).map(m=>m.id);
  ok(missing.length===0, `badge embossed images 277 present (missing ${missing.join(',')})`);
  ok(html.includes('data-badge-src') && html.includes('IntersectionObserver') && html.includes("loading=\"lazy\"") && !html.includes('<img class="badge-img" src='), 'badge images lazy: data-src + observer, no eager src'); }

// menstrual default arrangement ids are all in the 293 library
const modeMatch = html.match(/key:'menstrual'[\s\S]*?items:\[([^\]]*)\]/);
const defaultIds = [...modeMatch[1].matchAll(/exId:'([^']+)'/g)].map(m => m[1]);
ok(defaultIds.length >= 6 && defaultIds.every(id => menIds.includes(id)), `menstrual default arrangement in 293 (${defaultIds.join(',')})`);

// iron rules
ok(html.includes('-webkit-user-select: none') && html.includes("'selectstart', 'contextmenu'"), 'long-press no-select guard present');
ok(!/身体数据|训练分享图|shareCard|bodyData/.test(html), 'no body-data module / share image');
const engine = read('www/js/muscle50-engine.js');
ok(engine.includes('vec3(0.95,0.11,0.14)') && engine.includes('vec3(0.96,0.72,0.06)') && engine.includes('vec3(0.12,0.72,0.34)'), 'engine fatigue palette red/yellow/green');
ok(engine.includes('uMode>3.5') && engine.includes('it.pct'), 'engine exercise 10-tier pct colours');
ok(html.includes('疲劳') && html.includes('动作库') && html.includes('modelResetBtn') && html.includes('openModelExercise'), 'unified model page modes');
ok(html.includes('exCatSharePct') && html.includes('exTotalSharePct') && html.includes('lib-pct-main'), 'library dual percent sorting');
ok(html.includes('stopStagePlayer') && html.includes('forceContextLoss') && html.includes('webglcontextlost'), 'webgl context leak fixes');
ok(!html.includes('page-bodymodel') && !html.includes('recCanvas'), 'single model canvas, recovery renamed');
ok(html.includes('side: 0'), 'left/right merged side:0 colouring');
ok(html.includes('badge-wall') && html.includes('已获得 · 置顶展示') && html.includes('badgeUi.wallExpanded'), 'badge trophy wall pinned, recent 12 expandable');
ok(html.includes("badgeUi = { filter: 'all', query: '', open: {}, wallExpanded: false }"), 'badge categories collapsed by default on entry');
ok(html.includes('快达成了') && html.includes('data-badge-filter') && html.includes('badgeSearch'), 'badge near-achieved strip + search/filter');
ok(html.includes('openBadgeDetail') && html.includes('data-badge-detail'), 'badge detail modal on tap');
ok(ms.every(m => typeof m.ratio === 'number' && m.ratio >= 0 && m.ratio <= 1 && m.badgeGroup), 'badge ratio/group enriched for sorting');
ok(html.includes("state.calBadgesExpanded ? badgeGridHtml(milestones) : ''"), 'calendar badges not rendered while collapsed');

ok(html.includes('badge-wall-title') && html.includes('bw-group') && !html.includes('overflow-wrap:anywhere') && !html.includes('overflow-wrap: anywhere'), 'v2.0.1 badge wall no orphan wrap, no anywhere squeeze');
ok(html.includes('modelMiniLibBtn') && html.includes('updateModelMiniLib') && html.includes('miniLibOpen: false') && html.includes('targetOpen: false'), 'v2.0.1 mini library + target shares collapsed by default');
ok(html.includes('model-two-col') && html.includes('model-share-item') && html.includes('model-mini-item'), 'v2.0.1 exercise mode two-column lists');
ok(!html.includes('全部目标合计 ${exTotalSharePct(ex)}% · 共'), 'v2.0.1 exercise info strip removed');
ok(html.includes('.lib-item .lib-pcts{position:absolute;right:34px;bottom:10px;}') && html.includes('.lib-pct-main{font-size:13px;font-weight:900;color:#dc2626'), 'v2.0.1 library pct bottom-right smaller red-left');
ok(html.includes('modelStatusPill') && html.includes('txt = `${ex.name}发力`') && !html.includes("女模' : '男模'} · ${modeLabel}") && html.includes('width:34px;height:34px;border-radius:50%') && html.includes('width:42px;min-height:42px'), 'model controls match upgraded layout, status pill name only no sex/mode prefix');
ok(html.includes('modelHomePanY') && html.includes('-m.height * 0.075') && html.includes('modelEnterExBtn') && html.includes('enterEx: false'), 'model lowered head visible + enter-exercise button below reset');
ok(html.includes('点击进入 ›') && html.indexOf('id="detailAntiError"') < html.indexOf('id="detailTags"') && html.includes('.detail-muscles-blank .metric-value{min-height:0;}'), 'detail metrics compact, muscles click-to-enter, precise-improve last');

ok(html.includes('sortByTotalShare') && html.includes("sortByCatShare(g.items.sort((a, b) => topScore(b) - topScore(a)).slice(0, 12), 'base', g.key)"), 'v2.0.2 all library categories show pct sorted high-low');

ok(html.includes("data-model-cat") && html.includes("'细分肌群'") && html.includes('data-model-region-filter') && html.includes('data-model-group-filter') && html.includes("exCat: 'all'"), 'all five modes filter all/region/group with second-row options');
ok(html.includes('selectModelCat') && html.includes('selectModelRegionFilter') && html.includes('selectModelGroupFilter') && !html.includes('data-model-group="'), 'unified model filter, no old group-only row');
ok(html.includes('drawerOpen: false') && html.includes("expand.classList.add('model-expand-sm')"), 'model catalog collapsed by default with small expand button in all modes');
ok((html.match(/model-two-col model-share-grid/g) || []).length >= 3, 'fatigue/anatomy/exercise catalogs all two-column small cards');
ok(!html.includes('<strong>疲劳恢复</strong>') && html.includes('model-fatigue-remain') && html.includes('fatigueRecoveryHours(pct, r.key)') && html.includes('已恢复'), 'fatigue info strip removed, catalog pct + remaining recovery');

console.log(failures ? `\n${failures} FAILURES` : '\nALL PASS');
process.exit(failures ? 1 : 0);

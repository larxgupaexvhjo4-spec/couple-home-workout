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
const classify = segment('    const MUSCLE50', '    /* ===== v1.9.6: 50 肌群疲劳度');
const fatigueHead = segment('    const FATIGUE_FULL', '    function fatigueIntensity');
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
  ';Object.assign(globalThis,{PRO_GROUPS,BASE_GROUPS,FATIGUE_BASE_H,REGION_BY_KEY,proGroupsOf,baseGroupsOf,exFatigueShares,getLibraryGroups,libMethodsFor,sanitizePeriodDays,isPeriodDay,togglePeriodDay,getTodayRecommendation,getWeekPlan,computeMilestones});', sandbox);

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

// badges: 36 total, new four unlock with covering history
const coverList = [];
for (const [bk] of sandbox.BASE_GROUPS) {
  const ex = EXS.find(e => sandbox.baseGroupsOf(e).size === 1 && sandbox.baseGroupsOf(e).has(bk)) || EXS.find(e => sandbox.baseGroupsOf(e).has(bk));
  coverList.push({ exId: ex.id, sets: 30, cat: ex.cat });
}
sandbox.aggregateExerciseSets = () => ({ list: coverList, totalSets: 30 * coverList.length });
sandbox.state.checkins.liu = Array.from({ length: 50 }, () => ({ dateStr: todayKey + ' 10:00', mode: 'posture' }));
const ms = sandbox.computeMilestones({ ...liuUser, categories: { chest: {}, back: {}, legs: {}, glutes: {}, shoulders: {}, arms: {}, core: {}, cardio: {}, mobility: {} } });
ok(ms.length === 36, `badges total 36 (${ms.length})`);
ok(new Set(ms.map(m => m.id)).size === 36, 'badge ids unique');
for (const id of ['checkin_25', 'checkin_50', 'cats12_all', 'weak_catchup']) {
  const m = ms.find(x => x.id === id);
  ok(!!m && m.unlocked, `badge ${id} present and unlocks (${m && m.progress})`);
}

// menstrual default arrangement ids are all in the 293 library
const modeMatch = html.match(/key:'menstrual'[\s\S]*?items:\[([^\]]*)\]/);
const defaultIds = [...modeMatch[1].matchAll(/exId:'([^']+)'/g)].map(m => m[1]);
ok(defaultIds.length >= 6 && defaultIds.every(id => menIds.includes(id)), `menstrual default arrangement in 293 (${defaultIds.join(',')})`);

// iron rules
ok(html.includes('-webkit-user-select: none') && html.includes("'selectstart', 'contextmenu'"), 'long-press no-select guard present');
ok(!/身体数据|训练分享图|shareCard|bodyData/.test(html), 'no body-data module / share image');
const engine = read('www/js/muscle50-engine.js');
ok(engine.includes('vec3(0.86,0.15,0.15)') && engine.includes('vec3(0.96,0.62,0.04)') && engine.includes('vec3(0.20,0.78,0.36)'), 'engine fatigue palette red/yellow/green');
ok(html.includes('side: 0'), 'left/right merged side:0 colouring');

console.log(failures ? `\n${failures} FAILURES` : '\nALL PASS');
process.exit(failures ? 1 : 0);

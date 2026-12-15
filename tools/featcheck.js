// One cheap pre-push check: run appState for every person on a real backup, with a feature OFF and ON.
// node tools/featcheck.js <backup.json> [featureKey]   → prints «ok» lines, or the error that would break the app.
const fs = require('fs'), [, , backup, key] = process.argv;
const code = fs.readFileSync(__dirname + '/../bot/farm_reminder_bot.gs', 'utf8'), st0 = JSON.parse(fs.readFileSync(backup, 'utf8'));
const G = { Utilities: { formatDate: d => new Date(d.getTime() + 2 * 3600e3).toISOString().slice(0, 10) }, Session: { getScriptTimeZone: () => 'Europe/Kiev' },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty: () => {}, getProperties: () => ({}) }) }, Logger: { log: () => {} } };
const B = new Function(...Object.keys(G), code + ';return {appState,FEATURES};')(...Object.values(G));
const modes = key ? [['off', ''], ['on', '2000-01-01']] : [['now', null]];
for (const [m, on] of modes) {
  if (on !== null) B.FEATURES[key].on = on;
  for (const id of Object.keys(st0.people)) {
    try { const a = B.appState(JSON.parse(JSON.stringify(st0)), id); JSON.stringify(a); console.log('ok', m, id); }
    catch (e) { console.log('FAIL', m, id, e.stack.split('\n').slice(0, 3).join(' | ')); process.exitCode = 1; }
  }
}

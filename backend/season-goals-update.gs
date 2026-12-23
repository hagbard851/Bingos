// Bingos v2.2: replace the existing doPost function (through the end of Code.gs)
// with this complete block. Keep all the existing shift functions above it.
// Goals live in a separate tab in the original spreadsheet, not in Shifts.
const GOAL_TAB = 'Season goals';
const GOAL_HEADERS = ['Season start year', 'Bingo target', 'Swim shift target'];

function goalSheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('The spreadsheet is not initialized.');
  const book = SpreadsheetApp.openById(id);
  let sh = book.getSheetByName(GOAL_TAB);
  if (!sh) sh = book.insertSheet(GOAL_TAB);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, 3).setValues([GOAL_HEADERS]);
    sh.setFrozenRows(1);
  } else {
    const headers = sh.getRange(1, 1, 1, 3).getDisplayValues()[0];
    if (!GOAL_HEADERS.every((h,i) => headers[i] === h))
      throw new Error('Unexpected Season goals headers. No goals were changed.');
  }
  return sh;
}

function goalLocked_(work) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const result = work(goalSheet_());
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

function validSeason_(y) {
  return Number.isInteger(y) && y >= 1900 && y <= 9995;
}

function validTarget_(n) {
  return n === null || (Number.isInteger(n) && n >= 1 && n <= 100000);
}

function goalRows_(sh) {
  if (sh.getLastRow() < 2) return [];
  const values = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues();
  const seen = new Set();
  return values.flatMap((r,i) => {
    if (r.every(v => v === '')) return [];
    const season = Number(r[0]);
    const bingo = r[1] === '' ? null : Number(r[1]);
    const swim = r[2] === '' ? null : Number(r[2]);
    if (!validSeason_(season) || !validTarget_(bingo) || !validTarget_(swim) || seen.has(season))
      throw new Error('Invalid or duplicate season goal row: ' + (i + 2));
    seen.add(season);
    return [{row:i+2,season,bingo,swim}];
  });
}

function goalList_(sh) {
  return goalRows_(sh).map(({season,bingo,swim}) => ({season,bingo,swim}));
}

function listGoals_() {
  return goalLocked_(goalList_);
}

function saveGoals_(arg) {
  if (!arg || !validSeason_(arg.season) || !validTarget_(arg.bingo) || !validTarget_(arg.swim))
    throw new Error('Enter a valid season and positive whole-number targets, or leave targets blank.');
  return goalLocked_(sh => {
    const found = goalRows_(sh).find(g => g.season === arg.season);
    const row = found ? found.row : Math.max(2, sh.getLastRow() + 1);
    if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), row - sh.getMaxRows());
    sh.getRange(row, 1, 1, 3).setNumberFormat('0')
      .setValues([[arg.season, arg.bingo === null ? '' : arg.bingo, arg.swim === null ? '' : arg.swim]]);
    return goalList_(sh);
  });
}

// Same authenticated API; existing shift functions are unchanged.
function doPost(e) {
  let out;
  try {
    const q = JSON.parse(e.postData.contents);
    const expected = PropertiesService.getScriptProperties().getProperty('FAMILY_KEY');
    if (!expected || typeof q.key !== 'string' || q.key !== expected)
      throw new Error('Unauthorized');
    const allowed = {
      listShifts: listShifts_,
      saveShifts: saveShifts_,
      removeShifts: removeShifts_,
      listGoals: listGoals_,
      saveGoals: saveGoals_
    };
    if (!Object.prototype.hasOwnProperty.call(allowed, q.fn))
      throw new Error('Unknown request');
    out = {ok:true,list:allowed[q.fn](q.arg)};
  } catch (err) {
    out = {ok:false,error:String(err && err.message || err)};
  }
  return ContentService.createTextOutput(JSON.stringify(out))
    .setMimeType(ContentService.MimeType.JSON);
}

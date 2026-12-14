/**
 * Backend for the Interdisciplinary CEP portal (GitHub Pages copy).
 * Storage: the Google Sheet this script is bound to. Tabs "data" and "people" are created automatically.
 *
 * 1. Change the two access codes below before deploying, and share them only with faculty.
 * 2. Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone → Deploy.
 * 3. Copy the web-app URL (ending in /exec) into config.js → API.
 */
const COORD_CODE  = 'CHANGE-ME-coordinator';
const MENTOR_CODE = 'CHANGE-ME-mentor';

const COLS = ['interest', 'alloc', 'work', 'reviews', 'nbt', 'nbl', 'nbs'];
const MAX_JSON = 48000;

function sheet_(name, header) {
  const ss = SpreadsheetApp.getActive();
  let s = ss.getSheetByName(name);
  if (!s) { s = ss.insertSheet(name); s.appendRow(header); s.setFrozenRows(1); }
  return s;
}
const dataSheet_   = () => sheet_('data',   ['path', 'json', 'updated']);
const peopleSheet_ = () => sheet_('people', ['uid', 'name', 'role', 'pinhash', 'created']);
const out_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const hash_ = s => Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s));
const safe_ = s => { s = String(s || ''); return /^[=+\-@]/.test(s) ? "'" + s : s; };

function findRow_(s, key) {
  const n = s.getLastRow(); if (n < 2) return 0;
  const v = s.getRange(2, 1, n - 1, 1).getValues();
  for (let i = 0; i < v.length; i++) if (String(v[i][0]) === key) return i + 2;
  return 0;
}

function doGet(e) {
  try {
    const cols = {}; COLS.forEach(c => cols[c] = []);
    const d = dataSheet_(), n = d.getLastRow();
    if (n > 1) d.getRange(2, 1, n - 1, 2).getValues().forEach(r => {
      const p = String(r[0]).split('/');
      if (p.length === 2 && cols[p[0]]) { try { cols[p[0]].push({ id: p[1], data: JSON.parse(r[1]) }); } catch (x) {} }
    });
    const ps = peopleSheet_(), m = ps.getLastRow();
    const people = m > 1 ? ps.getRange(2, 1, m - 1, 3).getValues().map(r => ({ id: String(r[0]), name: String(r[1]), role: String(r[2]) })) : [];
    return out_({ ok: true, cols: cols, people: people, t: Date.now() });
  } catch (err) { return out_({ ok: false, error: String(err) }); }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return out_(handle_(JSON.parse(e.postData.contents))); }
  catch (err) { return out_({ ok: false, error: String(err.message || err) }); }
  finally { lock.releaseLock(); }
}

function handle_(b) {
  if (!/^u_[0-9a-f]{16}$/.test(b.uid || '')) return { ok: false, error: 'Bad user id.' };
  if (!/^\d{4,8}$/.test(b.pin || '')) return { ok: false, error: 'Bad PIN.' };
  const ps = peopleSheet_();

  if (b.op === 'signin') {
    const name = String(b.name || '').trim().slice(0, 60), role = b.role;
    if (name.length < 2) return { ok: false, error: 'Enter your name.' };
    if (['student', 'mentor', 'coordinator'].indexOf(role) < 0) return { ok: false, error: 'Bad role.' };
    if (role === 'coordinator' && b.code !== COORD_CODE) return { ok: false, error: 'Wrong coordinator access code.' };
    if (role === 'mentor' && b.code !== MENTOR_CODE) return { ok: false, error: 'Wrong mentor access code.' };
    const ph = hash_(b.pin + '|' + b.uid), r = findRow_(ps, b.uid);
    if (r) {
      if (ps.getRange(r, 4).getValue() !== ph) return { ok: false, error: 'Wrong PIN for this email. Ask the coordinator to reset it.' };
      ps.getRange(r, 2, 1, 2).setValues([[safe_(name), role]]);
    } else ps.appendRow([b.uid, safe_(name), role, ph, new Date()]);
    return { ok: true, role: role };
  }

  const r = findRow_(ps, b.uid);
  if (!r) return { ok: false, error: 'Please sign in again.' };
  const row = ps.getRange(r, 1, 1, 4).getValues()[0];
  if (row[3] !== hash_(b.pin + '|' + b.uid)) return { ok: false, error: 'Please sign in again.' };
  const role = String(row[2]);

  const p = String(b.path || '').split('/');
  if (p.length !== 2 || COLS.indexOf(p[0]) < 0 || !p[1]) return { ok: false, error: 'Bad path.' };
  if (p[0] === 'alloc' && role !== 'coordinator') return { ok: false, error: 'Only the coordinator can allocate.' };
  if (p[0] !== 'alloc' && p[1] !== b.uid && role !== 'coordinator') return { ok: false, error: 'You can only change your own entries.' };
  if (p[0] === 'reviews' && role === 'student') return { ok: false, error: 'Only mentors can review.' };

  const d = dataSheet_(), key = p.join('/'), dr = findRow_(d, key);
  if (b.op === 'set') {
    const j = JSON.stringify(b.data || {});
    if (j.length > MAX_JSON) return { ok: false, error: 'Entry too large.' };
    if (dr) d.getRange(dr, 2, 1, 2).setValues([[j, new Date()]]);
    else d.appendRow([key, j, new Date()]);
    return { ok: true };
  }
  if (b.op === 'delete') { if (dr) d.deleteRow(dr); return { ok: true }; }
  return { ok: false, error: 'Unknown operation.' };
}

/** Coordinator helper: run from the editor to reset a user's PIN (they choose a new one at next sign-in). */
function resetPin(email) {
  const ps = peopleSheet_(), uid = uidOf_(email), r = findRow_(ps, uid);
  if (r) ps.deleteRow(r);
  Logger.log(r ? 'Reset ' + email : 'Not found: ' + email);
}
function uidOf_(email) {
  let h1 = 0x811c9dc5, h2 = 0x1b873593; const s = String(email).trim().toLowerCase();
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 2246822507); }
  return 'u_' + (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

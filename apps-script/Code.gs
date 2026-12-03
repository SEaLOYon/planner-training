/**
 * Planner Training — Google Sheet backend
 * Paste this whole file into Extensions > Apps Script of your training Google Sheet.
 * 1) Run setup() once (it creates the tabs).
 * 2) Deploy > New deployment > Web app: Execute as "Me", Who has access "Anyone".
 * 3) Copy the Web app URL into config.js of the website.
 *
 * Tabs it uses:
 *   Users     Username | Full name | Role (trainer/trainee) | Password | Active (yes/no)
 *   Results   readable summary per trainee, refreshed on every save
 *   Progress, Marks, Settings, Sessions   used by the website, do not edit by hand
 */
const SS = SpreadsheetApp.getActive();
const SESSION_DAYS = 30;

function setup() {
  ensure_('Users', ['Username', 'Full name', 'Role', 'Password', 'Active']);
  ensure_('Results', ['Username', 'Full name', 'Map machines', 'Map connections', 'Map verified', 'Exam 2 correct', 'Exam 2 %', 'Exam 3 machines answered', 'Last saved']);
  ensure_('Progress', ['Username', 'Data', 'Updated']);
  ensure_('Marks', ['Username', 'Data', 'Updated']);
  ensure_('Settings', ['Key', 'Data', 'Updated']);
  ensure_('Sessions', ['Token', 'Username', 'Expires']);
  const u = SS.getSheetByName('Users');
  if (u.getLastRow() < 2) u.appendRow(['trainer', 'Your name', 'trainer', 'change-me-now', 'yes']);
  ['Progress', 'Marks', 'Settings', 'Sessions'].forEach(n => SS.getSheetByName(n).hideSheet());
}

function ensure_(name, header) {
  let s = SS.getSheetByName(name);
  if (!s) s = SS.insertSheet(name);
  if (s.getLastRow() === 0) { s.appendRow(header); s.setFrozenRows(1); s.getRange(1, 1, 1, header.length).setFontWeight('bold'); }
  return s;
}

function values_(name) { return SS.getSheetByName(name).getDataRange().getValues(); }
function findRow_(name, key) {
  const v = values_(name);
  for (let i = 1; i < v.length; i++) if (String(v[i][0]) === String(key)) return i + 1;
  return 0;
}
function put_(name, key, data) {
  const s = SS.getSheetByName(name), r = findRow_(name, key), row = [key, JSON.stringify(data), new Date()];
  if (r) s.getRange(r, 1, 1, 3).setValues([row]); else s.appendRow(row);
}
function get_(name, key) {
  const r = findRow_(name, key);
  if (!r) return null;
  try { return JSON.parse(SS.getSheetByName(name).getRange(r, 2).getValue()); } catch (e) { return null; }
}

function users_() {
  return values_('Users').slice(1)
    .filter(r => String(r[0]).trim() && String(r[4]).trim().toLowerCase() !== 'no')
    .map(r => ({
      username: String(r[0]).trim(),
      name: String(r[1] || r[0]).trim(),
      role: String(r[2]).trim().toLowerCase() === 'trainer' ? 'trainer' : 'trainee',
      password: String(r[3])
    }));
}
function user_(username) {
  const u = String(username || '').trim().toLowerCase();
  return users_().find(x => x.username.toLowerCase() === u) || null;
}
function pub_(u) { return { username: u.username, name: u.name, role: u.role }; }

function session_(token) {
  if (!token) return null;
  const v = values_('Sessions');
  for (let i = 1; i < v.length; i++) {
    if (v[i][0] === token) {
      if (new Date(v[i][2]) < new Date()) return null;
      return user_(v[i][1]);
    }
  }
  return null;
}

function doGet() { return out_({ ok: true, msg: 'Planner training API is running' }); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return out_(handle_(JSON.parse(e.postData.contents))); }
  catch (err) { return out_({ error: String(err && err.message || err) }); }
  finally { lock.releaseLock(); }
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function handle_(b) {
  if (b.action === 'login') {
    const u = user_(b.username);
    if (!u || u.password !== String(b.password)) return { error: 'Wrong username or password' };
    const token = Utilities.getUuid();
    SS.getSheetByName('Sessions').appendRow([token, u.username, new Date(Date.now() + SESSION_DAYS * 864e5)]);
    return { token: token, user: pub_(u) };
  }
  const me = session_(b.token);
  if (!me) return { error: 'auth' };
  const trainer = me.role === 'trainer';
  const target = trainer && b.target ? String(b.target) : me.username;

  switch (b.action) {
    case 'me': return { user: pub_(me) };
    case 'logout': {
      const r = findRow_('Sessions', b.token);
      if (r) SS.getSheetByName('Sessions').deleteRow(r);
      return { ok: true };
    }
    case 'load':
      return { progress: get_('Progress', target) || {}, marks: get_('Marks', target) || {}, keys: get_('Settings', 'keys') || {} };
    case 'people':
      if (!trainer) return { error: 'Only the trainer can do this' };
      return { people: users_().map(pub_) };
    case 'save': {
      if ((b.marks || b.keys) && !trainer) return { error: 'Only the trainer can mark or change answer keys' };
      if (b.progress) put_('Progress', target, b.progress);
      if (b.marks) put_('Marks', target, b.marks);
      if (b.keys) put_('Settings', 'keys', b.keys);
      if (b.progress || b.marks) refreshResult_(target, Number(b.total) || 0);
      return { ok: true };
    }
    case 'results': {
      if (!trainer) return { error: 'Only the trainer can do this' };
      const P = {}, K = {};
      values_('Progress').slice(1).forEach(r => { try { P[r[0]] = { data: JSON.parse(r[1]), updated: r[2] }; } catch (e) {} });
      values_('Marks').slice(1).forEach(r => { try { K[r[0]] = JSON.parse(r[1]); } catch (e) {} });
      return { progress: P, marks: K };
    }
  }
  return { error: 'Unknown action' };
}

/* One readable row per trainee in the Results tab. */
function refreshResult_(username, total) {
  const u = user_(username); if (!u || u.role === 'trainer') return;
  const d = get_('Progress', username) || {}, k = get_('Marks', username) || {};
  const map = d.map2 || { nodes: [], links: [] }, mk = k.mk || {};
  const na = Object.keys(mk).filter(id => mk[id].na).length;
  const ok = Object.keys(mk).filter(id => mk[id].ok && !mk[id].na).length;
  const scored = Math.max(0, (total || 0) - na);
  const answered = Object.keys(d.ans || {}).filter(id => String(d.ans[id]).trim()).length;
  const row = [u.username, u.name, (map.nodes || []).length, (map.links || []).length, k.ver ? 'yes' : 'no',
    ok + ' of ' + scored, scored ? Math.round(ok / scored * 100) + '%' : '', answered, new Date()];
  const s = SS.getSheetByName('Results'), r = findRow_('Results', u.username);
  if (r) s.getRange(r, 1, 1, row.length).setValues([row]); else s.appendRow(row);
}

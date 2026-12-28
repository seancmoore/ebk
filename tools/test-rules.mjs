/* Tests for firestore.rules, mostly who counts as admin and author. Node only, no packages.
 *
 *   java -Xmx512m -jar cloud-firestore-emulator-v1.20.4.jar --host 127.0.0.1 --port 8961 --rules firestore.rules
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8961 node tools/test-rules.mjs
 *
 * The jar is in ~/.cache/firebase/emulators once the Firebase CLI has run the emulator. Exits 1 if a case fails.
 * Everything happens in the made-up project demo-ebk inside the emulator: the live database is never reached. */
const HOST = process.env.FIRESTORE_EMULATOR_HOST;
if (!/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(HOST || "")) {
  console.error("Set FIRESTORE_EMULATOR_HOST to a local emulator, for example 127.0.0.1:8961");
  process.exit(2);
}
const PROJECT = "demo-ebk", ROOT = `projects/${PROJECT}/databases/(default)/documents`, API = `http://${HOST}/v1/${ROOT}`;
const OWNER = "ewGgM4D43kN5LPXvIZtDH8B9xur2", VICTIM = "victim-uid";

// ---- who is asking ----
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function person(label, uid, name) {
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, iat: now, auth_time: now, exp: now + 3600,
    sub: uid, user_id: uid, firebase: { sign_in_provider: "password", identities: {} } };
  if (name !== undefined) claims.name = name;
  return { label, uid, auth: `Bearer ${b64({ alg: "none", typ: "JWT" })}.${b64(claims)}.` };
}
const SEED = { label: "seed", auth: "Bearer owner" };            // the emulator's own bypass, no rules
const signedOut = { label: "signed out", uid: "nobody" };
const impostor = person("impostor named seanzie", "impostor-uid", "seanzie");
const player = person("ordinary user", "player-uid", "Joe");
const owners = [person("owner", OWNER, "seanzie"), person("owner, other name", OWNER, "Someone Else"), person("owner, no name", OWNER)];

// ---- talking to the emulator ----
const NOW = Symbol("server time");                               // becomes request.time, like serverTimestamp()
const value = (v) => typeof v === "string" ? { stringValue: v } : typeof v === "boolean" ? { booleanValue: v }
  : Number.isInteger(v) ? { integerValue: String(v) } : typeof v === "number" ? { doubleValue: v }
  : Array.isArray(v) ? { arrayValue: { values: v.map(value) } } : { mapValue: { fields: fields(v) } };
const fields = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== NOW).map(([k, v]) => [k, value(v)]));

async function call(who, method, url, body) {
  const headers = { "content-type": "application/json" };
  if (who.auth) headers.authorization = who.auth;
  const r = await fetch(url, { method, headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  const text = await r.text();
  if (r.ok) return "allowed";
  if (r.status === 403 && text.includes("PERMISSION_DENIED")) return "refused";
  return `error ${r.status}: ${text.replace(/\s+/g, " ").slice(0, 200)}`;   // neither: the test itself is wrong
}
const read = (who, path) => call(who, "GET", `${API}/${path}`);              // a document, or a whole collection
const commit = (who, write) => call(who, "POST", `${API}:commit`, { writes: [write] });
const remove = (who, path) => commit(who, { delete: `${ROOT}/${path}` });
const put = (who, path, data, exists) => commit(who, {
  update: { name: `${ROOT}/${path}`, fields: fields(data) },
  updateTransforms: Object.keys(data).filter((k) => data[k] === NOW).map((k) => ({ fieldPath: k, setToServerValue: "REQUEST_TIME" })),
  ...(exists === undefined ? {} : { currentDocument: { exists } }),
});

// ---- documents ----
const score = (uid) => ({ uid, sport: "nfl", game: "classic", name: "Joe", best: 7, plays: 1, sumScore: 7, updated: NOW });
const total = (uid) => ({ uid, name: "Joe", overall: 7, plays: 1, updated: NOW });
const report = (uid) => ({ targetUid: VICTIM, targetName: "Vic", reporter: uid, reporterName: "Joe", reason: "rude name", ts: NOW });
const hit = { p: "/", s: "direct", v: "abc", e: "view", t: 1 };
const post = (uid, slug, status) => ({ slug, title: "Title", body: "Body", status, authorUid: uid, authorName: "Joe", tags: ["nfl"], updatedAt: NOW });
const SEEDS = {
  [`users/${VICTIM}`]: { name: "Vic" }, "usernames/vic": { uid: VICTIM, name: "Vic", created: 1 },
  [`scores/${VICTIM}_nfl_classic`]: score(VICTIM), [`totals/${VICTIM}`]: total(VICTIM),
  "reports/r1": report(VICTIM), "hits/h1": hit,
  "posts/draft": post(OWNER, "draft", "draft"), "posts/live": post(OWNER, "live", "published"),
};
async function reset() {
  const r = await fetch(`http://${HOST}/emulator/v1/${ROOT}`, { method: "DELETE", signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`could not empty the emulator: ${r.status}`);
  for (const [path, data] of Object.entries(SEEDS)) {
    const got = await put(SEED, path, data);
    if (got !== "allowed") throw new Error(`could not seed ${path}: ${got}`);
  }
}

// ---- cases ----
let passed = 0;
const failed = [];
async function check(who, what, want, act) {
  await reset();                                                 // every case starts from the same documents
  const got = await act(who);
  if (got === want) { passed++; return; }
  failed.push(`${who.label}: ${what}: expected ${want}, got ${got}`);
}

const ADMIN_ONLY = {
  "delete someone's users doc": (w) => remove(w, `users/${VICTIM}`),
  "delete someone's usernames doc": (w) => remove(w, "usernames/vic"),
  "delete someone's scores doc": (w) => remove(w, `scores/${VICTIM}_nfl_classic`),
  "delete someone's totals doc": (w) => remove(w, `totals/${VICTIM}`),
  "read a report": (w) => read(w, "reports/r1"),
  "list reports": (w) => read(w, "reports"),
  "delete a report": (w) => remove(w, "reports/r1"),
  "read a hit": (w) => read(w, "hits/h1"),
  "list hits": (w) => read(w, "hits"),
  "read a draft post": (w) => read(w, "posts/draft"),
  "create a post": (w) => put(w, "posts/new", post(w.uid, "new", "published"), false),
  "update a post": (w) => put(w, "posts/live", post(w.uid, "live", "published"), true),
  "delete a post": (w) => remove(w, "posts/live"),
};
const OWN = {
  "write their users doc": (w) => put(w, `users/${w.uid}`, { name: "Joe", updated: 1 }),
  "claim a username": (w) => put(w, "usernames/joe", { uid: w.uid, name: "Joe", created: 1 }, false),
  "save a score": (w) => put(w, `scores/${w.uid}_nfl_classic`, score(w.uid), false),
  "save their totals": (w) => put(w, `totals/${w.uid}`, total(w.uid), false),
  "file a report": (w) => put(w, "reports/new", report(w.uid), false),
};
const PUBLIC = {
  "read a published post": (w) => read(w, "posts/live"),
  "read a username": (w) => read(w, "usernames/vic"),
  "read totals": (w) => read(w, `totals/${VICTIM}`),
  "count a page view": (w) => put(w, "hits/new", hit, false),
};
const all = async (people, cases, want) => { for (const w of people) for (const [what, act] of Object.entries(cases)) await check(w, what, want, act); };

try {
  await all([impostor, player, signedOut], ADMIN_ONLY, "refused");
  await all(owners, ADMIN_ONLY, "allowed");
  await all([player, impostor], OWN, "allowed");                 // the name itself takes nothing away
  await all([signedOut], OWN, "refused");
  await all([player, signedOut], PUBLIC, "allowed");
} catch (e) {
  console.error(`Could not run: ${e.message}${e.cause ? ` (${e.cause.code || e.cause.message})` : ""}`);
  process.exit(2);
}
for (const f of failed) console.log(`FAIL  ${f}`);
console.log(`${passed} passed, ${failed.length} failed`);
process.exitCode = failed.length ? 1 : 0;

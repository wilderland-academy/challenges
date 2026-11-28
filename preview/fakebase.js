// A stand-in for the parts of Firebase (app, auth, Firestore lite, storage) that the Parents pages use, for the families'
// preview. Everything is answered in the browser from the made-up family in sample.js; nothing is sent anywhere.
// build/build.mjs points the copied pages' Firebase imports here.
const P = window.WLPreview;
const err = (code, msg) => Object.assign(new Error(msg || code), { code });

// ---------- app and auth: a signed-in, verified parent of the made-up family ----------
export function initializeApp(config) { return { name: "preview", options: {} }; }
const user = { uid: "preview-family", email: P.family, emailVerified: true, displayName: "The Alder family", photoURL: "",
  getIdToken: async () => "preview", providerData: [] };
const auth = { currentUser: user, authStateReady: async () => {}, onAuthStateChanged: cb => onAuthStateChanged(auth, cb) };
export function getAuth() { return auth; }
export function onAuthStateChanged(a, cb) { setTimeout(() => cb(user), 0); return () => {}; }
export class GoogleAuthProvider { setCustomParameters() {} addScope() {} }
const nope = async () => { throw err("preview/not-available", "Signing in isn't part of the preview."); };
export const signInWithPopup = nope, signInWithRedirect = nope, createUserWithEmailAndPassword = nope, signInWithEmailAndPassword = nope,
  sendEmailVerification = nope, sendPasswordResetEmail = nope, sendSignInLinkToEmail = nope, signInWithEmailLink = nope;
export async function getRedirectResult() { return null; }
export function isSignInWithEmailLink() { return false; }
export async function signOut() { if (window.wlPreviewToast) window.wlPreviewToast("This is a preview, so there's nothing to sign out of."); }
export function connectAuthEmulator() {}
if (!window.wlFirebase) window.wlFirebase = { app: initializeApp(), auth, config: {} };

// ---------- Firestore lite, in memory ----------
let DOCS = null;
const docs = () => { if (!DOCS) { const d = P.data(); if (!d) throw err("unavailable", "Challenge data isn't loaded."); DOCS = d.docs; } return DOCS; };
const db = { type: "firestore" };
export function getFirestore() { return db; }
export function connectFirestoreEmulator() {}
const join = (base, segs) => [base, ...segs].filter(Boolean).join("/");
let nid = 0;
export function collection(parent, ...segs) {
  const path = join(parent && parent.path, segs);
  return { type: "collection", path, id: path.split("/").pop() };
}
export function doc(parent, ...segs) {
  let path = join(parent && parent.path, segs);
  if (parent && parent.type === "collection" && !segs.length) path = parent.path + "/pv" + Date.now().toString(36) + (++nid);
  return { type: "document", path, id: path.split("/").pop() };
}
export function collectionGroup(d, id) { return { type: "group", id }; }
export function where(field, op, value) { return { field, op, value }; }
export function query(base, ...filters) { return { type: "query", base, filters }; }
const clone = o => JSON.parse(JSON.stringify(o));
const snap = (path, data) => ({ id: path.split("/").pop(), ref: { type: "document", path, id: path.split("/").pop() }, exists: () => data !== undefined, data: () => data === undefined ? undefined : clone(data) });
const match = (x, f) => {
  const v = x[f.field];
  if (f.op === "==") return v === f.value;
  if (f.op === "array-contains") return Array.isArray(v) && v.includes(f.value);
  if (f.op === "in") return f.value.includes(v);
  throw err("preview/unsupported", "Query not supported: " + f.op);
};
export async function getDoc(ref) { const d = docs(); return snap(ref.path, d[ref.path]); }
export async function getDocs(q) {
  const d = docs(), base = q.type === "query" ? q.base : q, filters = q.type === "query" ? q.filters : [];
  let paths;
  if (base.type === "group") paths = Object.keys(d).filter(p => { const s = p.split("/"); return s.length % 2 === 0 && s[s.length - 2] === base.id; });
  else { const depth = base.path.split("/").length + 1; paths = Object.keys(d).filter(p => p.startsWith(base.path + "/") && p.split("/").length === depth); }
  const list = paths.filter(p => filters.every(f => match(d[p], f))).map(p => snap(p, d[p]));
  return { docs: list, size: list.length, empty: !list.length, forEach: fn => list.forEach(fn) };
}
// Writes stay in this browser tab, except a child's "working on" list, which the student view shares.
function wrote(path) {
  const m = /^lsBoard\/([^/]+)$/.exec(path), d = docs();
  if (m && d[path] && Array.isArray(d[path].working)) P.saveWorking(m[1], d[path].working);
}
export async function setDoc(ref, data, o) { const d = docs(); d[ref.path] = o && o.merge ? Object.assign({}, d[ref.path] || {}, clone(data)) : clone(data); wrote(ref.path); }
export async function updateDoc(ref, data) { const d = docs(); if (!d[ref.path]) throw err("not-found", "No such record."); Object.assign(d[ref.path], clone(data)); wrote(ref.path); }
export async function deleteDoc(ref) { delete docs()[ref.path]; }
export async function addDoc(col, data) { const ref = doc(col); await setDoc(ref, data); return ref; }
export function writeBatch() {
  const ops = [];
  const b = { set: (r, x, o) => { ops.push(() => setDoc(r, x, o)); return b; }, update: (r, x) => { ops.push(() => updateDoc(r, x)); return b; }, delete: r => { ops.push(() => deleteDoc(r)); return b; },
    commit: async () => { for (const f of ops) await f(); } };
  return b;
}

// ---------- storage: no uploads in the preview ----------
export function getStorage() { return {}; }
export function ref(s, p) { return { fullPath: p }; }
export const uploadBytes = nope, uploadBytesResumable = nope, getDownloadURL = nope, deleteObject = nope;
export function connectStorageEmulator() {}

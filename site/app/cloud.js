'use strict';
/* =========================================================
   Tabix — хмарна синхронізація (Firebase: вхід через Google + Firestore)

   Модель даних у Firestore:
     users/{uid}                — { bookmarks: [...], settings, rev, imgSigs: {id: sig}, wallSig }
     users/{uid}/images/{id}    — { data }  (картинка плитки, dataURL)
     users/{uid}/images/wallpaper — { data } (власне фото фону)

   Правило: виграє новіша версія (rev — час останньої зміни в мс).
   ========================================================= */

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBBQeG1_3GyhPYS5X-LVLiopLViZr-PXis',
  authDomain: 'tabix-start.firebaseapp.com',
  projectId: 'tabix-start',
  appId: '1:781686307430:web:d6b433909f0b3ce5c6cba7',
  messagingSenderId: '781686307430'
};
const TABIX_SITE = 'https://tabix.web.app';

const TabixCloud = (() => {
  if (typeof chrome === 'undefined' || !chrome.storage) {
    return { available: false, init() {}, onStatus() {}, signIn() {}, signOut() {}, localChanged() {}, warmup() {} };
  }

  /* Firebase (~560 КБ) вантажиться лише тоді, коли він справді потрібен:
     є сесія на цьому пристрої, прийшли облікові дані зі сторінки входу
     або відкрито налаштування (щоб кнопка «Увійти» спрацювала миттєво). */
  const FIREBASE_SRC = (document.currentScript && document.currentScript.dataset.firebase) || 'vendor/firebase.js';
  let FB = null, auth = null, db = null, loading = null;
  function ensureFirebase() {
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      if (window.TabixFirebase) { resolve(); return; }
      const el = document.createElement('script');
      el.src = FIREBASE_SRC; el.onload = resolve; el.onerror = reject;
      document.head.append(el);
    }).then(() => {
      FB = window.TabixFirebase;
      const app = FB.initializeApp(FIREBASE_CONFIG);
      auth = FB.getAuth(app);
      db = FB.getFirestore(app);
      FB.onAuthStateChanged(auth, onAuth);
    }).catch((e) => { loading = null; setStatus({ state: 'error', error: TabixI18n.t('cloud.loadFailed') }); throw e; });
    return loading;
  }

  let user = null;
  let unsub = null;
  let cloudRev = 0;
  let pushTimer = null;
  let pushing = false;
  let status = { state: 'signed-out', user: null, at: null, error: null };
  const listeners = new Set();
  let onRemoteApplied = () => {};

  const setStatus = (patch) => { status = { ...status, ...patch }; listeners.forEach((f) => f(status)); };
  const sig = (s) => (s ? s.length + ':' + s.slice(30, 90) + ':' + s.slice(-60) : null);
  const userDoc = () => FB.doc(db, 'users', user.uid);
  const imgDoc = (id) => FB.doc(db, 'users', user.uid, 'images', id);

  /* Фото фону для хмари: документ Firestore ≤ 1 МБ */
  async function shrinkForCloud(dataUrl) {
    if (!dataUrl || dataUrl.length < 900000) return dataUrl;
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
    for (const [w, q] of [[1920, 0.8], [1600, 0.72], [1280, 0.65]]) {
      const k = Math.min(1, w / img.naturalWidth);
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const out = c.toDataURL('image/jpeg', q);
      if (out.length < 900000) return out;
    }
    return null;
  }

  /* ---------- Відправити локальні дані в хмару ---------- */
  async function push() {
    if (!user || pushing) return;
    pushing = true;
    setStatus({ state: 'syncing' });
    try {
      const [bookmarks, settings, wallpaper, rev] = await Promise.all([
        TabixStore.loadBookmarks(), TabixStore.loadSettings(), TabixStore.loadWallpaper(), TabixStore.getRev()
      ]);
      const snap = await FB.getDoc(userDoc());
      const remote = snap.exists() ? snap.data() : {};
      const remoteSigs = remote.imgSigs || {};
      const imgSigs = {};
      for (const b of bookmarks || []) {
        if (!b.image) continue;
        const s = sig(b.image);
        imgSigs[b.id] = s;
        if (remoteSigs[b.id] !== s) await FB.setDoc(imgDoc(b.id), { data: b.image });
      }
      for (const id of Object.keys(remoteSigs)) if (!imgSigs[id]) await FB.deleteDoc(imgDoc(id)).catch(() => {});
      let wallSig = remote.wallSig || null;
      const ws = (await chrome.storage.local.get('wallSync')).wallSync || {};
      if (wallpaper && ws.localSig !== sig(wallpaper)) {
        const small = await shrinkForCloud(wallpaper);
        if (small) {
          await FB.setDoc(imgDoc('wallpaper'), { data: small });
          wallSig = sig(wallpaper);
          await chrome.storage.local.set({ wallSync: { localSig: wallSig, cloudSig: wallSig } });
        }
      } else if (wallpaper && ws.cloudSig) wallSig = ws.cloudSig;
      const meta = (bookmarks || []).map(({ image, _auto, ...m }) => m);
      await FB.setDoc(userDoc(), { bookmarks: meta, settings: settings || {}, rev, imgSigs, wallSig, updatedAt: FB.serverTimestamp() });
      cloudRev = rev;
      setStatus({ state: 'synced', at: Date.now(), error: null });
    } catch (e) {
      setStatus({ state: 'error', error: String(e && e.message || e) });
    } finally {
      pushing = false;
    }
  }
  function schedulePush(delay = 1500) { clearTimeout(pushTimer); pushTimer = setTimeout(push, delay); }

  /* ---------- Застосувати дані з хмари ---------- */
  async function applyRemote(remote) {
    setStatus({ state: 'syncing' });
    const local = (await TabixStore.loadBookmarks()) || [];
    const localById = new Map(local.map((b) => [b.id, b]));
    const list = [];
    for (const m of remote.bookmarks || []) {
      const b = { ...m, url: normalizeUrl(m.url) || '#', image: null };
      const want = (remote.imgSigs || {})[m.id];
      if (want) {
        const have = localById.get(m.id);
        if (have && have.image && sig(have.image) === want) b.image = have.image;
        else {
          const d = await FB.getDoc(imgDoc(m.id));
          if (d.exists() && isDataImage(d.data().data)) b.image = d.data().data;
        }
      }
      list.push(b);
    }
    if (remote.wallSig) {
      const ws = (await chrome.storage.local.get('wallSync')).wallSync || {};
      if (ws.cloudSig !== remote.wallSig) {
        const d = await FB.getDoc(imgDoc('wallpaper'));
        if (d.exists() && isDataImage(d.data().data)) {
          await TabixStore.saveWallpaper(d.data().data);
          await chrome.storage.local.set({ wallSync: { localSig: sig(d.data().data), cloudSig: remote.wallSig } });
        }
      }
    }
    cloudRev = remote.rev;
    await TabixStore.saveBookmarks(list, remote.rev);
    if (remote.settings) await TabixStore.saveSettings(remote.settings, remote.rev);
    setStatus({ state: 'synced', at: Date.now(), error: null });
    onRemoteApplied();
  }

  /* ---------- Початок сесії ---------- */
  async function startSync() {
    const linked = (await chrome.storage.local.get('cloudUid')).cloudUid;
    const firstOnThisDevice = linked !== user.uid;
    const snap = await FB.getDoc(userDoc());
    const localRev = await TabixStore.getRev();
    if (snap.exists() && (firstOnThisDevice || snap.data().rev > localRev)) await applyRemote(snap.data());
    else if (!snap.exists() || localRev > snap.data().rev) await push();
    else { cloudRev = snap.data().rev; setStatus({ state: 'synced', at: Date.now() }); }
    await chrome.storage.local.set({ cloudUid: user.uid });

    unsub = FB.onSnapshot(userDoc(), async (d) => {
      if (!d.exists() || d.metadata.hasPendingWrites) return;
      const r = d.data();
      if (r.rev > (await TabixStore.getRev())) applyRemote(r);
      else cloudRev = Math.max(cloudRev, r.rev || 0);
    }, (e) => setStatus({ state: 'error', error: String(e.message || e) }));
  }

  async function onAuth(u) {
    if (unsub) { unsub(); unsub = null; }
    user = u;
    if (!u) { setStatus({ state: 'signed-out', user: null }); return; }
    setStatus({ state: 'syncing', user: { email: u.email, name: u.displayName, photo: u.photoURL } });
    try { await startSync(); } catch (e) { setStatus({ state: 'error', error: String(e.message || e) }); }
  }

  /* Облікові дані, які сторінка входу на tabix.web.app передала через фоновий скрипт */
  async function consumePendingCredential() {
    const { pendingCred } = await chrome.storage.local.get('pendingCred');
    if (!pendingCred) return;
    await chrome.storage.local.remove('pendingCred');
    if (Date.now() - pendingCred.t > 5 * 60 * 1000) return;
    try {
      await ensureFirebase();
      setStatus({ state: 'syncing' });
      const cred = FB.GoogleAuthProvider.credential(pendingCred.idToken || null, pendingCred.accessToken || null);
      await FB.signInWithCredential(auth, cred);
    } catch (e) {
      setStatus({ state: 'error', error: TabixI18n.t('cloud.signInFailed', { code: e.code || e.message }) });
    }
  }

  return {
    available: true,
    async init({ onApplied } = {}) {
      if (onApplied) onRemoteApplied = onApplied;
      chrome.storage.onChanged.addListener((ch, area) => {
        if (area === 'local' && ch.pendingCred && ch.pendingCred.newValue) consumePendingCredential();
      });
      const { cloudUid, pendingCred } = await chrome.storage.local.get(['cloudUid', 'pendingCred']);
      if (pendingCred) consumePendingCredential();
      else if (cloudUid) ensureFirebase().catch(() => {});
    },
    warmup() { ensureFirebase().catch(() => {}); },
    onStatus(fn) { listeners.add(fn); fn(status); },
    signIn() {
      if (window.TABIX_WEB) {
        if (!FB) { // ще не завантажено — вантажимо й просимо натиснути ще раз (popup потребує кліку)
          setStatus({ state: 'signed-out', error: TabixI18n.t('cloud.retry') });
          ensureFirebase().then(() => setStatus({ error: null })).catch(() => {});
          return;
        }
        const p = new FB.GoogleAuthProvider();
        p.setCustomParameters({ prompt: 'select_account' });
        FB.signInWithPopup(auth, p).catch((e) => {
          if (e.code !== 'auth/popup-closed-by-user') setStatus({ state: 'error', error: TabixI18n.t('cloud.signInFailed', { code: e.code || e.message }) });
        });
        return;
      }
      chrome.tabs.create({ url: `${TABIX_SITE}/auth?ext=${chrome.runtime.id}&lang=${TabixI18n.lang}` });
    },
    async signOut() {
      if (FB) await FB.signOut(auth);
      await chrome.storage.local.remove('cloudUid');
    },
    /* Викликати після будь-якої локальної зміни */
    async localChanged() {
      if (!user) return;
      if ((await TabixStore.getRev()) > cloudRev) schedulePush();
    }
  };
})();

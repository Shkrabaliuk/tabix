'use strict';
const FB = window.TabixFirebaseWeb;
const app = FB.initializeApp({
  apiKey: 'AIzaSyBBQeG1_3GyhPYS5X-LVLiopLViZr-PXis',
  authDomain: 'tabix-start.firebaseapp.com',
  projectId: 'tabix-start',
  appId: '1:781686307430:web:d6b433909f0b3ce5c6cba7',
  messagingSenderId: '781686307430'
});
const auth = FB.getAuth(app);
// Облікові дані передаються лише в розширення Tabix (ID сталий, див. ADR 0003),
// а не в будь-яке розширення, чий ID підставили в адресу.
// Chrome Web Store (той самий ID, що й у ручній версії) і Microsoft Edge Add-ons
const TABIX_EXTENSION_IDS = ['pjifdnifhfhiipfcajbpahmlncbncalc', 'kfcibabjpjkilojbimfcceicgdjcgphl'];
const requested = new URLSearchParams(location.search).get('ext');
const extId = TABIX_EXTENSION_IDS.includes(requested) ? requested : null;
const $ = (s) => document.querySelector(s);

// Мова сторінки: з адреси (?lang=, її передає розширення) або з браузера
const T = {
  uk: {
    title: 'Вхід у Tabix', lead: 'Увійдіть через Google, щоб ваші плитки, їхні картинки й шпалери синхронізувалися між усіма пристроями.',
    signIn: 'Увійти через Google', meta: "Tabix бачить лише ваше ім'я, email і фото профілю", done: 'Готово',
    doneText: 'Tabix підключено до вашого акаунта. Ця вкладка зараз закриється.', signedAs: 'Ви увійшли як {who}.',
    extFailed: 'Не вдалося передати вхід у розширення Tabix. Переконайтеся, що розширення встановлене й увімкнене, і спробуйте ще раз з налаштувань Tabix.',
    popupBlocked: 'Браузер заблокував вікно входу. Дозвольте спливаючі вікна для tabix.web.app і натисніть ще раз.', error: 'Помилка входу: {code}'
  },
  en: {
    title: 'Sign in to Tabix', lead: 'Sign in with Google to sync your tiles, their images and wallpaper across all your devices.',
    signIn: 'Sign in with Google', meta: 'Tabix only sees your name, email and profile photo', done: 'Done',
    doneText: 'Tabix is connected to your account. This tab will close now.', signedAs: 'Signed in as {who}.',
    extFailed: 'Couldn’t pass the sign-in to the Tabix extension. Make sure it’s installed and enabled, then try again from Tabix settings.',
    popupBlocked: 'Your browser blocked the sign-in window. Allow pop-ups for tabix.web.app and try again.', error: 'Sign-in error: {code}'
  }
};
const qLang = new URLSearchParams(location.search).get('lang');
const LANG = Object.prototype.hasOwnProperty.call(T, qLang) ? qLang : (navigator.language || '').toLowerCase().startsWith('uk') ? 'uk' : 'en';
const t = (k, v) => T[LANG][k].replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? v[x] : m));
document.documentElement.lang = LANG;
document.title = t('title');
document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
const showErr = (t) => { const e = $('#err'); e.textContent = t; e.hidden = false; };
const done = (text) => { $('#s-login').classList.remove('on'); $('#s-done').classList.add('on'); if (text) $('#done-text').textContent = text; };

function sendToExtension(idToken, accessToken) {
  return new Promise((resolve, reject) => {
    if (!extId || !window.chrome || !chrome.runtime || !chrome.runtime.sendMessage) { reject(new Error('no-ext')); return; }
    chrome.runtime.sendMessage(extId, { type: 'tabix-auth', idToken, accessToken }, (res) => {
      if (chrome.runtime.lastError || !res || !res.ok) reject(new Error('ext-failed')); else resolve();
    });
  });
}

$('#login').addEventListener('click', async () => {
  const btn = $('#login');
  btn.disabled = true; $('#err').hidden = true;
  try {
    const provider = new FB.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const result = await FB.signInWithPopup(auth, provider);
    const cred = FB.GoogleAuthProvider.credentialFromResult(result);
    if (extId) {
      await sendToExtension(cred.idToken, cred.accessToken);
      done();
    } else {
      done(t('signedAs', { who: result.user.email || result.user.displayName }));
    }
  } catch (e) {
    btn.disabled = false;
    if (e.message === 'no-ext' || e.message === 'ext-failed') showErr(t('extFailed'));
    else if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') { /* користувач закрив вікно */ }
    else if (e.code === 'auth/popup-blocked') showErr(t('popupBlocked'));
    else showErr(t('error', { code: e.code || e.message }));
  }
});

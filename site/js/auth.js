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
const TABIX_EXTENSION_IDS = ['pjifdnifhfhiipfcajbpahmlncbncalc'];
const requested = new URLSearchParams(location.search).get('ext');
const extId = TABIX_EXTENSION_IDS.includes(requested) ? requested : null;
const $ = (s) => document.querySelector(s);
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
      done('Ви увійшли як ' + (result.user.email || result.user.displayName) + '.');
    }
  } catch (e) {
    btn.disabled = false;
    if (e.message === 'no-ext' || e.message === 'ext-failed') showErr('Не вдалося передати вхід у розширення Tabix. Переконайтеся, що розширення встановлене й увімкнене, і спробуйте ще раз з налаштувань Tabix.');
    else if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') { /* користувач закрив вікно */ }
    else if (e.code === 'auth/popup-blocked') showErr('Браузер заблокував вікно входу. Дозвольте спливаючі вікна для tabix.web.app і натисніть ще раз.');
    else showErr('Помилка входу: ' + (e.code || e.message));
  }
});

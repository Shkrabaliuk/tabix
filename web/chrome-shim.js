'use strict';
/* =========================================================
   Tabix (веб-версія): заміна API розширення Chrome
   chrome.storage.sync/local → localStorage, з подією onChanged
   (і між вкладками через подію 'storage').
   ========================================================= */
(function () {
  window.TABIX_WEB = true;
  const listeners = new Set();
  const PREFIX = 'tabix:';

  function area(name) {
    const key = (k) => PREFIX + name + ':' + k;
    const read = (k) => { const v = localStorage.getItem(key(k)); return v === null ? undefined : JSON.parse(v); };
    const allKeys = () => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX + name + ':')).map((k) => k.slice((PREFIX + name + ':').length));
    const emit = (changes) => { if (Object.keys(changes).length) listeners.forEach((fn) => fn(changes, name)); };
    return {
      async get(keys) {
        const out = {};
        const list = keys == null ? allKeys() : typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys);
        for (const k of list) { const v = read(k); if (v !== undefined) out[k] = v; }
        return out;
      },
      async set(obj) {
        const changes = {};
        for (const [k, v] of Object.entries(obj)) {
          const old = read(k);
          try { localStorage.setItem(key(k), JSON.stringify(v)); }
          catch (e) { throw new Error('quota'); /* текст помилки показує інтерфейс через переклади */ }
          changes[k] = { oldValue: old, newValue: v };
        }
        emit(changes);
      },
      async remove(keys) {
        const changes = {};
        for (const k of (Array.isArray(keys) ? keys : [keys])) {
          const old = read(k);
          localStorage.removeItem(key(k));
          if (old !== undefined) changes[k] = { oldValue: old };
        }
        emit(changes);
      }
    };
  }

  window.chrome = {
    storage: {
      sync: area('sync'),
      local: area('local'),
      onChanged: { addListener: (fn) => listeners.add(fn) }
    },
    tabs: { create: ({ url }) => window.open(url, '_blank', 'noopener') }
  };

  // зміни з інших вкладок цього ж браузера
  window.addEventListener('storage', (e) => {
    if (!e.key || !e.key.startsWith(PREFIX)) return;
    const [, name, ...rest] = e.key.split(':');
    const k = rest.join(':');
    const changes = { [k]: { oldValue: e.oldValue && JSON.parse(e.oldValue), newValue: e.newValue && JSON.parse(e.newValue) } };
    listeners.forEach((fn) => fn(changes, name));
  });
})();

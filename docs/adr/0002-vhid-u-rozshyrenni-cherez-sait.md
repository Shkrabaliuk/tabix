# 0002. Вхід у розширення — через сторінку tabix.web.app/auth

**Статус:** прийнято, 01.12.2026

## Контекст
Розширення Manifest V3 не вміє `signInWithPopup` Firebase. Стандартний шлях — `chrome.identity.launchWebAuthFlow` — вимагає OAuth-клієнта з redirect URI розширення в Google Cloud Console (ручне налаштування).

## Варіанти
- `chrome.identity` + власний OAuth-клієнт.
- Сторінка входу на сайті: вона входить через popup і передає облікові дані Google у розширення (`externally_connectable`, лише з `https://tabix.web.app`).

## Рішення
Другий варіант. Фоновий скрипт кладе облікові дані в `chrome.storage.local.pendingCred`, нова вкладка виконує `signInWithCredential` і видаляє їх.

## Наслідки
- Нічого не треба налаштовувати в Google Cloud Console.
- Вхід залежить від доступності сайту; облікові дані живуть ≤ 5 хв.
- ID розширення має бути сталим (див. 0003).

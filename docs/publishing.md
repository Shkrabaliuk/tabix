# Публікація Tabix у магазинах розширень

Станом на 2 грудня 2026 року. Вимоги магазинів змінюються, тож перед подачею звіряйтеся з посиланнями в кінці.

## Куди можна подати

| Магазин | Підходить? | Вартість | Хто ще ставить звідти | Що потрібно |
|---|---|---|---|---|
| **Chrome Web Store** | Так, без змін у коді | Одноразовий внесок 5 $ | Brave, Vivaldi, Arc та інші браузери на Chromium | Акаунт Google, картка для оплати |
| **Microsoft Edge Add-ons** | Так, без змін у коді | Безкоштовно | Edge | Акаунт Microsoft (можна через GitHub) |
| **Opera Add-ons** | Ні | — | — | Opera не дозволяє розширенням замінювати нову вкладку, тож для Opera лишається вебверсія |
| **Firefox (AMO)** | Після окремої збірки | Безкоштовно | Firefox | Див. розділ «Firefox» нижче: потрібні зміни в маніфесті й інший спосіб входу |
| **Safari (App Store)** | Після окремої збірки | 99 $ на рік (Apple Developer Program) | Safari на Mac, iPhone, iPad | Mac з Xcode; розширення загортається в застосунок |

**Порядок:** спершу Chrome Web Store (найбільше користувачів, з нього ставлять ще кілька браузерів), одночасно Edge. Firefox і Safari потім, окремими задачами.

## Стан подачі

| Магазин | Подано | ID | Статус |
|---|---|---|---|
| Chrome Web Store | 03.12.2026, версія 1.0.0 | `pjifdnifhfhiipfcajbpahmlncbncalc` | На перевірці |
| Microsoft Edge Add-ons | 03.12.2026, версія 1.0.0 | `kfcibabjpjkilojbimfcceicgdjcgphl` (Store ID `0RDCKCDF6KTS`) | Опубліковано 03.12.2026: https://microsoftedge.microsoft.com/addons/detail/kfcibabjpjkilojbimfcceicgdjcgphl |

## 1. Підготовка (один раз)

1. **Приватний ключ розширення.** Файл `tabix-key.pem` визначає ID `pjifdnifhfhiipfcajbpahmlncbncalc`, від якого залежать вхід через сайт і Chrome Sync. Збережіть його в менеджері паролів як вкладення. У репозиторій його не кладемо.
2. **Архіви.** У терміналі в папці проєкту:
   ```
   python3 scripts/pack-store.py --key ~/шлях/до/tabix-key.pem
   ```
   У папці `dist/` з'являться:
   - `tabix-<версія>-chrome-first.zip` для першого завантаження в Chrome Web Store (з ключем, щоб ID лишився тим самим);
   - `tabix-<версія>-store.zip` для Edge і для всіх наступних оновлень у Chrome Web Store.

   Скрипт кладе в архів лише файли розширення (без сайту, тестів і документів) і прибирає з маніфесту поле `key`, бо магазини його не приймають.
3. **Скріншоти.** Магазини вимагають знімки справжнього розширення, макети тут не підходять:
   - Chrome: від 1 до 5 знімків 1280×800 (або 640×400), без рамок і заокруглень;
   - Edge: до 6 знімків 1280×800 або 640×480.

   Готові знімки 1280×800 дає `python3 scripts/build-site.py && python3 scripts/shots.py` (у `dist/shots/<мова>/`): рельєф у темній темі, світла тема, режим редагування, вікно шпалер, налаштування.
4. **Рекламні зображення** (необов'язково, але без них магазин не покаже розширення в добірках): малий банер 440×280, великий 1400×560. Їх робить `python3 scripts/store-art.py` (у `dist/store/`).
5. **Логотип для Edge:** 300×300 PNG. Зробити з `icons/src/tabix.svg`:
   ```
   rsvg-convert -w 300 -h 300 icons/src/tabix.svg -o dist/logo-300.png
   ```
6. **Сторінка приватності:** `https://tabix.web.app/privacy` (українською) і `https://tabix.web.app/en/privacy` (англійською). Вона вже описує, що й де зберігається.
7. **Пошта підтримки.** Магазини показують її публічно, тож краще окрема скринька для Tabix, а не особиста.

## 2. Chrome Web Store

1. Відкрийте [кабінет розробника Chrome Web Store](https://chrome.google.com/webstore/devconsole) під акаунтом Google, на який хочете оформити розширення. Google радить завести для цього окрему пошту.
2. Прийміть угоду розробника й сплатіть одноразовий внесок.
3. Заповніть профіль видавця: ім'я (наприклад, Shkrabaliuk), пошта підтримки. Пошту треба підтвердити.
4. Натисніть **New item** (Новий елемент) і завантажте `tabix-<версія>-chrome-first.zip`.
5. Перевірте на вкладці **Package**, що Item ID дорівнює `pjifdnifhfhiipfcajbpahmlncbncalc`. Якщо ні, видаліть чернетку й завантажте архів з ключем ще раз як новий елемент.
6. Вкладка **Store listing** (сторінка в магазині):
   - Опис: англійський і український тексти з розділу «Тексти для магазинів» нижче.
   - Категорія: **Productivity** → **Workflow & Planning** (або найближча, яку запропонує кабінет).
   - Мова: English, потім додайте Українську.
   - Значок 128×128 магазин бере з архіву.
   - Скріншоти, рекламні зображення.
   - Сайт: `https://tabix.web.app`, підтримка: `https://tabix.web.app/en/contact`.
7. Вкладка **Privacy** (приватність):
   - Єдине призначення (Single purpose): текст з таблиці нижче.
   - Обґрунтування кожного дозволу: таблиця нижче.
   - Віддалений код: **No, I am not using remote code**. Firebase лежить у самому архіві (`vendor/firebase.js`).
   - Дані: позначте **Personally identifiable information** (ім'я, пошта й аватар, лише якщо людина увійшла через Google) і **Authentication information** (вхід через Google). Поставте всі три позначки: дані не продаються, не використовуються для стороннього й не використовуються для кредитних рішень.
   - Посилання на політику приватності: `https://tabix.web.app/en/privacy`.
8. Вкладка **Distribution** (поширення): безкоштовно, усі країни, видимість **Public**. Для першої перевірки можна вибрати **Unlisted**: розширення буде доступне лише за посиланням.
9. Натисніть **Submit for review**. Перевірка зазвичай триває від кількох днів до кількох тижнів. Розширення з дозволами `scripting` і доступом до сайтів перевіряють ретельніше.
10. **Наступні оновлення:** підніміть `version` у `manifest.json`, запустіть `python3 scripts/pack-store.py`, на вкладці **Package** натисніть **Upload new package** і завантажте `tabix-<версія>-store.zip` (вже без ключа).

## 3. Microsoft Edge Add-ons

1. Відкрийте [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/overview) і увійдіть акаунтом Microsoft. Можна створити його з акаунта GitHub.
2. Заповніть форму реєстрації в програмі Microsoft Edge (тип **Individual**). Реєстрація безкоштовна.
3. Натисніть **Create new extension** і завантажте `tabix-<версія>-store.zip`.
4. **Availability:** видимість **Public**, ринки: усі.
5. **Properties:** категорія **Productivity**, сайт `https://tabix.web.app`, контакт підтримки.
6. **Privacy:** ті самі відповіді, що й для Chrome (таблиці нижче), посилання на політику приватності.
7. **Store listings:** для кожної мови опис від 250 символів (тексти нижче), логотип 300×300, скріншоти, за бажання банери.
8. **Publish:** у примітках для перевіряльників напишіть, що вхід через Google необов'язковий і без нього працює все, крім синхронізації. Перевірка триває до 7 робочих днів.
9. **Після публікації:** Edge призначить розширенню свій ID. Його треба додати на сайт, інакше вхід через Google в Edge не спрацює (див. розділ 4).

## 4. Після публікації

1. **ID в Edge.** Візьміть ID розширення зі сторінки в Edge Add-ons або з `edge://extensions`. Додайте його в `site/js/auth.js` у список:
   ```js
   const TABIX_EXTENSION_IDS = ['pjifdnifhfhiipfcajbpahmlncbncalc', 'kfcibabjpjkilojbimfcceicgdjcgphl'];
   ```
   Маніфест розширення міняти не треба. Потім викладіть сайт: `firebase deploy --only hosting`.
2. **Сайт.** На сторінці «Встановлення» поставте першими кнопки «Встановити з Chrome Web Store» і «Встановити з Edge Add-ons». Ручне встановлення з архіву залиште нижче як запасний варіант.
3. **Користувачі ручної версії.** Розширення з магазину оновлюється само. Щоб перейти, людині досить установити його з магазину й видалити ручну копію. Якщо ID той самий (Chrome), плитки повернуться через Chrome Sync або акаунт Tabix. В Edge ID інший, тож плитки повернуться після входу в акаунт Tabix.

## 5. Тексти для магазинів

**Коротко** (уже є в `_locales/*/messages.json`, магазин бере звідти):
- uk: Стартова сторінка зі зручними плитками ваших сайтів, пошуком і погодою.
- en: A start page with handy tiles for your sites, search and weather.

**Повний опис, українською:**

> Змінюємо нову вкладку браузера на сітку зручних плиток. Під рукою лише потрібне.
>
> • Готові плитки з фірмовим кольором і знаком для понад 250 популярних сайтів. Для решти беремо значок із самого сайту й підбираємо під нього колір.
> • Додавайте сайт кнопкою на панелі, правим кліком або клавішами Alt+Shift+D.
> • Режим редагування: перетягуйте плитки, змінюйте назву, адресу й значок.
> • Шпалери: фото дня, спокійні кольори, текстури, рельєф або своє фото. Кольори й текстури підлаштовуються під світлу й темну тему.
> • Погода для вибраного міста, пошук через ваш пошуковик.
> • Синхронізація плиток, картинок і шпалер між комп'ютерами через вхід Google. Без входу все працює на одному пристрої.
> • Українська й англійська мови.
>
> Безкоштовно, без реклами, аналітики й трекерів. Код відкритий: github.com/Shkrabaliuk/tabix

**Повний опис, англійською:**

> We turn your browser's new tab into a grid of handy tiles. Only what you need, right at hand.
>
> • Ready tiles with brand colours and marks for 250+ popular sites. For the rest we take the icon from the site itself and match the tile colour to it.
> • Add a site with the toolbar button, a right-click or Alt+Shift+D.
> • Edit mode: drag tiles around, change their name, address and icon.
> • Wallpaper: photo of the day, calm colours, textures, topography or your own photo. Colours and textures follow the light and dark theme.
> • Weather for the city you choose, search through your default search engine.
> • Sign in with Google to sync tiles, images and wallpaper across computers. Without signing in everything works on one device.
> • Ukrainian and English.
>
> Free, no ads, no analytics, no trackers. Open source: github.com/Shkrabaliuk/tabix

**Єдине призначення (Single purpose):**

> Tabix replaces the browser's new tab page with a grid of the user's favourite sites, with search and weather on the same page.

**Обґрунтування дозволів** (англійською, як просить кабінет):

| Дозвіл | Що написати |
|---|---|
| `storage` | Stores the user's tiles and settings locally and through Chrome Sync. |
| `unlimitedStorage` | Tile images and wallpapers chosen by the user are stored locally and can exceed the default quota. |
| `search` | The search box on the new tab page runs the query through the user's default search engine. |
| `favicon` | Shows the site icon from the browser's favicon cache for tiles without a ready-made icon. |
| `contextMenus` | Adds "Add this page to Tabix" and "Add link to Tabix" to the right-click menu. |
| `activeTab` | Reads the title and icon of the current page only when the user clicks the toolbar button, the menu item or the shortcut. |
| `scripting` | Runs a one-off script in the active tab, after the user's action, to read the page title and icon for the new tile. |
| Host `https://www.bing.com/*` | Loads the Bing image of the day when the user picks the "Photo of the day" wallpaper. |

## 6. Firefox (окрема задача)

Firefox приймає майже той самий код, але треба окремий маніфест і кілька змін:

| Що | Чому |
|---|---|
| `background.scripts` замість `background.service_worker` | Firefox не запускає фонові service worker для розширень |
| `browser_specific_settings.gecko.id` (наприклад, `tabix@shkrabaliuk`) | Без ID магазин не підпише розширення |
| `browser_specific_settings.gecko.data_collection_permissions` | З листопада 2025 року AMO не приймає нові розширення без цього поля |
| Без `externally_connectable` і `favicon` | Firefox їх не підтримує: значки йдуть із сервісу Google, а вхід через сайт треба переробити (наприклад, вікно входу Firebase прямо в розширенні) |
| `key` прибрати | Firefox визначає ID через `gecko.id` |

Перевірка перед подачею: `npx web-ext lint`. Подача на addons.mozilla.org безкоштовна.

## 7. Safari (окрема задача)

1. Потрібні Mac із повним Xcode і членство в Apple Developer Program (99 $ на рік).
2. Перетворення: `xcrun safari-web-extension-packager <папка розширення>`. Інструмент створює проєкт Xcode із застосунком-обгорткою для macOS та iOS.
3. Обмеження Safari: `storage.sync` зберігає дані, але не синхронізує їх, тож синхронізація лише через акаунт Tabix. `externally_connectable` працює без списку ID.
4. Подача через App Store Connect. Apple перевіряє кожне оновлення.

## Джерела

- Chrome Web Store: [реєстрація](https://developer.chrome.com/docs/webstore/register), [зображення](https://developer.chrome.com/docs/webstore/images), [вкладка Privacy](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy), [поле key і сталий ID](https://developer.chrome.com/docs/extensions/reference/manifest/key)
- Edge: [реєстрація](https://learn.microsoft.com/microsoft-edge/extensions/publish/create-dev-account), [публікація](https://learn.microsoft.com/microsoft-edge/extensions/publish/publish-extension)
- Firefox: [browser_specific_settings](https://developer.mozilla.org/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings)
- Safari: [пакування розширення](https://developer.apple.com/documentation/safariservices/packaging-a-web-extension-for-safari)
- Opera: [обговорення відсутньої підтримки нової вкладки](https://forums.opera.com/post/146736)

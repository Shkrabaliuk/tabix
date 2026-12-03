#!/usr/bin/env python3
"""Пакує Tabix для магазинів розширень (docs/publishing.md).

Запуск: python3 scripts/pack-store.py [--key шлях/до/tabix-key.pem]

Створює в dist/:
  tabix-<версія>-store.zip — для Chrome Web Store і Microsoft Edge Add-ons:
      лише файли, потрібні розширенню, і manifest.json без поля "key"
      (магазини не приймають його й призначають ID самі);
  з --key додатково tabix-<версія>-chrome-first.zip — для ПЕРШОГО завантаження
      в Chrome Web Store: той самий архів плюс key.pem, щоб магазин залишив
      ID pjifdnifhfhiipfcajbpahmlncbncalc. Для оновлень key.pem не потрібен.
Приватний ключ у репозиторій не кладемо: він живе в менеджері паролів.
"""
import json, pathlib, sys, zipfile

root = pathlib.Path(__file__).resolve().parent.parent
dist = root / 'dist'
dist.mkdir(exist_ok=True)

# Що потрібно розширенню під час роботи; усе інше (сайт, тести, документи) лишається поза архівом
FILES = ['newtab.html', 'newtab.css', 'theme-boot.js', 'background.js', 'platform.js', 'material.js', 'i18n.js', 'util.js',
         'presets.js', 'storage.js', 'settings.js', 'wallpaper.js', 'icons.js', 'weather.js', 'potd.js', 'cloud.js', 'newtab.js',
         'vendor/firebase.js', 'vendor/firebase.LICENSES.txt']
DIRS = ['_locales', 'presets/svg', 'wallpapers']
ICONS = ['icons/icon16.png', 'icons/icon32.png', 'icons/icon48.png', 'icons/icon128.png']

manifest = json.loads((root / 'manifest.json').read_text())
version = manifest['version']
manifest.pop('key', None)
manifest_bytes = json.dumps(manifest, ensure_ascii=False, indent=2).encode()


def pack(name, extra=None):
    out = dist / name
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('manifest.json', manifest_bytes)
        for f in FILES + ICONS:
            z.write(root / f, f)
        for d in DIRS:
            for p in sorted((root / d).rglob('*')):
                if p.is_file() and p.name != '.DS_Store':
                    z.write(p, p.relative_to(root).as_posix())
        if extra:
            z.write(extra, 'key.pem')
    print(f'{out.relative_to(root)}  {out.stat().st_size // 1024} КБ')


# перевірка: усе, на що посилається маніфест і сторінка, є в архіві
missing = [f for f in FILES + ICONS if not (root / f).exists()]
if missing:
    sys.exit(f'бракує файлів: {missing}')

pack(f'tabix-{version}-store.zip')
if '--key' in sys.argv:
    key = pathlib.Path(sys.argv[sys.argv.index('--key') + 1]).expanduser()
    pack(f'tabix-{version}-chrome-first.zip', key)

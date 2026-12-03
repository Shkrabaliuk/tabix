#!/usr/bin/env python3
"""Загортає верхньорівневі правила з :hover у @media (hover: hover), щоб на сенсорних екранах
стан наведення не «залипав» після дотику (Hairline /fix-mobile). Правила всередині інших @-блоків не чіпає.
Запуск: python3 scripts/hover-wrap.py файл.css [...]"""
import re, sys

def blocks(css):
    i, n, out = 0, len(css), []
    while i < n:
        j = css.find('{', i)
        if j < 0: out.append(('raw', css[i:])); break
        depth, k = 1, j + 1
        while depth and k < n:
            if css[k] == '{': depth += 1
            elif css[k] == '}': depth -= 1
            k += 1
        # початок правила: після останнього '}' або ';' перед селектором
        out.append(('rule', css[i:k])); i = k
    return out

for path in sys.argv[1:]:
    css = open(path).read()
    res = []
    for kind, chunk in blocks(css):
        sel = chunk[:chunk.find('{')] if kind == 'rule' else ''
        lead = sel[:len(sel) - len(sel.lstrip())]
        s = sel.strip()
        # селектор без коментарів
        s_clean = re.sub(r'/\*.*?\*/', '', s, flags=re.S).strip()
        if kind == 'rule' and ':hover' in s_clean and not s_clean.startswith('@'):
            body = chunk[len(lead):]
            res.append(f'{lead}@media (hover: hover) {{ {body.strip()} }}')
        else:
            res.append(chunk)
    open(path, 'w').write(''.join(res))
    print(path, 'ok')

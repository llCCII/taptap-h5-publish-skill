#!/usr/bin/env python3
"""H5 小游戏上传前体检（零依赖，Python 3.8+）

用法:
  python scripts/validate_h5.py <h5目录> [--manifest manifest.json]

检查项:
  1. 根目录是否有 index.html（TapTap H5 包要求入口在根）
  2. index.html 里引用的本地 css/js/img 等相对路径是否存在、是否用了绝对路径 / file:// / 上级目录
  3. 文本文件里是否残留外链（http/https/协议相对 //）——纯单机 H5 应为 0；有外链要确认用途
  4. 输出文件清单 + sha256，便于和上传包对账（可选写 manifest.json）
退出码: 0=通过（可能有提示）；1=有阻断错误
"""
import hashlib
import json
import os
import re
import sys

TEXT_EXT = {'.html', '.htm', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.xml'}
IMG_EXT = {'.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico'}
SKIP_DIRS = {'node_modules', '.git', '__pycache__'}
URL_RE = re.compile(r'''(?:https?:)?//[A-Za-z0-9.-]+\.[A-Za-z]{2,}[^\s"'`<>)]*''')
ALLOW_HOSTS = ('www.w3.org', 'w3.org', 'schemas.', 'localhost', '127.0.0.1')
REF_RE = re.compile(r'''(?:src|href)\s*=\s*["']([^"'#?]+)''', re.I)


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    root = os.path.abspath(sys.argv[1])
    manifest_path = None
    if '--manifest' in sys.argv:
        manifest_path = sys.argv[sys.argv.index('--manifest') + 1]

    errors, warns, notes = [], [], []
    if not os.path.isdir(root):
        print('ERROR 目录不存在:', root)
        return 1

    files = []
    for dp, dns, fns in os.walk(root):
        dns[:] = [d for d in dns if d not in SKIP_DIRS]
        for fn in fns:
            p = os.path.join(dp, fn)
            rel = os.path.relpath(p, root).replace('\\', '/')
            files.append((rel, p))
    files.sort()
    total = sum(os.path.getsize(p) for _, p in files)

    entry = next((rel for rel, _ in files if rel.lower() == 'index.html'), None)
    if not entry:
        errors.append('根目录缺少 index.html（H5 包入口必须在根目录）')
    else:
        notes.append('入口: index.html')
        html = open(os.path.join(root, entry), encoding='utf-8', errors='ignore').read()
        for ref in REF_RE.findall(html):
            if ref.startswith(('data:', 'http:', 'https:', '//')):
                continue
            if ref.startswith(('/', '\\')) or '..' in ref.replace('\\', '/').split('/'):
                errors.append(f'index.html 引用绝对路径或上级目录: {ref}')
                continue
            target = os.path.join(root, ref.replace('/', os.sep).lstrip('./'))
            if not os.path.exists(target):
                errors.append(f'index.html 引用的本地文件不存在: {ref}')

    # 文本扫描
    for rel, p in files:
        ext = os.path.splitext(rel)[1].lower()
        if ext not in TEXT_EXT:
            continue
        try:
            txt = open(p, encoding='utf-8', errors='ignore').read()
        except OSError:
            continue
        for m in URL_RE.finditer(txt):
            u = m.group(0)
            if any(h in u for h in ALLOW_HOSTS):
                continue
            line = txt.count('\n', 0, m.start()) + 1
            warns.append(f'{rel}:{line} 外链 {u[:80]}')
        for m in re.finditer(r'(file:///|[A-Za-z]:\\\\)', txt):
            line = txt.count('\n', 0, m.start()) + 1
            warns.append(f'{rel}:{line} 疑似本机绝对路径 {m.group(0)}')

    if total > 100 * 1024 * 1024:
        warns.append(f'包体积 {total/1048576:.1f}MB 偏大，H5 首包建议控制在 30MB 以内')
    if any(rel.lower().endswith(('.zip', '.rar', '.7z')) for rel, _ in files):
        errors.append('H5 目录里混入了压缩包，请先清理')

    print(f'目录: {root}')
    print(f'文件数: {len(files)}  总大小: {total/1048576:.2f}MB')
    for rel, p in sorted(files, key=lambda x: -os.path.getsize(x[1]))[:8]:
        print(f'  {os.path.getsize(p)/1024:8.1f}KB  {rel}')
    for n in notes:
        print('INFO ', n)
    for w in warns[:40]:
        print('WARN ', w)
    if len(warns) > 40:
        print(f'... 另有 {len(warns)-40} 条外链/路径提示')
    for e in errors:
        print('ERROR', e)

    if manifest_path:
        mf = []
        for rel, p in files:
            h = hashlib.sha256()
            with open(p, 'rb') as f:
                for chunk in iter(lambda: f.read(1 << 20), b''):
                    h.update(chunk)
            mf.append({'path': rel, 'bytes': os.path.getsize(p), 'sha256': h.hexdigest()})
        json.dump({'root': root, 'file_count': len(mf), 'total_bytes': total, 'files': mf},
                  open(manifest_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
        print('manifest ->', manifest_path)

    print('RESULT:', 'PASS' if not errors else f'FAIL ({len(errors)} errors)')
    return 0 if not errors else 1


if __name__ == '__main__':
    sys.exit(main())
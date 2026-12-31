"""Make a browser-uploadable archive of a verified friends build.

The HTML is at the root. Never include the repository, playtest notes or
screenshots in a public release. Replace the last archive only after reading
the entire new one back.
"""
import argparse
from hashlib import sha256
from pathlib import Path
from subprocess import run
from tempfile import NamedTemporaryFile
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED


ROOT = Path(__file__).resolve().parents[1]


def package(site: Path, out: Path) -> None:
    site, out = site.resolve(), out.resolve()
    if out.is_relative_to(site) or out.suffix != '.zip':
        raise ValueError('Choose a .zip outside the site')
    run(['node', str(ROOT / 'tools/friends.mjs'), '--verify', str(site)], check=True)
    paths = sorted(p for p in site.rglob('*') if p.is_file())
    names = [p.relative_to(site).as_posix() for p in paths]
    for p, name in zip(paths, names):
        if (p.is_symlink() or (name != 'index.html' and not name.startswith('assets/'))
                or any(part.startswith('.') for part in p.relative_to(site).parts)):
            raise ValueError('Unexpected file in site ' + name)
    out.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=out.parent, delete=False) as f:
        tmp = Path(f.name)
    try:
        with ZipFile(tmp, 'w') as z:
            for p, name in zip(paths, names):
                packed = p.suffix in {'.webp', '.mp4', '.jpg', '.flac'} or name.startswith('assets/sound/voices/')
                z.write(p, name, compress_type=ZIP_STORED if packed else ZIP_DEFLATED, compresslevel=6)
        with ZipFile(tmp) as z:
            if z.namelist() != names or 'index.html' not in names:
                raise ValueError('Incorrect archive contents')
            for p, name in zip(paths, names):
                if z.read(name) != p.read_bytes():
                    raise ValueError('Archive differs from build at ' + name)
        digest = sha256()
        with tmp.open('rb') as f:
            for chunk in iter(lambda: f.read(1 << 20), b''):
                digest.update(chunk)
        tmp.replace(out)
        print(f'{out} · {out.stat().st_size:,} bytes · {len(names)} files verified')
        print('SHA256', digest.hexdigest())
    finally:
        tmp.unlink(missing_ok=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('site', nargs='?', type=Path, default=ROOT / 'dist')
    parser.add_argument('out', nargs='?', type=Path, default=ROOT / 'shots/dantes-wager-playtest.zip')
    args = parser.parse_args()
    package(args.site, args.out)

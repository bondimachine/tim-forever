#!/usr/bin/env python3
# ScummVM - Graphic Adventure Engine
#
# Distributed under the GNU General Public License, version 3 or later. See the
# COPYING file.
"""Put together the page to play The Incredible Machine on.

	make_site.py <source of ScummVM> <folder of its build> <folder of the demos> <folder for the page>

The demos are the ZIP files that they are given away in. Those that are not
there are left out, and --only takes just some of them.
"""

import argparse
import gzip
import hashlib
import io
import json
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent

# Name, game, title, year, ZIP, and the archive in there that has the files
DEMOS = [
	('tim-demo', 'tim', 'The Incredible Machine', 1992, 'timdemo.zip', None),
	('temim-demo', 'tim', 'The Even More Incredible Machine', 1993, 'temim demo.zip', None),
	('tim2-demo', 'tim2', 'The Incredible Machine 2', 1994, 'tim2dm.zip', 'TIM2DM.EXE'),
	('tim3-demo', 'tim3', 'The Incredible Machine 3', 1995, 'TheIncredibleMachine3Demo(TIMDEM).zip', None),
	('contraptions-demo', 'contraptions', 'Return of the Incredible Machine: Contraptions', 2000, 'Contraptions Demo.zip', None),
	('evenmore-demo', 'evenmore', 'The Incredible Machine: Even More Contraptions', 2001, 'EvenMoreContraptionsDemo.zip', None),
]

# What the engine reads of them, and what they say about themselves. The rest installs them, or is for DOS or Windows.
NEEDED = re.compile(r'RESOURCE\.\w+|.*\.tbv|.*\.mid|data1\.hdr|data[12]\.cab|.*\.txt', re.IGNORECASE)

# The other themes, shaders, fonts and icons of ScummVM are only for its own menus, which do without.
DATA = ['gui/themes/scummremastered.zip']


def pack(site):
	"""Pack what gets smaller, which main.js unpacks. It is not left to the server, as not all of them would."""
	packed = []

	for file in [site / 'scummvm.wasm', *sorted((site / 'data').rglob('*'))]:
		if not file.is_file() or file.name == 'index.json':
			continue

		content = file.read_bytes()
		small = gzip.compress(content, 9, mtime=0)

		if len(small) < len(content) * .95:
			file.with_name(file.name + '.z').write_bytes(small)
			file.unlink()
			packed.append(file.relative_to(site).as_posix())

	(site / 'packed.json').write_text(json.dumps(packed, indent='\t') + '\n')


def list_files(site):
	"""Tell sw.js what there is, for it to keep. The demos wait until they are played."""
	files = {}

	for file in sorted(site.rglob('*')):
		path = file.relative_to(site)

		if not file.is_file() or file.name.startswith('.') or path.as_posix() in ('sw.js', '404.html'):
			continue

		entry = [hashlib.sha256(file.read_bytes()).hexdigest()]

		if path.parts[:2] == ('data', 'games') and len(path.parts) > 3 and file.name != 'index.json':
			entry.append(path.parts[2])

		files[path.as_posix()] = entry

	worker = (HERE / 'sw.js').read_text()
	empty = 'const FILES = {};'
	assert worker.count(empty) == 1
	(site / 'sw.js').write_text(worker.replace(empty, f'const FILES = {json.dumps(files, indent=chr(9))};'))


def main():
	parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
	parser.add_argument('source', type=Path)
	parser.add_argument('build', type=Path)
	parser.add_argument('demos', type=Path)
	parser.add_argument('site', type=Path)
	parser.add_argument('--only', help='names of the demos to have, with commas between them')
	args = parser.parse_args()

	only = args.only.split(',') if args.only is not None else None

	if only and set(only) - {demo[0] for demo in DEMOS}:
		parser.error('the demos are ' + ', '.join(demo[0] for demo in DEMOS))

	# Only what this has made before is taken away.
	data = args.site / 'data'
	args.site.mkdir(parents=True, exist_ok=True)

	if args.site.exists() and any(args.site.iterdir()) and not (args.site / 'demos.json').exists():
		parser.error(f'{args.site} has something else in it')

	shutil.rmtree(data, ignore_errors=True)
	(data / 'games').mkdir(parents=True)

	for name in ('scummvm.js', 'scummvm.wasm'):
		shutil.copy(args.build / name, args.site)

	for name in ('index.html', 'main.js', 'archives.js', 'saves.js', 'manifest.webmanifest'):
		shutil.copy(HERE / name, args.site)

	(args.site / 'icons').mkdir(exist_ok=True)

	for icon in sorted((HERE / 'icons').glob('*.png')):
		shutil.copy(icon, args.site / 'icons')

	shutil.copy(HERE / 'icons/favicon.ico', args.site)
	shutil.copy(args.source / 'COPYING', args.site / 'COPYING.txt')

	for name in DATA:
		shutil.copy(args.source / name, data)

	listed = []

	for name, game, title, year, file, inner in DEMOS:
		if only is not None and name not in only:
			continue

		if not (args.demos / file).exists():
			print(f'{file} is not there, so {name} is left out')
			continue

		archive = zipfile.ZipFile(args.demos / file)

		if inner:
			archive = zipfile.ZipFile(io.BytesIO(archive.read(inner)))

		(data / 'games' / name).mkdir()

		for member in archive.infolist():
			if not member.is_dir() and NEEDED.fullmatch(Path(member.filename).name):
				(data / 'games' / name / Path(member.filename).name).write_bytes(archive.read(member))

		listed.append({'id': name, 'gameid': game, 'title': title, 'year': year})
		print(f'{name}: {title}')

	# What the program was made from, for who wants the source of it.
	version = subprocess.run(['git', '-C', args.source, 'rev-parse', 'HEAD'], check=True, capture_output=True, text=True).stdout.strip()
	(args.site / 'SOURCE.txt').write_text(
		'The page: https://github.com/bondimachine/tim-forever\n'
		f'ScummVM: https://github.com/bondimachine/scummvm-tim/tree/{version}\n')

	# Without one, Cloudflare Pages answers with the page itself for what is not there.
	(args.site / '404.html').write_text('<!doctype html><title>Not found</title><p>Not found. <a href="/">Go to the page</a></p>\n')

	(args.site / 'demos.json').write_text(json.dumps(listed, indent='\t') + '\n')
	subprocess.run([sys.executable, args.source / 'dists/emscripten/build-make_http_index.py', data], check=True)
	pack(args.site)
	list_files(args.site)


if __name__ == '__main__':
	main()

/* Finds the game in what the player picked, without sending any of it anywhere.
 *
 * ScummVM - Graphic Adventure Engine. Distributed under the GNU General Public
 * License, version 3 or later. See the COPYING file.
 */

/* A file, wherever it is: { path, size, open() }, where open() gives a Blob. */

const SMALL_ENOUGH = 64 * 1024 * 1024; // for something that is only perhaps an archive

async function bytes(blob, from, size) {
	return new DataView(await blob.slice(from, from + size).arrayBuffer());
}

function text(view, from, size, label = 'windows-1252') {
	return new TextDecoder(label).decode(new Uint8Array(view.buffer, view.byteOffset + from, size));
}

function inflate(blob) {
	return new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
}

/** The files in a ZIP, also if there is a program before it that unpacks it. Null if it is none. */
async function readZip(blob) {
	const tailSize = Math.min(blob.size, 65557);
	const tail = await bytes(blob, blob.size - tailSize, tailSize);
	let end = tailSize - 22;

	while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50)
		end--;

	if (end < 0)
		return null;

	const count = tail.getUint16(end + 10, true);
	const size = tail.getUint32(end + 12, true);
	const at = blob.size - tailSize + end - size;

	// What is before it may not have been counted.
	const before = at - tail.getUint32(end + 16, true);

	if (at < 0 || before < 0)
		return null;

	const index = await bytes(blob, at, size);
	const files = [];

	for (let i = 0, pos = 0; i < count && pos + 46 <= size; i++) {
		if (index.getUint32(pos, true) !== 0x02014b50)
			break;

		const flags = index.getUint16(pos + 8, true);
		const method = index.getUint16(pos + 10, true);
		const packed = index.getUint32(pos + 20, true);
		const unpacked = index.getUint32(pos + 24, true);
		const nameSize = index.getUint16(pos + 28, true);
		const header = before + index.getUint32(pos + 42, true);
		const path = text(index, pos + 46, nameSize, flags & 0x800 ? 'utf-8' : 'windows-1252').replace(/\\/g, '/');

		pos += 46 + nameSize + index.getUint16(pos + 30, true) + index.getUint16(pos + 32, true);

		if (path.endsWith('/'))
			continue;

		files.push({
			path, size: unpacked,
			async open() {
				if ((flags & 1) || (method !== 0 && method !== 8))
					throw new Error('packed');

				const local = await bytes(blob, header, 30);
				const from = header + 30 + local.getUint16(26, true) + local.getUint16(28, true);
				const data = blob.slice(from, from + packed);

				return method ? inflate(data) : data;
			}
		});
	}

	return files;
}

/** The files on the image of a disc, with its sectors as such or as they are on the disc. Null if it is none. */
async function readDisc(blob) {
	const SECTOR = 2048;
	let layout = null;

	for (const [raw, skip] of [[2048, 0], [2352, 16], [2352, 24]]) {
		const at = 16 * raw + skip;

		if (blob.size > at + SECTOR && text(await bytes(blob, at + 1, 5), 0, 5) === 'CD001') {
			layout = {raw, skip};
			break;
		}
	}

	if (!layout)
		return null;

	const extent = (sector, size) => {
		if (layout.raw === SECTOR)
			return blob.slice(sector * SECTOR, sector * SECTOR + size);

		const parts = [];

		for (let done = 0; done < size; done += SECTOR) {
			const from = (sector + done / SECTOR) * layout.raw + layout.skip;
			parts.push(blob.slice(from, from + Math.min(SECTOR, size - done)));
		}

		return new Blob(parts);
	};

	// The names are only whole in the other index, if there is one.
	let root = null;
	let wide = false;

	for (let sector = 16; sector < 32; sector++) {
		const volume = await bytes(extent(sector, SECTOR), 0, SECTOR);
		const kind = volume.getUint8(0);

		if (kind === 255 || text(volume, 1, 5) !== 'CD001')
			break;

		const joliet = kind === 2 && /^%\/[@CE]/.test(text(volume, 88, 3));

		if (kind === 1 || joliet) {
			root = {sector: volume.getUint32(158, true), size: volume.getUint32(166, true)};
			wide = joliet;
		}
	}

	if (!root)
		return null;

	const files = [];
	const seen = new Set();

	const walk = async (folder, prefix) => {
		if (seen.has(folder.sector))
			return;

		seen.add(folder.sector);

		const list = await bytes(extent(folder.sector, folder.size), 0, folder.size);

		for (let pos = 0; pos + 33 < list.byteLength;) {
			const length = list.getUint8(pos);

			if (!length) {
				pos = (Math.floor(pos / SECTOR) + 1) * SECTOR;
				continue;
			}

			const nameSize = list.getUint8(pos + 32);
			const entry = {sector: list.getUint32(pos + 2, true), size: list.getUint32(pos + 10, true)};
			const isFolder = list.getUint8(pos + 25) & 2;
			const special = nameSize === 1 && list.getUint8(pos + 33) < 2;

			if (!special) {
				const name = text(list, pos + 33, nameSize, wide ? 'utf-16be' : 'windows-1252').replace(/;\d+$/, '').replace(/\.$/, '');

				if (isFolder)
					await walk(entry, prefix + name + '/');
				else
					files.push({path: prefix + name, size: entry.size, open: async () => extent(entry.sector, entry.size)});
			}

			pos += length;
		}
	};

	await walk(root, '');
	return files;
}

const baseName = path => path.slice(path.lastIndexOf('/') + 1);

/** The names in the archive that a RESOURCE.MAP is the index of, as listArchive() of the engine has them. */
async function listResources(map, files) {
	const index = await bytes(await map.open(), 0, map.size);
	const count = map.size > 6 ? index.getUint16(4, true) : 0;
	const names = [];

	if (!count || count > 16)
		return null;

	const nameAt = (view, at) => text(view, at, 13).split('\0')[0].toUpperCase();

	for (let i = 0, pos = 6; i < count; i++) {
		if (pos + 15 > map.size)
			return null;

		const volume = files.get(nameAt(index, pos).toLowerCase());
		const entries = index.getUint16(pos + 13, true);

		pos += 15;

		if (!volume || !entries || pos + entries * 8 > map.size)
			return null;

		const data = await volume.open();
		const view = await bytes(data, 0, data.size);

		for (let j = 0; j < entries; j++, pos += 8) {
			const at = index.getUint32(pos + 4, true);

			if (at + 17 > data.size)
				return null;

			names.push(nameAt(view, at));
		}
	}

	return names;
}

/** Which game the files of a folder are, by their names in small letters. */
async function identify(files) {
	const has = name => files.has(name);

	if (has('system.tbv') && has('levels.tbv') && has('parts.tbv')) {
		// They only differ in what is in them, unless the program is there as well.
		const later = has('evenmore.exe') || files.get('levels.tbv').size === 1113137;
		return {gameid: later ? 'evenmore' : 'contraptions', mark: files.get('levels.tbv').size};
	}

	if (has('contraptions demo.tbv'))
		return {gameid: 'contraptions', demo: true, mark: 'demo'};

	if (has('evenmore demo.tbv') || (has('data1.hdr') && has('data2.cab') && files.get('data1.hdr').size === 12365))
		return {gameid: 'evenmore', demo: true, mark: 'demo'};

	if (has('timcolor.prc'))
		return {gameid: 'evenmore', palm: true, mark: 'palm'};

	// The rest of it, for Windows 3, is in files of another kind.
	if (has('timwin.prs') && has('tim256.prs') && has('temim.exe'))
		return {gameid: 'tim', more: true, windows: true, mark: 'windows'};

	const map = files.get('resource.map');
	const names = map && await listResources(map, files);

	if (!names || !names.some(name => /^TIM2?\.PAL$/.test(name)))
		return null;

	const demo = {381: true, 789: true, 2357: true, 10636: true}[map.size];

	if (names.some(name => name.endsWith('.HMI')))
		return {gameid: 'tim3', demo, mark: map.size};

	if (names.some(name => name === 'TIM2.PAL' || name.endsWith('.ANM')))
		return {gameid: 'tim2', demo, mark: map.size};

	return {gameid: 'tim', more: map.size === 2098 || map.size === 789, demo, mark: map.size};
}

/** Every game in these files, and in the archives among them. */
export async function findGames(files, depth = 0) {
	const folders = new Map();

	for (const file of files) {
		const folder = file.path.slice(0, file.path.lastIndexOf('/') + 1);

		if (!folders.has(folder))
			folders.set(folder, new Map());

		folders.get(folder).set(baseName(file.path).toLowerCase(), file);
	}

	const games = [];

	for (const inside of folders.values()) {
		const game = await identify(inside);

		if (game && game.palm) {
			// Its puzzles are in folders next to that of the program, some of them twice.
			const puzzles = new Map(files.filter(file => /\.pdb$/i.test(file.path)).map(file => [baseName(file.path).toLowerCase(), file]));

			games.push({...game, files: [inside.get('timcolor.prc'), ...puzzles.values()]});
		} else if (game)
			games.push({...game, files: [...inside.values()].filter(file => file.size > 0)});
	}

	if (games.length || depth > 2)
		return games;

	for (const file of files) {
		const sure = /\.(zip|iso|bin|img)$/i.test(file.path);

		if (!sure && !(/\.exe$/i.test(file.path) && file.size < SMALL_ENOUGH))
			continue;

		const blob = await file.open();
		const inside = await readDisc(blob) || await readZip(blob);

		if (inside)
			games.push(...await findGames(inside, depth + 1));
	}

	return games;
}

/** The same, for what comes from an <input> or was dropped on the page. */
export function findPicked(list) {
	return findGames([...list].map(file => ({
		path: file.webkitRelativePath || file.name, size: file.size, open: async () => file
	})));
}

/** Read all of a game, so that nothing else is needed of what it came from. */
export async function unpack(game) {
	const files = [];

	for (const file of game.files) {
		const blob = await file.open();
		files.push({name: baseName(file.path), data: new Blob([await blob.arrayBuffer()])});
	}

	return files;
}

/* What ScummVM keeps in this browser: its settings and the saved games, as files
 * in IndexedDB, and how to take them to another one.
 *
 * ScummVM - Graphic Adventure Engine. Distributed under the GNU General Public
 * License, version 3 or later. See the COPYING file.
 */

const HOME = '/home/web_user';
const SETTINGS = `${HOME}/scummvm.ini`;
const SAVES = `${HOME}/saves`;

// As in IDBFS of Emscripten, which has to find it the way that it would make it.
const VERSION = 21;
const FILES = 'FILE_DATA';
const IS_FILE = 0o100666;
const IS_FOLDER = 0o40777;

/** Do something with all of these files at once. What it gives, in the end, is what work() returns. */
function withFiles(mode, work) {
	return new Promise((resolve, reject) => {
		const opening = indexedDB.open(HOME, VERSION);

		opening.onupgradeneeded = () => {
			if (!opening.result.objectStoreNames.contains(FILES))
				opening.result.createObjectStore(FILES).createIndex('timestamp', 'timestamp', {unique: false});
		};
		opening.onerror = () => reject(opening.error);
		opening.onsuccess = () => {
			const db = opening.result;
			const deal = db.transaction(FILES, mode);
			const files = deal.objectStore(FILES);
			let result;

			deal.oncomplete = () => { db.close(); resolve(result); };
			deal.onabort = () => { db.close(); reject(deal.error); };

			work({
				get: path => new Promise(done => { files.get(path).onsuccess = event => done(event.target.result); }),
				paths: () => new Promise(done => { files.getAllKeys().onsuccess = event => done(event.target.result); }),
				put: (path, contents) => files.put({timestamp: new Date(), mode: IS_FILE, contents}, path),
				folder: path => files.put({timestamp: new Date(), mode: IS_FOLDER}, path)
			}).then(what => { result = what; }, error => {
				deal.abort();
				reject(error);
			});
		};
	});
}

/** Add what is not in the settings yet, and leave the rest the way the player has it. */
export function withSettings(ini, sections) {
	for (const [name, values] of Object.entries(sections)) {
		const lines = Object.entries(values).map(([key, value]) => `${key}=${value}`);
		const at = ini.split(/\r?\n/).indexOf(`[${name}]`);

		if (at < 0) {
			ini += `\n[${name}]\n${lines.join('\n')}\n`;
			continue;
		}

		const all = ini.split(/\r?\n/);
		let end = all.findIndex((line, i) => i > at && line.startsWith('['));

		if (end < 0)
			end = all.length;

		const known = new Set(all.slice(at + 1, end).map(line => line.split('=')[0]));

		all.splice(at + 1, 0, ...lines.filter(line => !known.has(line.split('=')[0])));
		ini = all.join('\n');
	}

	return ini;
}

/** The settings that ScummVM has kept, changed before it reads them. False if there are none. */
export function changeKept(change) {
	return withFiles('readwrite', async files => {
		const file = await files.get(SETTINGS);

		if (!file?.contents)
			return false;

		files.put(SETTINGS, new TextEncoder().encode(change(new TextDecoder().decode(file.contents))));
		return true;
	});
}

/* ---- To take along ---- */

/* The puzzles that were reached are not in the saved games, but in the settings. */
const REACHED = /^unlocked_puzzle=(\d+)\s*$/;

/** The last puzzle that was reached in each game. */
function readReached(ini) {
	const reached = {};
	let game = '';

	for (const line of ini.split(/\r?\n/)) {
		game = line.match(/^\[(.+)\]/)?.[1] ?? game;

		const puzzle = line.match(REACHED);

		if (puzzle)
			reached[game] = Number(puzzle[1]);
	}

	return reached;
}

/** The settings with the puzzles of others, for the games where they got further. */
function withReached(ini, theirs) {
	const mine = readReached(ini);
	const further = Object.entries(theirs).filter(([game, puzzle]) => puzzle > (mine[game] ?? 0));
	let game = '';

	const lines = ini.split(/\r?\n/).filter(line => {
		game = line.match(/^\[(.+)\]/)?.[1] ?? game;
		return !(REACHED.test(line) && further.some(([name]) => name === game));
	});

	return withSettings(lines.join('\n'), Object.fromEntries(further.map(([name, puzzle]) => [name, {unlocked_puzzle: puzzle}])));
}

const KIND = 'tim-forever-saves';

const toText = bytes => btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));
const toBytes = text => Uint8Array.from(atob(text), char => char.charCodeAt(0));
const same = (a, b) => a.length === b.length && a.every((byte, i) => byte === b[i]);

/** All of it in one file, or null if nothing was saved yet. */
export async function exportSaves() {
	const saves = {};
	let reached = {};

	await withFiles('readonly', async files => {
		for (const path of await files.paths()) {
			const file = path.startsWith(`${SAVES}/`) && await files.get(path);

			if (file?.contents)
				saves[path.slice(SAVES.length + 1)] = toText(file.contents);
		}

		reached = readReached(new TextDecoder().decode((await files.get(SETTINGS))?.contents));
	});

	if (!Object.keys(saves).length && !Object.keys(reached).length)
		return null;

	const now = new Date();
	const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0')).join('-');

	return new File([JSON.stringify({kind: KIND, saves, reached})], `${KIND}-${day}.json`, {type: 'application/json'});
}

/** What is in such a file, or null if it is another one. */
async function readSaves(file) {
	try {
		const {kind, saves, reached} = JSON.parse(await file.text());

		if (kind !== KIND)
			return null;

		const names = Object.keys(saves);
		const games = Object.entries(reached);

		if (names.some(name => !name || name.startsWith('.') || /[/\\\0]/.test(name)))
			return null;

		if (games.some(([game, puzzle]) => !/^[\w-]+$/.test(game) || !Number.isSafeInteger(puzzle)))
			return null;

		return {saves: new Map(names.map(name => [name, toBytes(saves[name])])), reached};
	} catch (error) {
		console.warn(error);
		return null;
	}
}

/**
 * Add what is in such a file to what is here. mayReplace(count) is asked first
 * if there are other ones in the same places. False if it is not such a file,
 * and null if they are not to be replaced.
 */
export async function importSaves(file, mayReplace) {
	const theirs = await readSaves(file);

	if (!theirs)
		return false;

	const replaced = await withFiles('readonly', async files => {
		let count = 0;

		for (const [name, contents] of theirs.saves) {
			const mine = await files.get(`${SAVES}/${name}`);

			if (mine?.contents && !same(mine.contents, contents))
				count++;
		}

		return count;
	});

	if (replaced && !mayReplace(replaced))
		return null;

	await withFiles('readwrite', async files => {
		const ini = new TextDecoder().decode((await files.get(SETTINGS))?.contents);

		if (theirs.saves.size && !await files.get(SAVES))
			files.folder(SAVES);

		for (const [name, contents] of theirs.saves)
			files.put(`${SAVES}/${name}`, contents);

		if (Object.keys(theirs.reached).length)
			files.put(SETTINGS, new TextEncoder().encode(withReached(ini, theirs.reached)));
	});

	return true;
}

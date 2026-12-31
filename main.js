/* The page to play The Incredible Machine on.
 *
 * ScummVM - Graphic Adventure Engine. Distributed under the GNU General Public
 * License, version 3 or later. See the COPYING file.
 */

import {findPicked, unpack} from './archives.js';

const TEXTS = {
	en: {
		demos: 'Demos', yours: 'Your own copy', demo: 'Demo',
		pick: 'Choose files', folder: 'Choose a folder',
		hint: 'A ZIP, an ISO, or the files of the game. They stay in this browser and are not uploaded.',
		looking: 'Looking for the game…', none: 'There is no game that can be played in there.',
		packed: 'That ZIP is packed in a way that cannot be read here. Unpack it and choose the files.',
		failed: 'That could not be read.', unsaved: 'There was no room to keep it, so it is only here until the page is closed.',
		games: 'Games that work', works: 'The full versions and the demos of:', palm: 'for Palm OS, the full version in color, without sound',
		remove: 'Remove', sure: 'Remove this copy from the browser?', loading: 'Loading…', broken: 'It stopped because of an error. Reload the page to try again.',
		about: 'Not an official page. The Incredible Machine belongs to its owners. Played with ScummVM, under the GNU GPL:', source: 'source code'
	},
	es: {
		demos: 'Demos', yours: 'Tu copia', demo: 'Demo',
		pick: 'Elegir archivos', folder: 'Elegir carpeta',
		hint: 'Un ZIP, una ISO o los archivos del juego. Quedan en este navegador y no se suben a ningún lado.',
		looking: 'Buscando el juego…', none: 'Ahí no hay ningún juego que se pueda jugar.',
		packed: 'Ese ZIP está comprimido de una forma que no se puede leer acá. Descomprimilo y elegí los archivos.',
		failed: 'No se pudo leer.', unsaved: 'No hubo lugar para guardarlo, así que solo está hasta que cierres la página.',
		games: 'Juegos que funcionan', works: 'Las versiones completas y las demos de:', palm: 'para Palm OS, la versión completa en color, sin sonido',
		remove: 'Quitar', sure: '¿Quitar esta copia del navegador?', loading: 'Cargando…', broken: 'Se detuvo por un error. Recargá la página para probar de nuevo.',
		about: 'Página no oficial. The Incredible Machine es de sus dueños. Funciona con ScummVM, bajo la GNU GPL:', source: 'código fuente'
	}
};

const language = navigator.language.startsWith('es') ? 'es' : 'en';
const t = TEXTS[language];
const $ = id => document.getElementById(id);

const TITLES = {
	tim: 'The Incredible Machine', tim2: 'The Incredible Machine 2', tim3: 'The Incredible Machine 3',
	contraptions: 'Return of the Incredible Machine: Contraptions',
	evenmore: 'The Incredible Machine: Even More Contraptions'
};

const MORE = 'The Even More Incredible Machine';

/* ---- What the player has brought ---- */

const session = new Map(); // what could not be kept

function store(mode, work) {
	return new Promise((resolve, reject) => {
		const opening = indexedDB.open('tim-copies', 1);

		opening.onupgradeneeded = () => opening.result.createObjectStore('games', {keyPath: 'id'});
		opening.onerror = () => reject(opening.error);
		opening.onsuccess = () => {
			const db = opening.result;
			const deal = db.transaction('games', mode);
			const request = work(deal.objectStore('games'));

			deal.oncomplete = () => { db.close(); resolve(request.result); };
			deal.onerror = deal.onabort = () => { db.close(); reject(deal.error); };
		};
	});
}

async function copies() {
	const kept = await store('readonly', games => games.getAll()).catch(() => []);
	return [...kept, ...session.values()];
}

async function bring(list) {
	if (!list.length)
		return;

	say(t.looking);

	try {
		const games = await findPicked(list);

		if (!games.length)
			return say(t.none, true);

		let kept = true;

		for (const game of games) {
			const title = (game.more ? MORE : TITLES[game.gameid]) + (game.palm ? ' (Palm OS)' : game.demo ? ` (${t.demo})` : '');
			const copy = {id: `copy-${game.gameid}-${game.mark}`, gameid: game.gameid, title, files: await unpack(game)};

			await store('readwrite', all => all.put(copy)).catch(error => {
				console.warn(error);
				session.set(copy.id, copy);
				kept = false;
			});
		}

		say(kept ? '' : t.unsaved);
	} catch (error) {
		console.error(error);
		say(error.message === 'packed' ? t.packed : t.failed, true);
	}

	showCopies();
}

/* ---- The list ---- */

function say(what, wrong = false) {
	$('note').textContent = what;
	$('note').classList.toggle('wrong', wrong);
}

function button(title, detail, id) {
	const link = document.createElement('a');
	link.className = 'game';
	link.href = '#' + id;
	link.append(Object.assign(document.createElement('strong'), {textContent: title}));

	if (detail)
		link.append(Object.assign(document.createElement('span'), {textContent: detail}));

	return link;
}

async function showCopies() {
	const rows = (await copies()).map(copy => {
		const row = document.createElement('div');
		const size = copy.files.reduce((sum, file) => sum + file.data.size, 0) / 1048576;
		const remove = Object.assign(document.createElement('button'), {textContent: t.remove, className: 'remove'});

		remove.setAttribute('aria-label', `${t.remove}: ${copy.title}`);
		remove.onclick = async () => {
			if (!confirm(t.sure))
				return;

			session.delete(copy.id);
			await store('readwrite', all => all.delete(copy.id)).catch(console.warn);
			showCopies();
		};

		row.className = 'copy';
		row.append(button(copy.title, `${size.toFixed(size < 10 ? 1 : 0)} MB`, copy.id), remove);
		return row;
	});

	$('copies').replaceChildren(...rows);
}

/* ---- Playing ---- */

/** Add what is not in the settings yet, and leave the rest the way the player has it. */
function withSettings(ini, sections) {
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

const HOME = '/home/web_user';
const SETTINGS = `${HOME}/scummvm.ini`;

/** The settings that ScummVM has kept in this browser, changed before it reads them. False if there are none. */
function changeKept(change) {
	return new Promise((resolve, reject) => {
		const opening = indexedDB.open(HOME);
		let fresh = false;

		// It is for ScummVM to make it.
		opening.onupgradeneeded = () => {
			fresh = true;
			opening.transaction.abort();
		};
		opening.onerror = () => fresh ? resolve(false) : reject(opening.error);
		opening.onsuccess = () => {
			const db = opening.result;

			if (!db.objectStoreNames.contains('FILE_DATA')) {
				db.close();
				return resolve(false);
			}

			const deal = db.transaction('FILE_DATA', 'readwrite');
			const files = deal.objectStore('FILE_DATA');
			const reading = files.get(SETTINGS);
			let found = false;

			reading.onsuccess = () => {
				const file = reading.result;

				if (!file || !file.contents)
					return;

				found = true;
				file.contents = new TextEncoder().encode(change(new TextDecoder().decode(file.contents)));
				files.put(file, SETTINGS);
			};
			deal.oncomplete = () => { db.close(); resolve(found); };
			deal.onabort = () => { db.close(); reject(deal.error); };
		};
	});
}

/** What was made smaller for the way here, as it was. */
async function unpacked(path) {
	const response = await fetch(path + '.z');

	if (!response.ok)
		return response;

	const type = path.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream';
	return new Response(response.body.pipeThrough(new DecompressionStream('gzip')), {headers: {'Content-Type': type}});
}

/** Let ScummVM find what is only in this browser, or packed, where it looks for the data on the server. */
function answerFetches(answers) {
	const real = window.fetch;

	window.fetch = (what, options) => {
		const url = new URL(what instanceof Request ? what.url : what, location.href);
		const answer = answers.get(decodeURIComponent(url.pathname));

		return answer ? Promise.resolve(answer()) : real.call(window, what, options);
	};
}

async function play(id, demos) {
	const mine = await copies();

	if (!demos.some(demo => demo.id === id) && !mine.some(copy => copy.id === id))
		return false;

	$('home').hidden = true;
	$('player').hidden = false;

	const status = $('status');
	const canvas = $('canvas');

	status.textContent = t.loading;

	window.Module = {
		canvas,
		print: line => console.log(line),
		printErr: line => console.warn(line),
		setStatus: line => { status.textContent = line; },
		onRuntimeInitialized: () => { status.textContent = ''; },
		onAbort: () => { status.textContent = t.broken; }
	};

	const sections = {scummvm: {enable_unsupported_game_warning: 'false'}};
	const here = path => decodeURIComponent(new URL(path, location.href).pathname);
	const games = await (await fetch('data/games/index.json')).json();
	const answers = new Map();

	for (const path of await (await fetch('packed.json')).json())
		answers.set(here(path), () => unpacked(path));

	for (const demo of demos)
		sections[demo.id] = {description: `${demo.title} (Demo)`, engineid: 'tim', gameid: demo.gameid, path: `/data/games/${demo.id}`};

	for (const copy of mine) {
		const folder = `data/games/${copy.id}`;

		sections[copy.id] = {description: copy.title, engineid: 'tim', gameid: copy.gameid, path: `/${folder}`};
		games[copy.id] = {};
		answers.set(here(`${folder}/index.json`), () => Response.json(Object.fromEntries(copy.files.map(file => [file.name, file.data.size]))));

		for (const file of copy.files)
			answers.set(here(`${folder}/`) + file.name, () => new Response(file.data));
	}

	answers.set(here('data/games/index.json'), () => Response.json(games));

	if (!await changeKept(ini => withSettings(ini, sections)))
		answers.set(here('scummvm.ini'), () => new Response(withSettings('', sections)));

	answerFetches(answers);

	window.addEventListener('error', () => { status.textContent = t.broken; });
	canvas.addEventListener('contextmenu', event => event.preventDefault());

	// ScummVM would ask to use the MIDI devices, which these games do without.
	Object.defineProperty(navigator, 'requestMIDIAccess', {value: async () => ({outputs: new Map()})});

	const script = document.createElement('script');
	script.src = 'scummvm.js';
	script.onerror = () => { status.textContent = t.broken; };
	document.body.append(script);
	return true;
}

/* ---- */

for (const element of document.querySelectorAll('[data-text]'))
	element.textContent = t[element.dataset.text];

document.documentElement.lang = language;

const demos = await (await fetch('demos.json')).json();
const asked = decodeURIComponent(location.hash.slice(1));

// A page can only run one of them, so another one is another page.
window.addEventListener('hashchange', () => location.reload());

if (!asked || !await play(asked, demos)) {
	$('demos').replaceChildren(...demos.map(demo => button(demo.title, `${t.demo} · ${demo.year}`, demo.id)));
	$('games').replaceChildren(...[TITLES.tim, MORE, TITLES.tim2, TITLES.tim3, TITLES.contraptions, TITLES.evenmore, `${TITLES.evenmore}, ${t.palm}`]
		.map(title => Object.assign(document.createElement('li'), {textContent: title})));
	$('home').hidden = false;
	showCopies();

	for (const id of ['files', 'folder']) {
		$(id).onchange = async event => {
			await bring(event.target.files);
			event.target.value = '';
		};
	}

	window.addEventListener('dragover', event => event.preventDefault());
	window.addEventListener('drop', event => {
		event.preventDefault();
		bring(event.dataTransfer.files);
	});
}

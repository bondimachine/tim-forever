/* The page to play The Incredible Machine on.
 *
 * ScummVM - Graphic Adventure Engine. Distributed under the GNU General Public
 * License, version 3 or later. See the COPYING file.
 */

import {findPicked, unpack} from './archives.js';
import {changeKept, exportSaves, importSaves, withSettings} from './saves.js';

const TEXTS = {
	en: {
		demos: 'Demos', yours: 'Your games', demo: 'Demo',
		pick: 'Add files', folder: 'Add a folder',
		hint: 'A ZIP, an ISO, or the files of a game. Add as many games as you like. They stay on this device, also without a connection, and are not uploaded.',
		saving: 'While playing, Ctrl+F5 opens the menu to save, load and leave.', savingTouch: 'While playing, ☰ opens the menu to save, load and leave.', menu: 'Menu',
		away: title => `${title} could not be downloaded. Try again with a connection: it is only needed the first time.`,
		install: 'Install as an app', ios: 'Tap Share and then Add to Home Screen. Add your games there: the app does not see those that were added in Safari.', mac: 'In the menu of Safari, choose File and then Add to Dock. Add your games there: the app does not see those that were added in Safari.',
		looking: 'Looking for the game…', none: 'There is no game that can be played in there.',
		packed: 'That ZIP is packed in a way that cannot be read here. Unpack it and choose the files.',
		failed: 'That could not be read.', unsaved: 'There was no room to keep it, so it is only here until the page is closed.',
		saves: 'Your saved games', export: 'Export', import: 'Import',
		savesHint: 'Export makes one file with the saved games, your machines and the puzzles you reached, of all the games. Import it in another browser, or in the installed app. The games themselves are not in it.',
		exported: 'Exported.', imported: 'Imported. They are there when you open the game.', noSaves: 'Nothing has been saved yet.', notSaves: 'That is not a file exported from here.',
		replace: count => count === 1 ? 'One file that is already here is different. Replace it with the imported one?' : `${count} files that are already here are different. Replace them with the imported ones?`,
		games: 'Games that work', works: 'The full versions and the demos of:', palm: 'for Palm OS, the full version in color, without sound',
		remove: 'Remove', sure: 'Remove this copy from the browser?', loading: 'Loading…', broken: 'It stopped because of an error. Reload the page to try again.',
		about: 'Not an official page. The Incredible Machine belongs to its owners. Played with ScummVM, under the GNU GPL:', source: 'source code'
	},
	es: {
		demos: 'Demos', yours: 'Tus juegos', demo: 'Demo',
		pick: 'Agregar archivos', folder: 'Agregar carpeta',
		hint: 'Un ZIP, una ISO o los archivos de un juego. Podés agregar todos los que quieras. Quedan en este dispositivo, también sin conexión, y no se suben a ningún lado.',
		saving: 'Durante el juego, Ctrl+F5 abre el menú para guardar, cargar y salir.', savingTouch: 'Durante el juego, ☰ abre el menú para guardar, cargar y salir.', menu: 'Menú',
		away: title => `No se pudo descargar ${title}. Probá de nuevo con conexión: solo hace falta la primera vez.`,
		install: 'Instalar como app', ios: 'Tocá Compartir y después Agregar a inicio. Agregá tus juegos ahí: la app no ve los que hayas agregado en Safari.', mac: 'En el menú de Safari, elegí Archivo y después Agregar al Dock. Agregá tus juegos ahí: la app no ve los que hayas agregado en Safari.',
		looking: 'Buscando el juego…', none: 'Ahí no hay ningún juego que se pueda jugar.',
		packed: 'Ese ZIP está comprimido de una forma que no se puede leer acá. Descomprimilo y elegí los archivos.',
		failed: 'No se pudo leer.', unsaved: 'No hubo lugar para guardarlo, así que solo está hasta que cierres la página.',
		saves: 'Tus partidas', export: 'Exportar', import: 'Importar',
		savesHint: 'Exportar crea un solo archivo con las partidas guardadas, tus máquinas y los acertijos a los que llegaste, de todos los juegos. Importalo en otro navegador o en la app instalada. No incluye los juegos.',
		exported: 'Exportadas.', imported: 'Importadas. Las vas a encontrar al abrir el juego.', noSaves: 'Todavía no hay nada guardado.', notSaves: 'Ese no es un archivo exportado desde acá.',
		replace: count => count === 1 ? 'Hay un archivo que ya está acá y es distinto. ¿Reemplazarlo por el importado?' : `Hay ${count} archivos que ya están acá y son distintos. ¿Reemplazarlos por los importados?`,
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
	keepForGood();

	try {
		const games = await findPicked(list);

		if (!games.length)
			return say(t.none, true);

		let kept = true;

		for (const game of games) {
			const title = (game.more ? MORE : TITLES[game.gameid]) + (game.palm ? ' (Palm OS)' : game.windows ? ' (Windows)' : game.demo ? ` (${t.demo})` : '');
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

function say(what, wrong = false, where = 'note') {
	$(where).textContent = what;
	$(where).classList.toggle('wrong', wrong);
}

function megabytes(size) {
	return `${(size / 1048576).toFixed(size < 10485760 ? 1 : 0)} MB`;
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
		const size = copy.files.reduce((sum, file) => sum + file.data.size, 0);
		const remove = Object.assign(document.createElement('button'), {textContent: t.remove, className: 'side'});

		remove.setAttribute('aria-label', `${t.remove}: ${copy.title}`);
		remove.onclick = async () => {
			if (!confirm(t.sure))
				return;

			session.delete(copy.id);
			await store('readwrite', all => all.delete(copy.id)).catch(console.warn);
			showCopies();
		};

		row.className = 'row';
		row.append(button(copy.title, megabytes(size), copy.id), remove);
		return row;
	});

	$('copies').replaceChildren(...rows);
}

/* ---- The saved games ---- */

async function takeSaves() {
	const file = await exportSaves();

	if (!file)
		return say(t.noSaves, true, 'saved');

	// On a phone this is the way to where files go, and an app has no downloads there.
	if (hasTouch && navigator.canShare?.({files: [file]})) {
		try {
			await navigator.share({files: [file]});
			return say(t.exported, false, 'saved');
		} catch (error) {
			if (error.name === 'AbortError')
				return say('', false, 'saved');

			console.warn(error);
		}
	}

	const url = URL.createObjectURL(file);

	Object.assign(document.createElement('a'), {href: url, download: file.name}).click();
	setTimeout(() => URL.revokeObjectURL(url), 60000);
	say(t.exported, false, 'saved');
}

async function bringSaves(file) {
	const done = await importSaves(file, count => confirm(t.replace(count)));

	if (done)
		keepForGood();

	say(done ? t.imported : done === null ? '' : t.notSaves, done === false, 'saved');
}

function offerSaves() {
	const failed = error => {
		console.error(error);
		say(t.failed, true, 'saved');
	};

	$('export').onclick = () => takeSaves().catch(failed);
	$('import').onchange = async event => {
		const [file] = event.target.files;

		if (file)
			await bringSaves(file).catch(failed);

		event.target.value = '';
	};
}

/* ---- What is there without a connection ---- */

/** Ask the browser not to throw anything away when it wants the room. */
function keepForGood() {
	navigator.storage?.persist?.().catch(console.warn);
}

/** Which files of a demo sw.js does not have yet. */
function askMissing(id) {
	return new Promise(resolve => {
		const {port1, port2} = new MessageChannel();
		port1.onmessage = event => resolve(event.data);
		navigator.serviceWorker.controller.postMessage({missing: id}, [port2]);
	});
}

async function loadMissing(id) {
	// It keeps what goes through it.
	await Promise.all((await askMissing(id)).map(async path => {
		const response = await fetch(encodeURI(path));

		if (!response.ok)
			throw new Error(`${path}: ${response.status}`);

		await response.arrayBuffer();
	}));
}

/** Have all of a demo here from the first time that it is played. */
async function keepDemo(id) {
	const workers = navigator.serviceWorker;

	if (!workers)
		return;

	keepForGood();

	if (workers.controller)
		return loadMissing(id);

	// It is still getting ready, and there is no need to wait for that.
	workers.addEventListener('controllerchange', () => loadMissing(id).catch(console.warn), {once: true});
}

const isApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function offerInstall() {
	let asking = null;

	window.addEventListener('beforeinstallprompt', event => {
		event.preventDefault();
		asking = event;
		$('install').hidden = false;
	});
	window.addEventListener('appinstalled', () => { $('install').hidden = true; });
	$('install').onclick = async () => {
		if (!asking) {
			$('steps').hidden = !$('steps').hidden;
			return;
		}

		await asking.prompt();
		$('install').hidden = true;
	};

	// Safari only does it from its own menu.
	const isMac = /Macintosh/.test(navigator.userAgent) && !navigator.maxTouchPoints;

	if (!isApp && navigator.vendor.startsWith('Apple')) {
		$('steps').textContent = isMac ? t.mac : t.ios;
		$('install').hidden = false;
	}
}

/** Let sw.js keep the page. A new version takes over from the list, where nothing is being played. */
async function keepPage() {
	const worker = await navigator.serviceWorker?.register('sw.js').catch(console.warn);

	if (!worker || !$('player').hidden)
		return;

	const takeOver = () => worker.waiting?.postMessage('take over');

	worker.addEventListener('updatefound', () => worker.installing?.addEventListener('statechange', takeOver));
	takeOver();
}

/* ---- Playing ---- */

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

const hasTouch = navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches;

/** Have ScummVM see a key, which it looks for on the page as a whole. */
function sendKey(type, key, code, keyCode, more = {}) {
	const char = type === 'keypress' ? keyCode : 0;
	const event = new KeyboardEvent(type, {key, code, bubbles: true, cancelable: true, ...more});

	for (const [name, value] of Object.entries({keyCode, which: keyCode, charCode: char}))
		Object.defineProperty(event, name, {value});

	document.documentElement.dispatchEvent(event);
}

function typeKey(key, code, keyCode, char = 0) {
	sendKey('keydown', key, code, keyCode);

	if (char)
		sendKey('keypress', key, code, char);

	sendKey('keyup', key, code, keyCode);
}

function typeChar(char) {
	const upper = char.toUpperCase();
	const code = /^[A-Z]$/.test(upper) ? `Key${upper}` : /^\d$/.test(char) ? `Digit${char}` : char === ' ' ? 'Space' : '';

	typeKey(char, code, upper.charCodeAt(0), char.charCodeAt(0));
}

/** What there are keys for otherwise: the menu of ScummVM, and giving names to things. */
function offerKeys() {
	const typing = $('typing');

	if (!hasTouch)
		return;

	$('menu').hidden = false;
	$('menu').setAttribute('aria-label', t.menu);

	$('menu').onclick = () => {
		sendKey('keydown', 'Control', 'ControlLeft', 17, {ctrlKey: true});
		sendKey('keydown', 'F5', 'F5', 116, {ctrlKey: true});

		// It looks whether that one is still down when it gets to the other.
		setTimeout(() => {
			sendKey('keyup', 'F5', 'F5', 116, {ctrlKey: true});
			sendKey('keyup', 'Control', 'ControlLeft', 17);
		}, 150);
	};

	let wanted = false;

	window.Module.showKeyboard = show => {
		wanted = show;
		show ? typing.focus({preventScroll: true}) : typing.blur();
	};

	// It may only come with a touch, or have been put away.
	$('canvas').addEventListener('touchend', () => {
		if (wanted)
			typing.focus({preventScroll: true});
	});

	// Not every one of these keyboards says which key it was, but all of them what is to be written.
	for (const type of ['keydown', 'keypress', 'keyup'])
		typing.addEventListener(type, event => event.stopPropagation());

	// There has to be something for it to delete.
	typing.value = ' ';
	typing.addEventListener('input', event => {
		if (event.inputType.startsWith('delete'))
			typeKey('Backspace', 'Backspace', 8);
		else
			[...event.data ?? ''].forEach(typeChar);

		typing.value = ' ';
	});
	typing.addEventListener('keydown', event => {
		if (event.key === 'Enter')
			typeKey('Enter', 'Enter', 13, 13);
	});
}

/** Go back to the list when the game ends, as an app has no other way there. ScummVM would show its own. */
function leaveWithGame() {
	let played = false;

	new MutationObserver(() => {
		if (!/^ScummVM/.test(document.title))
			played = true;
		else if (played) // what was saved has to be there first
			window.FS.syncfs(false, () => location.replace('./'));
	}).observe(document.querySelector('title'), {childList: true});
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

	const demo = demos.find(demo => demo.id === id);

	if (demo) {
		try {
			await keepDemo(id);
		} catch (error) {
			console.warn(error);
			$('player').hidden = true;
			$('away').textContent = t.away(demo.title);
			$('away').hidden = false;

			// For it to be asked for again.
			history.replaceState(null, '', './');
			return false;
		}
	}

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

	leaveWithGame();
	offerKeys();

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
$('saving').textContent = hasTouch ? t.savingTouch : t.saving;
offerInstall();

const demos = await (await fetch('demos.json')).json();
const asked = decodeURIComponent(location.hash.slice(1));

// A page can only run one of them, so another one is another page.
window.addEventListener('hashchange', () => location.reload());

if (!asked || !await play(asked, demos)) {
	$('games').replaceChildren(...[TITLES.tim, MORE, TITLES.tim2, TITLES.tim3, TITLES.contraptions, TITLES.evenmore, `${TITLES.evenmore}, ${t.palm}`]
		.map(title => Object.assign(document.createElement('li'), {textContent: title})));
	$('home').hidden = false;
	showCopies();
	$('demos').replaceChildren(...demos.map(demo => button(demo.title, `${t.demo} · ${demo.year}`, demo.id)));

	offerSaves();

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

keepPage();

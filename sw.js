/* Keeps the page and the demos in the browser, so that they are there without a
 * connection. What the player has brought is not here, but in IndexedDB.
 *
 * ScummVM - Graphic Adventure Engine. Distributed under the GNU General Public
 * License, version 3 or later. See the COPYING file.
 */

/* Every file of the page: [hash, demo that it is only for]. make_site.py
 * writes them here, so a new version of any of them is a new version of this. */
const FILES = {};

const CACHE = 'tim-forever';

// By what is in it, so what is the same in the next version is not loaded again.
const keyOf = path => new URL(`${encodeURI(path)}?${FILES[path][0]}`, registration.scope).href;

async function hashOf(content) {
	const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', content));
	return [...hash].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Get a file from the server, and keep it if it is the one that is meant. */
async function load(path) {
	const response = await fetch(new URL(path === 'index.html' ? './' : encodeURI(path), registration.scope), {cache: 'no-cache'});

	if (!response.ok)
		return response;

	const content = await response.arrayBuffer();
	const answer = new Response(content, {headers: {'Content-Type': response.headers.get('Content-Type') || 'application/octet-stream'}});

	if (await hashOf(content) === FILES[path][0]) {
		// Without room for it, it is only not kept.
		await caches.open(CACHE).then(cache => cache.put(keyOf(path), answer.clone())).catch(console.warn);
	}

	return answer;
}

async function kept(path) {
	return (await caches.open(CACHE)).match(keyOf(path));
}

async function install() {
	await Promise.all(Object.keys(FILES).filter(path => !FILES[path][1]).map(async path => {
		if (!await kept(path)) {
			await load(path);

			if (!await kept(path))
				throw new Error(`${path} could not be kept`);
		}
	}));
}

async function activate() {
	const cache = await caches.open(CACHE);
	const known = new Set(Object.keys(FILES).map(keyOf));

	for (const request of await cache.keys()) {
		if (!known.has(request.url))
			await cache.delete(request);
	}

	await clients.claim();
}

async function missing(demo) {
	const cache = await caches.open(CACHE);
	const here = new Set((await cache.keys()).map(request => request.url));

	return Object.keys(FILES).filter(path => FILES[path][1] === demo && !here.has(keyOf(path)));
}

addEventListener('install', event => event.waitUntil(install()));
addEventListener('activate', event => event.waitUntil(activate()));

addEventListener('message', event => {
	if (event.data === 'take over')
		skipWaiting();
	else if (event.data.missing)
		event.waitUntil(missing(event.data.missing).then(paths => event.ports[0].postMessage(paths)));
});

addEventListener('fetch', event => {
	const url = new URL(event.request.url);

	if (event.request.method !== 'GET' || !url.href.startsWith(registration.scope))
		return;

	const path = decodeURIComponent(url.pathname.slice(new URL(registration.scope).pathname.length)) || 'index.html';

	if (Object.hasOwn(FILES, path))
		event.respondWith(kept(path).then(response => response || load(path)));
	else // ScummVM also asks for what there may not be
		event.respondWith(fetch(event.request).catch(() => new Response('', {status: 404})));
});

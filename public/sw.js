/* Keeps the page and the demos in the browser, so that they are there without a
 * connection. What the player has brought is not here, but in IndexedDB.
 *
 * ScummVM - Graphic Adventure Engine. Distributed under the GNU General Public
 * License, version 3 or later. See the COPYING file.
 */

/* Every file of the page: [hash, demo that it is only for]. make_site.py
 * writes them here, so a new version of any of them is a new version of this. */
const FILES = {
	"COPYING.txt": [
		"3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986"
	],
	"SOURCE.txt": [
		"59397ba81d788f46fcf9e7610e7c4b0e0431fb0e8292630e1f57ca488812e9b2"
	],
	"archives.js": [
		"1818af94013fd9e54f39b9698d1abd8f3db1e0f3a0cb9060afccbeb63beae289"
	],
	"data/games/contraptions-demo/Contraptions Demo.tbv.z": [
		"e6a6d891f063fc512c6bd9a9cb9111186a44acf6791a78df55232d4891d69c35",
		"contraptions-demo"
	],
	"data/games/contraptions-demo/Read Me.txt.z": [
		"5ea72063f4aea861a8bd0a033e4960281c9a62360b5db29e9f4e793df6907fc6",
		"contraptions-demo"
	],
	"data/games/contraptions-demo/index.json": [
		"2a61d4c137d3b9d9986f191282c2e323656b6015e072e43bf6355aa4e96cb0ce"
	],
	"data/games/contraptions-demo/sx_1002.mid.z": [
		"b32cfe1249feaa6cfc5620b57cd1b80bf4353354498b3aa1521db7b902a26adc",
		"contraptions-demo"
	],
	"data/games/contraptions-demo/sx_1007.mid.z": [
		"7bdc028f6eaec9dd50a82aca0f0043dc91ec62ccd479ea0896f7512565e291d0",
		"contraptions-demo"
	],
	"data/games/evenmore-demo/EULA.txt.z": [
		"c9033647d0479d3c230cd589f9e11595835a2d39ffcd97e81462f08a03c41a1b",
		"evenmore-demo"
	],
	"data/games/evenmore-demo/Readme.txt.z": [
		"f8755e0938f2acd5d87925795108a9e6289ce52592ab4a584587f20ae460ad43",
		"evenmore-demo"
	],
	"data/games/evenmore-demo/data1.cab": [
		"676555549e85c6b63bf3be716e1996c3e56400426af1e235af6e484d87bb410d",
		"evenmore-demo"
	],
	"data/games/evenmore-demo/data1.hdr.z": [
		"cf02f1fcebaae8e4ffa928855d38e7f8ed986204659d2674fc5284176d63acd2",
		"evenmore-demo"
	],
	"data/games/evenmore-demo/data2.cab": [
		"2ae28b28c92fddb2c73501315d6c41f4ee5350ee99a9c8a16e03c70e1a51969a",
		"evenmore-demo"
	],
	"data/games/evenmore-demo/index.json": [
		"5295f0fbb487945e2dd4a085d53431510f930f0aab21a9a3f16cfb887e1ab62b"
	],
	"data/games/index.json": [
		"16b2f5b52bacbb4ea29eba666ce5d47c582d3f9219e5358c74c3f0f6f0e6f95f"
	],
	"data/games/temim-demo/INSTALL.TXT.z": [
		"6318d5321a80d72c14557b3dd4a3a5e092241073e973cb0e6464217abff0f374",
		"temim-demo"
	],
	"data/games/temim-demo/README.TXT.z": [
		"180653ca4a1c4c6a1bfaa12a781d673114e1d54b7be2bf164d044d7cb64a6f95",
		"temim-demo"
	],
	"data/games/temim-demo/RESOURCE.001.z": [
		"ac5d49b2480c9fadb61b30cc494fd1601133416ac524408ff5d118474549786b",
		"temim-demo"
	],
	"data/games/temim-demo/RESOURCE.CFG.z": [
		"bef05ee46d158e52fb4d84fb2e9a37e3fc5560ab2518511ff81b768d499e7918",
		"temim-demo"
	],
	"data/games/temim-demo/RESOURCE.MAP.z": [
		"069d08dd268c7f97f913c2ce65e0f6eb861f3bf894dd1047ef5074e92c10925c",
		"temim-demo"
	],
	"data/games/temim-demo/index.json": [
		"a64439169db0c4f14ca9c2ab1b2d38046b4cf8b831a23276a91d3026eafdd528"
	],
	"data/games/tim-demo/RESOURCE.001.z": [
		"6043b38a49119fde10cf12564443d6a1ea13c26bfbf3b30acd6fdcc9e35638af",
		"tim-demo"
	],
	"data/games/tim-demo/RESOURCE.CFG": [
		"7a53cc5deb60512f3dacacc7695dd5072077c6f4984dbedbff76e27092393b1c",
		"tim-demo"
	],
	"data/games/tim-demo/RESOURCE.MAP": [
		"2de2bfb67bb67b7d5ab607c67da0e2bc4fb1121626563aeaa30298596d954111",
		"tim-demo"
	],
	"data/games/tim-demo/TIM.TXT.z": [
		"6610675b99361094f5f325bb269e3502aaa2ec395d841ab93b223482ed5f5f17",
		"tim-demo"
	],
	"data/games/tim-demo/index.json": [
		"fabc225c44f24dffdae932fd5fd075d9116c0b895d650cbb2905b683ccf34a28"
	],
	"data/games/tim2-demo/INSTALL.TXT.z": [
		"4d7f32d832051464f7acb5788a65a42cd8de9c7943698495abfb9e39d0ed8ebd",
		"tim2-demo"
	],
	"data/games/tim2-demo/README.TXT.z": [
		"4ad154e396a8b14ffa596991677ce9e86a156597c186aab770c624b2963cb8a3",
		"tim2-demo"
	],
	"data/games/tim2-demo/RESOURCE.001.z": [
		"c19ad2faa03c0fbc5c0ce3d61ef678db61b5af2a401d660f4ad77bd505e5ba68",
		"tim2-demo"
	],
	"data/games/tim2-demo/RESOURCE.CFG.z": [
		"a6b26b23df64130cdbe33d186488a8b90fff82eb8320be5fb25df74415dd43b6",
		"tim2-demo"
	],
	"data/games/tim2-demo/RESOURCE.MAP.z": [
		"74dd5aa8162226d9a0061d19dcbfab6f519aefef3dcf932b32c1e8238060f8c4",
		"tim2-demo"
	],
	"data/games/tim2-demo/index.json": [
		"5e870d9174712ab4e6b5617f2d357106cd3c1142e1fab203b452cd8240e6aa72"
	],
	"data/games/tim3-demo/RESOURCE.001.z": [
		"7696a42efc9b0e8035d26b87ea4394abd0b078b5487ade757ac22fd78b686b8d",
		"tim3-demo"
	],
	"data/games/tim3-demo/RESOURCE.002.z": [
		"a92475086fcb476749ad7f3553a32c22d2b5d6fe591775942c533e8468b93fd8",
		"tim3-demo"
	],
	"data/games/tim3-demo/RESOURCE.MAP.z": [
		"4c532191a9f2b51b63e5a88908953a7de3dbfde890eebadd029294574b7a4445",
		"tim3-demo"
	],
	"data/games/tim3-demo/index.json": [
		"c3a9b5ddc0bec54137d6b1b46e33be7e461050cc2cfe76bbd937e5a6d9bba0f9"
	],
	"data/index.json": [
		"e4720ceb4c8f40890daae37c3542d86b8ac4004f55c24181705395410c4f47cc"
	],
	"data/scummremastered.zip": [
		"0f57913915873209926da402138ca88f5b27b02c9527afdfb7db03bb99a1090d"
	],
	"demos.json": [
		"1e6217cfd56ca85b90902579ffe5e5e12d540f44e5b9fd3c1870288e3d76ca74"
	],
	"favicon.ico": [
		"2a638dd1d0052c72dc66899b5efc65f64c34f2d61c826fd3bc3aa81b7e131235"
	],
	"icons/icon-180.png": [
		"b4a84390630dd1f354282809102538133878e44ef569082151d51d15e7a8e273"
	],
	"icons/icon-192.png": [
		"d83f11e76f0c8108b4a38e894d87a61ee643e8e4645b929e08ccc8672165f81e"
	],
	"icons/icon-512.png": [
		"cc3ace85253781bc6bb63a5388b2c380a6468d006e9e3811445419d1a526fb93"
	],
	"index.html": [
		"d5452395431afc85c7f12686a8ce55fc53b724a2bf26cdc9442bfd7e4e3fae36"
	],
	"main.js": [
		"639c7785bd64f6bfa28bf20e2c0fff8be03ef54543ac2667fed00dba85c4b769"
	],
	"manifest.webmanifest": [
		"05a02c79f536b667d348a776943aee3211b41a9662ebd4daefeef3edaa320990"
	],
	"packed.json": [
		"30dec64d976aef83894030f971b90e35d323a7005f1b1fe277824378ed973f87"
	],
	"saves.js": [
		"2a3e56e75ad7dc60a98b995e540319e4d76c0411346863ec47661422c11f222d"
	],
	"scummvm.js": [
		"ec690c7d8f2cc8ae1cbdee5590ab2cdc55f9b9a5a50cc1d94b089a984d25852b"
	],
	"scummvm.wasm.z": [
		"6f01b87db3f6ee36664f601af01e9acd5687d94752422b9ee15333e40afe290d"
	]
};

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

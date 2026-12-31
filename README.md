# The Incredible Machine Forever

A page to play The Incredible Machine on.

[ScummVM](https://github.com/bondimachine/scummvm-tim) with only the engine for
these games, a list of the demos, and a way for players to use their own copy of
the full ones: a ZIP, an ISO, or the files. Those are read by the browser
(`archives.js`), kept in its IndexedDB, and never sent anywhere. There may be
several, added at any time.

It can be installed as an app, and works without a connection: `sw.js` keeps the
page, and each demo from the first time that it is played. `make_site.py` gives it
the hash of every file, so that a new version only downloads what changed. That
one takes over when the list is opened, not in the middle of a game.

Saved games are those of ScummVM, also in IndexedDB. Its menu is on Ctrl+F5, or
on the button that is there with a touchscreen. In Safari, the app on the home
screen has its own storage: it does not see what was added or saved in the browser.
`saves.js` takes the saves from one to the other, in a file that the list exports
and imports. The puzzles that were reached go with them, which the engine has in
the settings.

The icon, `icons/icon.svg`, was drawn for this page. The other files in `icons`
are made from it.

Nothing of this is in ScummVM itself, which is taken as it is.

## Building

With the source of ScummVM in `../scummvm-tim`, and the emsdk that its
`dists/emscripten/build.sh` installs:

```Shell
source ../scummvm-tim/dists/emscripten/emsdk-4.0.10/emsdk_env.sh
mkdir -p build && cd build
emconfigure ../../scummvm-tim/configure --host=wasm32-unknown-emscripten --build=wasm32-unknown-emscripten \
	--disable-all-engines --enable-engine=tim --enable-release --disable-tts --disable-cloud \
	--disable-detection-full --disable-translation --disable-hq-scalers --disable-bink
emmake make -j8
cd ..
python3 make_site.py ../scummvm-tim build <folder with the ZIPs of the demos> site
python3 -m http.server 8765 --bind 127.0.0.1 --directory site
```

The demos are not part of this, and that they were free does not mean that
anybody may distribute them. `--only tim-demo` takes just those that are named,
and `--only ''` none.

## Deploy

Cloudflare Pages, connected to this repo. Framework preset: none. Build command:
empty. Build output directory: `public`. Production branch: `main`.

`public` is made here and committed, with the demos that are to be published:

```Shell
python3 make_site.py ../scummvm-tim build <folder with the ZIPs of the demos> public
```

Push the commit of ScummVM that it was built from first: `SOURCE.txt` links to it.
No file may be over 25 MiB.

## License

GNU GPL, version 3 or later, as ScummVM. See `COPYING`.

## Acknowledgments

This began as a viewer of the levels and resources, which is still in the history
of the repository. Many many thanks to @knt47 for his original Python code
[timgres](https://codeberg.org/knt47/timgres)

# clothing-app

A small React app that lists clothing categories (hats, jackets, sneakers, womens, mens) and links each one to a shop route. `/` renders the directory. `/shop/...` renders a page whose heading comes from the path.

It was started with Create React App. The current stack is:

- React `^16.10.2` and React DOM `^16.10.2`
- React Router `^5.1.2` (`react-router-dom`)
- `react-scripts` `3.2.0` (webpack `4.41.0`)
- Dart Sass via the `sass` package (`^1.77.8`, resolved to `1.109.0` in the lockfile)

Styles for the directory, menu items, and homepage are SCSS files.

## Prerequisites

This repository does not set an `engines` field. The commands below were run on Node.js `22.24.0` and npm `10.9.9`. Other Node versions were not tested here. `react-scripts@3.2.0` declares `node >= 8.10` in its own package.

On Node 22, set this before `npm start` or `npm run build`:

```sh
export NODE_OPTIONS=--openssl-legacy-provider
```

`react-scripts` 3 uses webpack 4.41.0, which sets `output.hashFunction` to `md4`. Node 22's OpenSSL rejects that hash unless the legacy provider is enabled. `npm run build` was confirmed with that variable set.

## Scripts

Install from the lockfile. This also runs `postinstall`:

```sh
npm ci
```

Start the dev server (`react-scripts start`). It listens on port `3000` unless `PORT` is set:

```sh
NODE_OPTIONS=--openssl-legacy-provider npm start
```

Run the test suite once. `npm test` (`react-scripts test`) starts a watcher unless `CI` is set or `--watchAll=false` is passed. The non-interactive command that passed here is:

```sh
CI=true npm test -- --watchAll=false
```

That runs `src/App.test.js`, which checks that the app renders inside a router.

Production build (`react-scripts build`), writing output to `build/`:

```sh
NODE_OPTIONS=--openssl-legacy-provider npm run build
```

`package.json` also has `npm run eject` (`react-scripts eject`).

## Sass

The stylesheet dependency is the `sass` package (Dart Sass), not `node-sass`. `react-scripts` 3.2.0 uses `sass-loader` 7.2.0, which loads `sass` when `node-sass` is not installed. The production build compiles the SCSS and prints a Dart Sass legacy-JS-API deprecation warning.

## html-minifier patch

`npm ci` and `npm install` run `node scripts/patch-html-minifier-redos.js`. `react-scripts` 3.2.0 pulls in `html-minifier` through `html-webpack-plugin`. An npm override replaces that package with `html-minifier-terser@7.2.0`, and the postinstall script patches the ReDoS described in GHSA-9wmg-23wv-h297. A successful install prints `patch-html-minifier-redos: protected 5 file(s)`. The script exits with an error if the patch does not apply.

## Known limitations

26 advisories were skipped because the patched releases are breaking major upgrades. Clearing those is pending an upgrade from `react-scripts` 3.2.0 to 5.

This repository has no CI workflows. There is no `.github/workflows` directory.

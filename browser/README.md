# Browser scripts

The scripts that run in readers' browsers, written in TypeScript. Each folder here is served from the `public/`
folder of the same name, at the same address the pages have always loaded:

| Source | Served as | Loaded by |
| --- | --- | --- |
| `essentials/app.ts`, `essentials/guides.ts` | `/essentials/app.js`, `/essentials/guides.js` | the compact pages (`lib/essentials/render.ts`) |
| `equity-analysis/*.ts` | `/equity-analysis/*.js` | One DSD's community stories (`public/equity-analysis/index.html`, served by `app/learn/community-stories/route.dsd.ts`) |
| `equity-toolkit-player/app.ts`, `equity-toolkit-player/rise.ts` | `/equity-toolkit-player/app.js`, `/equity-toolkit-player/rise.js` | One DSD's toolkit player (`public/equity-toolkit-player/index.html`, served by `app/learn/equity-toolkit/route.ts`) |
| `dhs/equity-toolkit-player/app.ts` | `/equity-toolkit-player/app.js` | One DHS's toolkit player, the same page and address; compiled into `public-dhs/`, which replaces the shared file when One DHS is built (`scripts/units/public.mjs`) |
| `ask-voice/*.ts` | `/ask-voice/*.js` | spoken Ask, as AudioWorklet modules (`components/ask-voice.tsx`) |

**Compiling** (`scripts/browser/build.mjs`) only removes the types: each one is replaced by spaces, so the served
script is the source line for line and column for column, with nothing bundled, renamed or rewritten. Classic scripts
stay classic scripts and the worklets stay modules that `audioWorklet.addModule()` loads. It runs before `next build`
and `next dev` (npm `prebuild` and `predev`) and before the tests (`vitest.config.mts`). The served `.js` files are
listed in `.gitignore`: edit the `.ts` file here, never the copy in `public/`.

Only types that can be blanked out are allowed (`erasableSyntaxOnly`): no `enum`, `namespace` or constructor parameter
properties. A class field is declared with an `interface` of the same name, as in `ask-voice/`.

**Type checking**: each folder has its own `tsconfig.json`, because its scripts share one global scope in the page
and must not see another page's names. `npm run typecheck` and `tests/browser-typescript.test.ts` check every folder.
The page data each folder reads (`course-data.js`, `briefs.js`, `readings.js`, `topics.js` and the player's
introductions) stays as data and is checked against the folder's `types.d.ts` as it is. To check one folder by hand:
`npx tsc -p browser/equity-analysis` (after any build or `npm run typecheck`, which prepare the DOM library the
folders use; see `prepareDomLibrary` in `scripts/browser/build.mjs`).

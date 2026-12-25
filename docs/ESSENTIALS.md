# Essentials: the compact pages

Both applications have a compact edition, built from one set of files (`lib/essentials/`). `PAC_UNIT` (`dsd` or `dhs`), at build time and runtime, decides which application's pages are shown (docs/ONE-CODEBASE.md, section 7). One DSD's was based on the Railway release `d6b604251631fe8f0b92b8b2bf06ececc9a645d5` and One DHS's on `de7b8d337012250913506561d7ff9ed6db921f07`.

## What changes on One DHS

A direct visit to Home, Begin with equity, Across DHS, Your work, Communities, Leadership, Learn, Workplace, Topics A–Z, Inside DSD, Amplify Equity, Library or Everyday practice returns a small HTML document. The full version stays available under **Full page** or by adding `?full=1` on existing paths. The compact directory at `/community-briefs` links back to the Minnesota communities collection in the Library. Existing filtered searches, course links, lessons, downloads, role selections, content management and API requests keep their original handlers. The original welcome remains at `/welcome`. The department demonstrations remain at `/user-guide#demonstrations-title`. Direct Home visits open the compact page without a welcome interstitial.

## What changes on One DSD

Both the private preview and this release open **One DSD People, Access and Culture** at the root. The homepage follows One DHS with Your work, Across DHS, Learn and Begin with equity, then the task list and Ask. Workplace leads to Amplify Equity, the employee engagement space, and Inside DSD. Inside DSD keeps its direct link and idea form. The preview also keeps the earlier home.html link and recognizes saved links from its first version.

Home, Your work, Across DHS, Learn, Leadership, Workplace, Communities, Topics A–Z, Begin with equity, Inside DSD, Amplify Equity, Library and Everyday practice each have a compact page. The department directory at /across-dhs uses the same 15 entries as One DHS. Detailed area pages and its Full page link open One DHS. The existing One DSD /areas redirect is unchanged. The full version stays available under **Full page** or by adding `?full=1`. Existing filtered searches, course links, lessons, downloads, role selections, content management and API requests keep their original handlers. The original welcome and walkthrough remain at `/welcome` and `/walkthrough`. Direct Home visits now open the compact page without a welcome interstitial.

## On both

The 15 areas, five equity values, topic index, community directory, job families and all ten practice scenarios come from the application. The original catalog and public media stay in the package. Practice choices stay on the open page. Only selected bookmarks are saved locally. The existing tab-scoped learning pathway is respected. Suggested questions open the full Ask editor as drafts.

Inside DSD uses the original content visibility rules, published updates and same-origin idea endpoint. The private review build does not connect to the database. It lets a reviewer copy an idea and open the live submission form. It never submits an idea automatically. The live site handles detailed resources and Ask in that preview.

## Build and verify

Use separate clean worktrees for the base commit and this branch with Node 24. Install from the lockfile with `npm ci`. In both worktrees run `npm run kb:build` and `PAC_UNIT=dsd npm run build` or `PAC_UNIT=dhs npm run build`. Give the checks below the same `PAC_UNIT`.

```sh
npm run typecheck
npm test
node scripts/essentials/runtime.mjs
node scripts/essentials/smoke.ts
node scripts/essentials/compare.mjs ../before   # a build of the same application
node scripts/essentials/preview.ts
```

The original Dockerfile copies the entire built application into the runtime image. The new final stage copies the staged directory under `output/runtime`. The comparison counts regular files in those two trees, excluding Git metadata, symbolic links and the common base image. It checks the original public files and final catalog by SHA-256. Production image compression and network transfer are separate measures.

Serve `output/essentials` at the root of a static host for portable review. The complete server build still uses the existing database, media and Ask configuration. Leave the canonical forwarder unset on isolated review hosts. Keep production database credentials away from preview deployments. Test publishing and submission with a separate staging database before releasing.

## Accessibility and media

The compact pages keep the agency logo, navy masthead, skip link, keyboard access, labeled forms, native dialogs and direct access to source pages. Browser checks included keyboard dismissal, narrow layouts, filtering and the practice choices. Manual screen-reader verification remains open. Original captions, spoken scripts and media are unchanged. The AVIF photos are generated from the 4K copies in `public/images` by `scripts/essentials/assets.mjs`. Banners offer 888, 1776, 2560 and 3840 pixel widths and tiles offer 400, 800, 1600 and 3840, so phones download small files and large or high-density screens get the 4K copy. The Google Sans Flex subset uses the included OFL license and the source Latin font at optical size 18 and weights 400–750.

## Media and rollout

The compact view is the default on this branch for the matching application. Set `PAC_ESSENTIALS=off` at runtime and restart the service to restore the original welcome page and hub routing. The media fixes remain active. Restore the prior application revision to roll back the entire release.

The Watch and listen menu links to the existing players, transcripts, courses and audio library. Keep the current media bucket settings and `DHS_DSD_ZONE_ORIGIN`. The division service still supplies original courses, captions and videos. Preserve its Google service identity settings when deploying to Cloud Run. Do not replace the production app with the portable review build.

The production build checks original files against `scripts/essentials/original-media.json`. The inventory was calculated from the clean matching release after its audio assembly step. If an approved original changes, review the changed file and its companions before updating the corresponding hash. Never regenerate the inventory automatically from the build being tested.

Three recordings require smaller transfers. The equity policy audio is assembled from the original approved parts. Two division videos retain their existing paths. The media handler streams full downloads and serves at most 8 MiB per open-ended seek. The player requests the next range as needed. Existing storage keys, captions and transcripts are unchanged.

Before routing traffic, identify the live project, service, source revision, unit, existing traffic split and rollback revision. Compare production-only changes against this branch. Build one revision per unit, retain the running service configuration and test with no production traffic first. The change does not require a database migration, an import or a storage move. Check the demonstration videos on One DHS, audio, both equity examples, a course, owner tools and Ask. Confirm playback, seeking, captions and full downloads. Check the original experience via Full page. Keep the prior serving revision available during rollout.

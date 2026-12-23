# Third-party notices

练迹 is an independent project and is not affiliated with or endorsed by OpenGym,
DeepSeek, ExerciseDB, Gym visual, Fontsource, or Lucide.

## exercises-dataset (exercise text)

- Project: <https://github.com/hasaneyldrm/exercises-dataset>
- Pinned commit: `7455efae41b330c265e7cd4b78dfa848e7ce5ebd`
- Used: the **text data only** — English exercise name, body part, equipment,
  target muscle, secondary muscles, and the dataset's Chinese instruction steps.
- Licence for that text/data: MIT (upstream `LICENSE`).
- **Not used:** the repository's GIF animations and thumbnails. Those are media
  © Gym visual, included upstream with separate permission; the upstream
  `NOTICE.md` says cloning the repository does not grant media rights and reuse
  is governed by Gym visual's terms. No Gym visual media is copied, bundled,
  linked, or displayed by this project.
- Generated file: `src/data/exerciseCatalog.json`, produced by
  `scripts/build-exercise-guides.mjs`. All 1,324 exercise IDs in the current
  dataset have Chinese steps; the text is the dataset's built-in translation
  and has not been independently reviewed by a coach.

## OpenGym action-name index

- Project: <https://github.com/DuarteSantos8/openGym>
- Licence: AGPL-3.0-or-later (see upstream `LICENSE` and `NOTICE.md`).
- Source consulted: OpenGym's compact exercise display data
  (`frontend/src/lib/exercises-data.js`, EXDB / EXALIAS) and
  `catalogue/i18n/zh.json`.
- File: `scripts/sources/exerciseNames.json` — a compact id → Chinese name,
  body-part, equipment-label index (6,554 entries) used as the Chinese display
  names when generating `src/data/exerciseCatalog.json` and mapping the 45
  built-in exercise names to catalogue IDs. It is a build-time reference file
  and is not needed by the running app. Upstream notes that original ExerciseDB
  entries are MIT-licensed; the catalogue translations and structure are part of
  the AGPL-3.0-or-later OpenGym project. If redistributing this repository, keep
  this notice and comply with the upstream licences for that index and for the
  derived Chinese names in the exercise catalogue.
- The app no longer connects to OpenGym, stores an OpenGym token, or calls its
  API. No OpenGym backend code is included.

## DeepSeek

- The app talks directly to the DeepSeek OpenAI-compatible chat completions
  endpoint with a user-supplied API key. DeepSeek is a trademark of its owner.
- No DeepSeek SDK or server code is bundled.

## Fonts and icons

- Manrope (via `@fontsource-variable/manrope`): SIL Open Font License 1.1.
- Lucide icons (via `lucide-react`): ISC License.

## Licence of this project

The original source code and CSS in this repository are MIT-licensed (see
`LICENSE`). The third-party mapping data and dependencies retain their own
licences as described above.

## Exercise illustrations

- Illustrations by Greg Priday / [Everkinetic](https://github.com/everkinetic/data/tree/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/src/images-web),
  licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- The WebP files in `public/exercises/` are resized to 560 pixels wide and
  transcoded from the original PNGs. These versions remain under CC BY-SA 4.0.
  For each ID in `src/data/exerciseImages.json`, the original file name is the
  mapped slug followed by `-1.png` or `-2.png`.
- The SVG diagrams (slugs starting with `lianji-`) are original to Lianji. The PNG naming rule above applies only to Everkinetic entries.

## Open Exercises Dataset

[Open Exercises Dataset](https://github.com/laurentwu/open-exercises-dataset)
by Laurent Wu, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Version 0.2.0, commit 02e4fd1a676455a4a7624d8d2d96cb8e2fd59e70.

- The WebP animations in public/poses are unmodified. The static previews in
  public/poses/thumb are resized frames encoded as WebP on white.
- Exercise names, Chinese steps, aliases and taxonomy in src/data/openExercises.json
  are selected, regrouped and renamed for this app. The pose index and
  scripts/sources/openMatches.json map the source slugs to stable exercise IDs.
  Existing exercises retain their previous instructions and source notices.
- No endorsement by the original authors is implied.
- The compatibility map in src/data/poseAliases.json reuses the matching
  animations without replacing either exercise record. essentialGuides.json
  and previewFallback.json contain a selection of the same guide text and
  resized previews for use during network failures. The above credits for
  each underlying source also apply to those copies.

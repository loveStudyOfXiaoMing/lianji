# Third-party notices

练迹 is an independent project and is not affiliated with or endorsed by OpenGym,
DeepSeek, ExerciseDB, Fontsource, or Lucide.

## OpenGym

- Project: <https://github.com/DuarteSantos8/openGym>
- License: AGPL-3.0-or-later (see the upstream `LICENSE` and `NOTICE.md`)
- API reference used for the read-only integration: `api/openapi.yaml` and
  `docs/API_TOKENS.md`, OpenGym 1.4.6 (accessed 2026-12-22).
- `src/data/openGymExercises.ts` is a compact display mapping generated from
  OpenGym's `frontend/src/lib/exercises-data.js` (EXDB / EXALIAS) and
  `catalogue/i18n/zh.json`. It contains Chinese names, body-part labels and
  equipment labels only; it is used to show names for OpenGym routine and
  workout exercise IDs. Upstream notes that the original ExerciseDB entries
  are MIT-licensed; the catalogue translations and structure are part of the
  AGPL-3.0-or-later OpenGym project. If you redistribute this repository,
  keep this notice and comply with the upstream licenses for that data file.
- The app talks to a user-supplied OpenGym instance over its public Token API
  and does not include OpenGym backend code.

## DeepSeek

- The app talks directly to the DeepSeek OpenAI-compatible chat completions
  endpoint with a user-supplied API key. DeepSeek is a trademark of its owner.
- No DeepSeek SDK or server code is bundled.

## Fonts and icons

- Manrope (via `@fontsource-variable/manrope`): SIL Open Font License 1.1.
- Lucide icons (via `lucide-react`): ISC License.

## License of this project

The original source code and CSS in this repository are MIT-licensed (see
`LICENSE`). The third-party mapping data and dependencies retain their own
licenses as described above.

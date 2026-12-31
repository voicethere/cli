# Changelog

All notable changes to `@voicethere/cli` are documented here.

Format based on [Keep a Changelog](https://keepachangelog.com/). Versioning follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- `projects conversation list` and `get` print the tool calls next to the turns (`2 turn(s), 3 tool call(s)`). A speech-to-speech tool call is no longer counted as a turn. When the platform sends no tool call count (an older platform) or could not work it out (`null`), only the turns are printed. `--json` passes `toolCallCount` through unchanged.

## [0.33.0] - 2026-12-30

### Changed

- New projects use `@voicethere/agent` 0.69.0. New `language-switch` projects ask the caller for the language.

## [0.32.0] - 2026-12-27

### Changed

- New projects use `@voicethere/agent` 0.68.0. `voicethere flow import` now also checks the steps behind a trigger: a flow with a step that none of its channels can run is refused. Flows can use the new Instagram node `msg_ignore_comments`.

## [0.31.0] - 2026-12-26

### Changed

- New projects use `@voicethere/agent` 0.67.0, whose default reply cap is 1024 tokens (was 512).

## [0.30.2] - 2026-12-25

### Changed

- New projects use `@voicethere/agent` 0.66.2. The `llm-language-switch` and `llm-board` templates now set `maxOutputTokens` to 1024. The model's hidden thinking counts against the cap, so replies could be cut off at the old value.

## [0.30.1] - 2026-12-25

### Changed

- New projects use `@voicethere/agent` 0.66.1. A flow node with `language` could skip its voice switch after a caller joined or reconnected in another language. It now switches. Agent 0.66.0 added `onCustomerContextChange`, which runs when the customer context of a running session changes.

## [0.30.0] - 2026-12-22

### Changed

- New projects use `@voicethere/agent` 0.65.0. An agent or a flow can answer an Instagram comment with a private message, through `messaging.sendPrivateReply` or the new flow node `msg_private_reply`. `flow import` accepts flows with that node.
- `voicethere org transfer-ownership` works with and without a confirmation code. If the server asks for one, run `voicethere org transfer-ownership request-code` first, then repeat with `--code <code>`.

## [0.29.8] - 2026-12-22

### Changed

- New projects use `@voicethere/agent` 0.64.0, which adds `createRealtimeAgent` for speech-to-speech sessions and the `realtime-agent` template. Agent 0.63.0 added Instagram as a messaging and flow channel.

## [0.29.7] - 2026-12-21

### Changed

- New projects use `@voicethere/agent` 0.62.1. A flow node with `language` could skip its voice switch after a switch that changed only one side, or after an older switch's event arrived late. It now switches the voice in both cases.

## [0.29.6] - 2026-12-21

### Changed

- New projects use `@voicethere/agent` 0.62.0. Flows and code agents can read `trigger.payload`, the data a scheduled, webhook or session-end automation sends with its trigger.

## [0.29.5] - 2026-12-20

### Changed

- New projects use `@voicethere/agent` 0.61.2. It fixes three cases where a flow node with `language` skipped its switch although only speech recognition or only the voice had changed.

## [0.29.4] - 2026-12-20

### Changed

- New projects use `@voicethere/agent` 0.61.1. A flow node with `language` no longer skips its switch when the caller's language was already detected.

## [0.29.3] - 2026-12-20

### Fixed

- `projects create --no-link` no longer writes `.voicethere/config.json`. Before, it replaced the link to another project.

## [0.29.2] - 2026-12-19

### Fixed

- `init --no-install` no longer runs `npm install`.

## [0.29.1] - 2026-12-16

### Changed

- The CLI now uses `@voicethere/agent` 0.61.0, and new workspaces from `init` pin `^0.61.0`. With it, an agent can switch language ID on or off in a live session with `setLanguageId`.

## [0.29.0] - 2026-12-15

### Added

- `source push`, `source restore`, `flow import`, `init` (when it saves your source to the cloud), `build upload` and `deploy` print the API's agent version hint or warning on stderr when the project or build uses an outdated `@voicethere/agent`, or one too old for a trigger entry. Stdout and exit codes are unchanged. `build upload` sends the installed agent version as `agent_version`.

### Changed

- New workspaces from `init` pin `@voicethere/agent` `^0.60.0`.
- The CLI now uses `@voicethere/agent` 0.60.0. `init` offers three more templates: `airline-support`, `whatsapp-voice-or-text` and `telegram-voice-or-text`.
- With `@voicethere/agent` 0.60.0, a flow that switches the voice language speaks a short wait message while the new language starts up, and takes its error path after 25 seconds.
- `flow import` accepts flow files with version 2. Before, it rejected them with `FLOW_VERSION_UNSUPPORTED`.

### Fixed

- `source pull` validates file paths before writing and refuses paths outside the project folder or inside `.git` or `.voicethere`.

## [0.28.0] - 2026-12-13

### Added

- `projects conversation delete <id> --channel whatsapp|telegram` deletes a messaging conversation with its messages and stored media.
- `projects voice-uploads list` and `projects voice-uploads delete` list and delete Telegram voice uploads per conversation, per contact, one by one (`--force`), or the unreferenced ones of a connection (`--unreferenced --connection`, reports `skipped_recent`). Destructive commands ask for confirmation; `--yes` skips it and a non-interactive run without it refuses. These commands need an API key without scopes; a scoped key gets a 403.

## [0.27.1] - 2026-12-08

### Fixed

- `voicethere whatsapp send` no longer requires `--opt-in-source`. It defaults to `api`, the only source an API-key caller can record. `--opt-in-source dashboard` is now rejected before any request is sent, instead of failing with a 400 from the API.

## [0.27.0] - 2026-12-08

### Added

- `voicethere whatsapp send` sends an approved WhatsApp template message, now or at a later time with `--at` (up to 30 days ahead). Pass the recipient with `--to` or `--user-key`, template values with repeatable `--param` and `--param-name name=text`, and the consent you recorded with `--opt-in-source` and `--opt-in-at`. `--idempotency-key` makes retries safe.
- `voicethere whatsapp cancel <messageId>` cancels a message that is still scheduled.

## [0.26.1] - 2026-12-07

### Changed

- Published through npm trusted publishing; releases carry a provenance attestation.

## [0.26.0] - 2026-12-06

### Added

- `voicethere projects npm-registries list`, `set <scope>` and `delete <scope>` map an npm scope such as `@acme` to a private registry for code compiles. `set` takes `--url`, a repeatable `--extra-host` for registries that serve downloads from another host, and `--token-secret <name>`, the name of an existing project secret that holds the registry token. The token itself is never a command argument.

## [0.25.1] - 2026-12-04

### Changed

- The voice catalog is now version 0.23.3, so `voicethere` commands that list voices and models know the current ones.
- 0.25.0 was tagged but never reached npm because the publish failed, so this release also contains everything listed under 0.25.0 below.

## [0.25.0] - 2026-12-04

### Added

- `voicethere init --template flow-agent` now writes the template's test setup: `npm test` runs the flow tests with jest, the jest, supertest and nock dev dependencies are in `package.json`, and `.github/workflows/flow-tests.yml` is created at the project root. A template script never replaces one of the fixed scripts (`build`, `verify`, `deploy` and the others).
- `voicethere canary set --max-flow-error-rate <pct>` and `--flow-error-mode <absolute|delta>` set when a canary aborts itself because of flow errors. `delta` compares with the stable build, `absolute` with the limit alone. `--max-flow-error-rate off` stops the check. `deploy --canary-pods` takes the same two flags.
- `voicethere canary status` prints the flow error rate of the canary and the stable build, with the most common error code. A build with no flow calls shows `No flow calls`. An abort by this check shows as "flow error rate above the limit".

### Changed

- `@voicethere/agent` is now 0.41.0, so new workspaces created by `init` start from that version.

## [0.24.0] - 2026-11-09

### Added

- `voicethere projects voice-advanced` lists and sets the speaker gate tuning keys `speakerGate.splitOnSpeakerChange`, `speakerGate.recheckOnOther`, `speakerGate.recheckMaxWindows`, `speakerGate.threshold`, `speakerGate.enrollSpeechMs`, `speakerGate.checkSpeechMs` and `speakerGate.minCheckSpeechMs`. They show up once the platform returns them; against a platform that does not, `set` types them from the voice engine catalog.
- `set` checks the voice engine's cross-field rules locally, in every `speakerGate.mode`: `speakerGate.recheckMaxWindows` 1 is rejected while `speakerGate.recheckOnOther` or `speakerGate.splitOnSpeakerChange` is on, and `speakerGate.checkSpeechMs` must be at least `speakerGate.minCheckSpeechMs`. The error carries the engine's message. The server stays the final check.

### Changed

- `speakerGate.threshold` must be above 0 and below 1; 0 and 1 are rejected as outside the engine range. `list` shows such a range in parentheses.
- `@node-webrtc-rust/voice-catalog` is now 0.18.2.

## [0.23.0] - 2026-11-08

### Changed

- `voicethere projects voice-advanced` no longer carries its own list of keys, defaults and ranges. The platform returns the definitions, and the voice engine facts (type, whole numbers, allowed values, range) come from `@node-webrtc-rust/voice-catalog` 0.18.0. A new setting shows up in `list` and works with `set` without a CLI update. Against a platform that does not return definitions yet, `set` takes the type from the project's current defaults and the server validates the value.
- `list` shows the defaults the platform returns. Platforms that return definitions show the values the runner uses with no override (`vad.threshold` 0.05, `vad.minSpeechDurationMs` 200, `vad.speechPadMs` 500, `tts.postUtteranceSilenceMs` 1750).
- `@node-webrtc-rust/voice-catalog` is now 0.18.0, which is licensed BUSL-1.1.
- `set` no longer checks the shape of the JSON text settings (`voice.profilesByLanguage`, the wait and ready message texts) locally; the server rejects bad input.

## [0.22.0] - 2026-11-06

### Added

- `voicethere source history` lists the saved versions of a project's Code workspace, as a table or with `--json`. `voicethere source diff <from> [to]` prints what changed between two versions, and `voicethere source restore <revision>` brings one back after a confirmation (`--yes` skips it and is required without a terminal). `voicethere source push --message <text>` stores a note of up to 200 characters with the version. These commands need a platform release that includes source history.

## [0.21.1] - 2026-11-06

### Fixed

- `voicethere projects voice-advanced` defaults match the dashboard: `vad.minSilenceDurationMs` 1100, `vad.sttGateHoldMs` 400 and the language switch wait texts.

## [0.21.0] - 2026-11-06

### Added

- `voicethere projects voice-advanced set` accepts the speaker gate settings `speakerGate.mode` (`disabled`, `auto`, `manual`), `speakerGate.bargeIn` (`caller_only`, `anyone`) and `speakerGate.suppressShortBargeIn`, and the adaptive VAD: `vad.provider adaptive` with `vad.adaptive.noiseMarginDb` (0 to 30), `vad.adaptive.useSpeechLevel` and `vad.adaptive.stuckActiveMs` (1000 to 60000). `list` prints them too.

### Changed

- `@voicethere/agent` is now 0.29.1, so new workspaces created by `init` start from that version.

## [0.20.1] - 2026-11-04

### Fixed

- `voicethere flow import` now accepts a mocks file whose route case uses the path `none` or a recorded classifier error such as `LLM_CLASSIFIER_NO_CALL`. Before, `none` was rejected as an unknown path.

### Changed

- `@voicethere/agent` is now 0.28.0, so new workspaces created by `init` start from that version.

## [0.20.0] - 2026-11-04

### Added

- `voicethere flow export [--project <id>] [--out voicethere.flow.json]` saves the project's conversation flow (and its mocks file, if there is one) to disk.
- `voicethere flow import <file> [--project <id>]` checks the flow on your machine first and only then saves it to the project. An invalid flow prints one line per error (node, path, code, message) and sends nothing. If `voicethere.flow.mocks.json` sits next to the flow file, it is checked against the flow and uploaded with it; without one, the project's mocks stay as they are. If the project changed in the meantime, the command asks you to export again.

### Changed

- `@voicethere/agent` is now 0.26.0, so new workspaces created by `init` start from that version.

## [0.19.0] - 2026-11-03

### Added

- `projects secrets create <name> --value-stdin` reads the secret value from stdin, so it stays out of process lists. The positional value is now optional; passing both or neither is an error.

## [0.18.5] - 2026-11-02

### Added

- `projects voice set` accepts `mistral` for STT and TTS (voice catalog 0.13.4).

## [0.18.4] - 2026-11-02

### Added

- `projects session-settings` supports `idle_timeout_chat_activity` (default off): when on, a typed chat message resets the idle timer even if `idle_timeout_dc_inbound` is off. Keepalives never count.

## [0.18.3] - 2026-10-30

### Changed

- The release job now waits for the npm registry and skips a version that is already published.

## [0.18.2] - 2026-10-28

### Added

- `projects session-settings` supports `max_session_close_reason`: the text the client shows when a session ends at the time limit (at most 200 characters; `set max_session_close_reason ""` resets it to the default message).
- `projects session-settings` supports `max_session_minutes` (0 = no limit, up to 1440): a session ends after that many minutes.

### Changed

- `projects voice-advanced` accepts only `energy` for `vad.provider`. `silero` is no longer offered.

## [0.18.1] - 2026-10-27

### Added

- `projects conversation get <sessionId> --tool-calls` also lists the session's tool calls as `tool <name> (<ms> ms)` lines, with `error` when the call failed. Without the flag the output is unchanged.

## [0.18.0] - 2026-10-26

### Added

- `projects services list|show|set|delete|rotate-token` manage project services (your own container images). On update, flags you leave out keep their current value.
- `projects registry-credentials list|set|delete` manage credentials for private registries. `set` reads the password from stdin only.
- `services build <name> --push <repo:tag>` builds and pushes an image with local Docker buildx (linux/amd64 by default) and sets the service to the pushed digest. Only the image reference is sent to VoiceThere.

## [0.17.1] - 2026-10-25

### Changed

- `canary status` prints `Previous version: finishing its calls` or `Previous version: stopped`, and `--json` output includes `previous_version_draining` (`null` when unknown).
- When the previous version is still finishing its calls, starting a canary fails with a message to run `voicethere canary status` and retry once it has stopped.

## [0.17.0] - 2026-10-24

### Added

- Canary deployments for Advanced and Ultimate projects: `deploy --build-id <id> --canary-pods <n>` runs a build on a whole number of pods and gives it the same share of new sessions. Calls in progress are never moved. `--routing customer-context --context-field <name>` sends sessions to the canary by a customer context field instead of by share. A canary deploy needs `--build-id` and the default `drain` mode.
- `canary status|set|auto-abort|promote|abort` inspect and manage the running canary. `canary set --pods <n>` resizes it, `canary promote` makes it the stable build, `canary abort` sends new sessions back to the stable build. `promote` and `abort` ask for confirmation; `--yes` skips the prompt and is required without a terminal.
- Auto-abort is on by default. `--auto-abort-rate <percent>` and `--auto-abort-min-sessions <n>` set the threshold on deploy, `canary auto-abort --rate <percent> --min-sessions <n>` changes it, and `--no-auto-abort` or `canary auto-abort --off` turns it off.
- `deployments metrics [--project <id>] [--since 30m|24h|7d] [--json]` lists, for each build that ran sessions in the window, the sessions, failed sessions, failure rate and the most common failure reasons. The default window is `24h`.

## [0.16.10] - 2026-10-21

### Fixed

- When the API or a proxy in front of it answers with a page that is not JSON (an HTML gateway or timeout page), commands no longer print `Unexpected token '<', "<!DOCTYPE "... is not valid JSON`. They print the method, path, HTTP status and the page title, for example `Unexpected non-JSON response from GET /api/v1/deployments/<id> (HTTP 524): ... 524: A timeout occurred`.
- Reads (`GET`), including the `deploy --wait` and `undeploy --wait` polls, retry such a 5xx page with the same bounded backoff as a 502/503/504. Writes (`POST`, `PUT`, `PATCH`, `DELETE`) are no longer resent after a 5xx or after a connection drop once the request was sent, so a deploy is never queued twice. A write is retried only when the connection was refused before anything was sent.

## [0.16.9] - 2026-10-20

### Changed

- The built-in speech provider is now `voicethere`. `voice set --stt-provider` and `--tts-provider` accept it, and help and output show it. `local-sherpa` is still accepted and works against platforms that have not switched yet.

## [0.16.8] - 2026-10-18

### Added

- `deploy --wait` says whether a failed deploy needs a fix in your agent or a ticket to support. A failure in your agent prints the reason and the command that lists your agent logs. A failure on our side prints the support address with the deployment, project, build, code, trace id and time to send. While a deploy is retried automatically, it prints one line for each attempt.
- `deployments show` prints a `Failure:` line under the header, and no longer repeats the raw error code on the "Deploy failed" step when the API gives the failure details.

### Changed

- `@node-webrtc-rust/voice-catalog` 0.11.5 (complete documented TTS voice lists per vendor).

## [0.16.7] - 2026-10-18

### Added

- `projects voice set` accepts `fishaudio` (Fish Audio) as an STT and TTS provider.
- `deployments list` shows who started each deployment (By column); `deployments show` prints a Requested by line.

## [0.16.6] - 2026-10-17

### Added

- `deployments list` and `deployments show`: the history of a project's deploys, with a UTC timeline for each: when it was requested, when new calls moved to the new version, when the previous version finished its calls, and how it ended.

## [0.16.5] - 2026-10-17

### Changed

- `deploy --mode force` ends calls in progress right away (use for urgent fixes); `--mode` now rejects values other than `drain` and `force`.

## [0.16.4] - 2026-10-16

### Added

- `projects voice-advanced` — `debug.ttsTextTrace` (on/off). While on, each agent reply's text and the text the voice engine received are written to your agent logs; it switches off 24 hours after you turn it on. Applies on the next deploy.

## [0.16.3] - 2026-10-16

### Added

- `projects voice-advanced` — `tts.sentenceCase` (`auto` default, `off`). With `auto`, the first letter after a period, `!` or `?` is uppercased in the text the voice engine receives, so the period becomes a sentence break; your text is unchanged everywhere else. Applies on the next deploy.

## [0.16.2] - 2026-10-13

### Changed

- Dependency: `@voicethere/agent` **0.9.8**. `voicethere init` workspaces pin `^0.9.8`.
- `voicethere init --help` lists each template with its name and a one-line summary (from the template registry in `@voicethere/agent` 0.9.8).

## [0.16.1] - 2026-10-13

### Changed

- Dependency: `@voicethere/agent` **0.9.7**. Workspaces created by `voicethere init` now pin `^0.9.7`, and `init --template language-switch` writes the updated template. When the new language's speech models are not ready, the agent tells the caller it is switching, tries once more after 20 seconds, and if that also fails says the language isn't available and carries on in the current one.

### Removed

- Removed `agent_child_ipc_debug` from project settings (no longer customer-configurable).

## [0.16.0] - 2026-10-09

### Added

- **`projects metrics overview|sessions|agent|voice`** — read the project metrics from the terminal. Each takes `--project`, `--period` (`1h|6h|24h|7d|30d|mtd`; `voice` accepts `1h|6h|24h|7d`) or `--start <ISO> --end <ISO>`, and `--json` for the raw response. `sessions` prints totals and a "Failures by reason" table, `agent` the top errors, `voice` p50/p95/p99 per latency block.
- **`sessions list`** — `--failed`, `--reason <key>` (implies `--failed`), `--from <ISO>`, `--to <ISO>` and `--json`.
- **`projects logs list`** — `--from <ISO>` and `--to <ISO>`.

## [0.15.3] - 2026-10-08

### Added — `connection.reconnectWindowSec` (15–30 s) for `projects voice-advanced`.

## [0.15.2] - 2026-10-07

### Added

- **`projects voice-advanced`** — `tts.phraseCache` (boolean, default `true`). Set it to `false` to have the agent runner synthesise every reply fresh instead of replaying repeated replies from memory; applies on the next deploy.

## [0.15.1] - 2026-10-05

### Added

- **`projects voice-advanced`** — `languageId.autoSwitch.readyMessage.minSwitchMs` (0–15000 ms, default 2000, 0 = off) and `languageId.autoSwitch.readyMessage.texts` (JSON map of language code to text, up to 300 characters each) for the short "Okay, let's continue in <language>." message after a slow language switch.

### Changed

- **Naming** — the built-in speech vendor is now called "VoiceThere" in help and output (`voice catalog` headings, `--stt-model` / `--tts-model` help, model prompts). The vendor id stays `local-sherpa`.
- **`projects voice-advanced`** — updated descriptions for `languageId.autoSwitch.waitMessage.mode` (whether the switch may interrupt the caller) and `languageId.autoSwitch.enabled` (requires VoiceThere for both speech-to-text and text-to-speech).

## [0.15.0] - 2026-10-04

### Added

- **`projects voice-advanced`** — language switch wait settings: `languageId.autoSwitch.waitAudio` (`buffer_replay` or `first_utterance`), `languageId.autoSwitch.waitMessage.mode` (`end_of_utterance`, `immediate`, `off`), `languageId.autoSwitch.waitMessage.skipWhenReady`, and `languageId.autoSwitch.waitMessage.texts` (JSON map of language code to text, up to 300 characters each).
- **`projects voice-advanced`** — `languageId.timing` (`early`, `end_of_utterance`, `continuous`; default `early`): when the spoken language is identified. `early` runs once as soon as `minSpeechMs` of speech is buffered, while the caller is still talking.
- **`projects voice-advanced`** — `voice.profilesByLanguage` and the wait texts are checked for JSON shape before the request is sent.

### Changed

- **`projects voice-advanced`** — `languageId.minSpeechMs` now defaults to 1500 (range still 1000–5000), matching the dashboard.
- **`projects voice-advanced`** — `languageId.autoSwitch.finalHoldMs` now defaults to 5000 and accepts up to 10000, matching the dashboard (it was 500 and 1500 in the CLI).

### Removed

- **`projects voice-advanced`** — `voice.expectedLanguages`. Only the boot STT/TTS pools start warm now. Pools for other languages start when a switch needs them, and the per-language models come from `voice.profilesByLanguage`.

## [0.14.9] - 2026-09-29

### Added

- **`projects voice-advanced`** — `languageId.autoSwitch.*` settings: `enabled`, `replayLastUtterance`, `finalHoldMs`, `minDwellMs`, `confirmUtterances`, and `switchVoice` for LID-driven STT/TTS language switches (defaults match dashboard; `enabled` is off until set).
- **`projects voice-advanced`** — `voice.expectedLanguages`, `voice.allowedLanguages`, and `voice.profilesByLanguage` (JSON per-language STT/TTS presets) for multi-language voice projects.

## [0.14.8] - 2026-09-28

### Fixed

- **Node 22+ ESM login** — load `@node-webrtc-rust/voice-catalog` via `require()` so `voicethere login` and every other command work. The catalog’s ESM build still imports JSON without `with { type: "json" }` (`ERR_IMPORT_ATTRIBUTE_MISSING`).

## [0.14.7] - 2026-09-28

### Added

- **`@node-webrtc-rust/voice-catalog` 0.9.16** — `VoiceProviderId` and offline STT/TTS provider fallbacks come from the published allowlist (no duplicated id lists). Dashboard Voice settings remain the source of truth at runtime.

## [0.14.6] - 2026-09-27

### Changed

- **`api-keys create --kind client`** — binds the key to the linked project in `.voicethere/config.json` when `--project-id` is omitted. `--project-id <uuid>` overrides that linked project.

## [0.14.5] - 2026-09-21

### Added

- **`source download -o`** — download the saved Code workspace as a zip. `--project <uuid>` skips a linked `.voicethere/config.json` (same flag as `deploy`).
- **`build download -o`** — download a compiled `agent.js`. Defaults to the active build, else the newest passed build; `--build-id` and `--project` override.

## [0.14.4] - 2026-09-21

### Added

- **`build upload --print-id`** — print only the new build UUID on stdout (progress stays on stderr) so CI can `BUILD_ID=$(voicethere build upload --print-id)` and pass `"$BUILD_ID"` to `build promote` or `deploy --build-id`.
- **`voicethere init --template`** — accept every product template from the installed `@voicethere/agent` registry (including `webhooks` and `webhooks-redis`) plus `blank`. `init --help` lists the live ids and links to https://github.com/voicethere/agent/tree/main/templates.

### Changed

- README CI / release examples capture `$BUILD_ID` with `--print-id` instead of `<build-uuid>` placeholders (those are stdin redirects in bash).
- `build validate` reports success on stderr so `--print-id` stays a single-line UUID even when local verify runs.

## [0.14.3] - 2026-09-20

### Changed

- Dependency: `@voicethere/agent` **0.8.0** (runtime verify). Customer `init` workspaces pin `^0.8.0` and seed `templates/<id>/` sources (`echo/agent.ts` instead of `echo.ts`).
- **`voicethere init --template`** — add `world-sync`, `world-sync-binary`, and `spatial-showcase` (same ids as dashboard create).

## [0.14.2] - 2026-09-20

### Added

- **`projects widget set --position`** — eight named corners/edges plus `custom`. Config types include optional `positionOffset`, `customCss`, and nested `theme.chat`.

## [0.14.1] - 2026-09-15

### Fixed

- **`deploy --wait` timeout** — timeout errors now include the last deploy job error after `(last status=…)` (voicethere/cli#88).

## [0.14.0] - 2026-09-10

### Added

- **`voicethere init [dir]`** — scaffold a local npm agent workspace from a platform template (default `echo`), optionally create a linked cloud project, write `.voicethere/config.json`, and seed the dashboard Code workspace. Flags: `--name`, `--slug`, `--template`, `--local-only`, `--no-install`, `--force`.
- **`voicethere source push`** / **`source pull`** — upload or download Code workspace sources (`.ts`, `.tsx`, `.js`, `.json`, `.d.ts`) with optimistic revision on push.
- **`createProject` API client** — optional `template` field on `POST /projects`.

## [0.13.2] - 2026-09-03

### Added

- **`projects voice-advanced`** — `noiseSuppression.enabled` (boolean, default true) to toggle inbound RNNoise on Voice / Voice+Data projects.
- **`projects session-settings`** — `stt_enabled` (boolean) to disable STT for a project’s sessions.

## [0.13.1] - 2026-09-01

### Changed

- **`projects subscription set`** and **`projects subscription show`** — print compact JSON (project id, subscription identity, and per-mode capacity limits) instead of the full entitlement snapshot (`settingGrants`, Stripe ids, millicredits, catalog revision).

## [0.13.0] - 2026-08-31

### Added

- **`projects widget`** — `show`, `set` (merge draft flags), and `deploy` (publish to CDN; `--wait` polls until published or failed).

## [0.12.8] - 2026-08-30

### Changed

- **`deploy --wait` / other poll timeouts** — timeout errors include the last observed job status (`queued`, `active`, or `none`), e.g. `Timed out after 600000ms waiting for deployment <id> (last status=queued)`.

## [0.12.7] - 2026-08-26

### Fixed

- **`build validate`** — run the installed `@voicethere/agent` CLI via `node` instead of `npx`, so machines with another `agent` binary on PATH (e.g. Cursor’s CLI) no longer fail with `unknown option '--no-build'`.

### Changed

- Dependency: `@voicethere/agent` **^0.5.1** (runtime dependency for bundle verify).

## [0.12.6] - 2026-08-26

### Added

- **`projects settings`** — list and set `webhooks_enabled` (toggle inbound HTTPS webhooks for a project).

## [0.12.5] - 2026-08-25

### Fixed

- **Session recording WAV/MP3 conversion** — bundle `ffmpeg-static` so conversion works without a system `ffmpeg` install (`FFMPEG_PATH` still overrides; PATH is last resort).

## [0.12.4] - 2026-08-25

### Changed

- **`projects settings set`**, **`session-settings set`**, **`billing-settings set`**, **`voice-advanced set`**, and **`voice set`** — print only the updated key(s) as `key=value` (same style as `list`), not the full settings JSON. **`voice-advanced reset`** prints `reset=defaults`.

## [0.12.3] - 2026-08-24

### Added

- **`sessions recording --format <opus|wav|mp3>`** — when using `--output`, download stored Opus/Ogg from the API and write WAV (default when the path has no extension), MP3, or raw Opus. Infer format from `.wav`/`.mp3`/`.opus`/`.ogg` when `--format` is omitted. Conversion uses system `ffmpeg` (`FFMPEG_PATH` or PATH; optional `ffmpeg-static` if installed).

## [0.12.2] - 2026-08-24

### Fixed

- **`sessions recording --wait`** — treat HTTP 404 / “Session recording not found” as retryable while polling (runner finalizes after session teardown); other errors still fail immediately.

## [0.12.1] - 2026-08-24

### Added

- **`sessions recording delete <sessionId>`** — delete a session’s conversation recording (`DELETE` control-plane API).

## [0.12.0] - 2026-08-23

### Added

- **`projects session-settings`** — `conversation_recording_enabled` and `conversation_recording_metered_overage_enabled` (bool) for opt-in conversation audio recording and overage mode.
- **`projects billing-settings list|set`** — subscription overage toggles and budget cap (`conversation_recording_metered_overage_enabled`, agent-log overage, budget cap).
- **`sessions recording <sessionId>`** — download a session’s conversation recording (`--wait`, `--output`, `--json`).

## [0.11.0] - 2026-08-12

### Changed

- Default API base is now `https://app.voicethere.io/api/v1` (production). Staging/custom hosts via `VOICETHERE_API_BASE` or `login --api-base`.

## [0.10.0] - 2026-08-09

### Added

- **HTTP retries** — control-plane API calls (`VoicethereApi` / `UserApi`) retry transport failures (`fetch failed`, connection resets/timeouts) and gateway **502/503/504** with fixed backoff: 500ms, 1s, 2.5s, 5s, 15s, 30s, 60s (8 attempts max).
- **`error_id` on CLI errors** — when the platform returns a unified AppError envelope, stderr prints `error_id` and `request_id` via `formatCliError` for support correlation.

## [0.9.0] - 2026-08-04

### Removed

- **`voicethere projects errors list`** — session failures are browsed via **`projects logs list --severity error`** (or `--level error`). Errors persist in agent logs with `fields.kind = session_error`, `fields.projectId`, `fields.sessionId`, and message prefix `[CODE]`.

### Changed

- **`projects logs list`** — documents `--severity` as alias for `--level`; E2E smokes assert session errors through this filter.

## [0.8.0] - 2026-08-03

### Added

- **`projects conversation export`** — async JSON export (`POST/GET …/conversation/exports`) with `--session`, `--q`, `--all`, time-window flags (`--period`, `--from`, `--to`), `--wait`, and `-o/--output`.
- **`projects conversation list` / `search`** — `--period`, `--from`, `--to`, and list `--cursor` for API parity with the control plane.

## [0.7.1] - 2026-07-31

### Changed

- Default **`tts.speed`** is now **0.9** (was 0.85).

## [0.7.0] - 2026-07-31

### Added

- **`voicethere usage`** / **`projects usage show`** — project and org usage credit dashboards (`GET /projects/:id/usage`, `GET /org/usage`) with period/bucket filters.
- **`projects conversation`** — `list`, `get <sessionId>`, and `search <query>` for stored voice transcripts (`GET /projects/:id/conversation?q=`).
- **`projects session-settings`** — `conversation_history_enabled` (bool, default `true`). Turn off to stop storing new STT/TTS conversation transcripts for a project.

### Changed

- Default **`tts.speed`** is now **0.85** (was 0.6).
- Dependency: `@voicethere/agent` **^0.2.17**.

## [0.6.0] - 2026-07-30

### Added

- **`projects voice-advanced set tts.speed`** — Sherpa Piper speaking-rate (0.2–2.0, default 0.6), editable on every subscription tier. Also documents **`tts.postUtteranceSilenceMs`** in CLI help/list.

## [0.5.0] - 2026-07-29

### Added

- **`projects voice catalog`** — lists live Sherpa STT/TTS models from `GET /api/v1/voice/sherpa-models` (no hardcoded model ids). Use `--json` for the full `/voice/models` provider payload.
- **`projects voice set --interactive`** — prompts for STT/TTS providers and Sherpa model ids from the control-plane catalog; validates `--*-model-id` against the fetched list.

### Changed

- Voice model selection is driven by the platform catalog so new NFS-preloaded voices (Lessac high, GLaDOS high, etc.) appear without a CLI release.

## [0.4.1] - 2026-07-29

### Fixed

- **Device-login poll Retry-After clamp** — raise `POLL_RETRY_AFTER_MAX_MS` from 5s to 30s so browser login honors platform `slow_down` intervals (up to 30s). A 5s cap under-waited the server, kept resetting `last_polled_at`, and could time out after approve without ever minting a key.

## [0.4.0] - 2026-07-25

### Added

- **Browser device login (default `voicethere login`)** — opens the dashboard approval page, polls for confirmation, and stores a personal API key (`vthu_`) with `active_org_id`. Emits machine-readable `voicethere-login:*` lines for automation (status, verification URL, user code, active org — never the device code or API key).
- **`--force` / `--no-open`** — force a new authorization; print URL/code without opening a browser.
- **Existing-credential skip** — when saved (or env) credentials still work, login exits without starting another authorization. With a linked `.voicethere/config.json` project, accessibility of that project is required before skip.
- **Linked-project check after approve** — verifies the returned personal key can access the configured project; on mismatch, leaves project config unchanged and reports clearly.

### Changed

- **Credentials model** — file may hold org/project `api_key` and/or personal `user_api_key`; writes remain atomic with mode `0600`. Environment variables (`VOICETHERE_API_KEY`, `VOICETHERE_USER_API_KEY`, `VOICETHERE_API_BASE`, `VOICETHERE_ORG_ID`) take precedence over the file. Browser login clears a stored dashboard cookie **and any file `api_key`**, leaving an interactive personal-key state; `login --api-key` / env org keys remain the CI path.
- **Linked-project verification** — after browser approve, verifies the linked project with the minted `vthu_` + `active_org_id` before emitting machine `completed`; failure exits nonzero without rewriting `.voicethere/config.json`.
- **Env override guard** — browser login aborts before minting when `VOICETHERE_API_KEY` or `VOICETHERE_USER_API_KEY` is set (saved keys cannot override env).
- **API client selection** — personal keys send `x-voicethere-org-id`; org/project keys (`vth_` / `vthc_`) remain preferred when present for automation.

### Security

- Device authorization uses hashed device/user codes server-side; the CLI never writes secrets into `.voicethere/config.json`. `--force` replaces local credentials only and does not revoke other devices.

## [0.3.17] - 2026-07-24

### Changed

- **Deploy and deletion `--wait` polling** — adaptive jittered backoff (1×→2×→3×→5× of the base interval, reset on status/step progress) for `deploy`, `undeploy`, `projects delete`, and `account deletion` waits. Reduces API traffic during long-running jobs.

## [0.3.16] - 2026-07-20

### Added

- **`voicethere projects logs list`** — list searchable customer agent logs for a project or `--session` (filter session failures with `--severity error`).

## [0.3.15] - 2026-07-17

### Added

- **`voicethere projects delete --wait`** — when staging/production queues async project deletion (`202` + `job_id`), poll `GET /projects/:id/deletion/:jobId` until completed or failed (same pattern as `deploy --wait` / `undeploy --wait`).

## [0.3.14] - 2026-07-10

### Added

- **Terms of Service gate** — when the platform returns `NWRTC_TOS_NOT_ACCEPTED`, CLI commands print a clear error with the dashboard `/accept-tos` URL instead of a generic API failure. Applies to org and user API clients.

### Changed

- **`projects session-settings` help** — clarify `idle_timeout_voice_activity` and `idle_timeout_dc_inbound` descriptions to match the platform dashboard (when each idle-reset behavior is on or off).

## [0.3.13] - 2026-07-08

### Fixed

- **`voicethere login --user-api-key`** — clear stored `active_org_id` when a new user API key is provided so ephemeral org setup (e.g. E2E) does not inherit a prior org selection.

## [0.3.12] - 2026-07-08

### Added

- **`voicethere login --user-api-key`** — store personal API key (`vthu_`) for org/account commands (`VOICETHERE_USER_API_KEY` env override). Persists `active_org_id` when using `orgs use`.
- **`voicethere orgs list` / `orgs use`** — list organizations and set the active org (user API key or legacy dashboard cookie).
- **`voicethere org transfer-ownership`** — transfer org ownership to another member (user API key).
- **`voicethere account deletion preview|request-code|confirm`** — account deletion flow via user API key.
- **`voicethere account deletion confirm --wait`** — poll until account teardown completes or fails.
- **`voicethere login --dashboard-cookie`** — legacy browser Cookie header (`VOICETHERE_DASHBOARD_COOKIE`); prefer `--user-api-key`.

## [0.3.11] - 2026-07-07

### Added

- **`voicethere projects errors list --json`** — machine-readable session error rows for automation and E2E smoke tests.
- **Tests** — Vitest coverage for JSON and table output modes on `projects errors list`.

## [0.3.10] - 2026-07-05

### Changed

- **`voicethere projects subscription set none`** — restore clearing project subscription assignment (projects may exist unassigned; cloud deploy requires an assigned subscription on the platform).
- **`voicethere build promote`** — success message now points to `voicethere deploy --wait` for cloud rollout.

### Fixed

- Reverts the CLI restriction that blocked clearing subscriptions (shipped briefly after 0.3.9).

## [0.3.9] - 2026-07-03

### Added

- **`voicethere projects subscription list`** — list organization subscriptions (tier, status, assigned project).
- **`voicethere projects subscription show`** — show the subscription assigned to a project (JSON).
- **`voicethere projects subscription set <subscriptionId>`** — assign a subscription to a project, or pass `none` to clear.
- **Subscription API client** — `listSubscriptions`, `getProjectSubscription`, and `setProjectSubscription` on the platform API wrapper.
- **`mode` project setting** — `voicethere projects settings list` / `set` now supports runner mode (`voice`, `data`, `voice+data`).

## [0.3.8] - 2026-06-28

### Changed

- Release 0.3.8 version bump.

## [0.3.7] - 2026-06-26

### Added

- `billing_started_at` on session API types and `voicethere sessions billing` output (text + `--json`)

## [0.3.6] - 2026-06-22

### Added

- `voicethere projects voice-advanced list` — read resolved VAD, barge-in, and speech-event settings
- `voicethere projects voice-advanced set` — update one dotted key (apply on next `deploy --wait`)
- `voicethere projects voice-advanced reset` — clear all advanced voice overrides
- `--help` on `voice-advanced` documents every key, default, range, and enum values

## [0.3.5] - 2026-06-20

### Added

- `voicethere projects settings list` / `set` — `shared_child_per_session` and `agent_crash_policy` runner settings
- `voicethere projects errors list` — session error rows for a project (optional `--session` filter)

### Changed

- `agent_crash_policy` set accepts `disconnect_all` or `restart_child` (enum, not boolean)

## [0.3.4] - 2026-06-19

### Added

- `voicethere projects session-settings list` — read WebRTC idle timeout and crash error message settings
- `voicethere projects session-settings set` — update one setting (apply on next `deploy --wait`)
- `--help` on `session-settings` documents every key, default, range, and billing notes

### Changed

- CLI `--version` reads from `package.json` (was stuck at 0.2.2 in help output)

## [0.3.3] - 2026-06-19

### Added

- `voicethere projects voice catalog` — list STT/TTS providers, Sherpa models, and required credential keys
- `voicethere projects voice show` — read project voice settings (vendors, models)
- `voicethere projects voice set` — update STT/TTS vendors and models (apply on next `deploy --wait`)

## [0.3.2] - 2026-06-19

### Added

- `voicethere sessions list` — paginated voice session list for a project
- `voicethere sessions billing` — billable seconds and status for one orchestrator session id

### Changed

- Sessions list API returns `{ sessions, start, end, count }` with a 50-row page cap; CLI prints a page footer

## [0.3.1] - 2026-06-16

### Changed

- Dev dependency `@voicethere/agent` **^0.1.9** (CJS `default`/`require` export conditions for `./verify` — aligns with platform workers and local verify under tsx)

## [0.3.0] - 2026-06-15

### Added

- `voicethere deploy --wait` — poll platform deploy job until cluster rollout completes or fails
- `voicethere undeploy --wait` — remove runner pools for a project and optionally wait for completion
- `voicethere projects environment` — list, view, upsert, delete agent env vars for a project
- `voicethere projects secrets` — list, create, delete encrypted project secrets
- `voicethere projects settings list|set` — read/update runner pool settings (`warm_pool_enabled`, idle timeout, etc.)
- `voicethere api-keys list|create|revoke` — manage admin and client API keys from the CLI

### Changed

- Dev dependency `@voicethere/agent` ^0.1.7 (echo + echo-dc templates for local verify)

## [0.2.2] - 2026-06-14

### Added

- `voicethere projects delete --force` — remove a project from the control plane

### Changed

- Verbose path logging on stderr for debugging linked project/bundle resolution

## [0.2.0] - 2026-06-12

### Changed

- **Breaking:** primary identifiers are positional args instead of flags:
  - `projects create <name>` (was `--name`)
  - `projects use [projectId]` (was `projects use --project`; interactive picker in a TTY when omitted and no local config)
  - `build validate [file]`, `build upload [file]`, `build list`, `build promote [buildId]` (removed `--file` / `--project` overrides)
- Build commands use the **active project** from `.voicethere/config.json` automatically — no per-command project id
- `projects use` with no args reuses an existing `.voicethere/config.json` when present (validates with the API and refreshes metadata)
- `build promote` with no build id opens an interactive build picker in a TTY
- Optional bundle arg defaults to config `bundle` or `dist/agent.js`; bundle paths resolve relative to the linked repo root
- Commands log resolved paths on stderr at startup (`[voicethere] bundle: …`, `project: …`, etc.)

## [0.1.0] - 2026-06-12

### Added

- `voicethere login` — store API key and API base URL
- `voicethere projects` — list, create, `use` (link repo), `show`
- `.voicethere/config.json` — commit project id and default bundle path (no secrets)
- `voicethere build validate` — `@voicethere/agent` sandbox verify
- `voicethere build upload -m "…"` — store build in history with optional message
- `voicethere build list` — uploaded builds with id, time, status, active flag, message
- `voicethere build promote <buildId>` — set active build via control plane promote API
- `voicethere deploy` — reserved stub (cluster rollout coming later)

### Changed

- MIT license (copyright A KIRILYUK LLC)
- Public README and user-facing docs (no internal milestone references)

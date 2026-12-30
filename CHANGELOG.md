# Changelog

All notable changes to this project will be documented in this file.

## [1.2.2] - 2026-12-29

### Fixed

- n8n no longer shows an error for a correct EUrouter key. The key check now uses `/key` instead of `/credits`, which only accepts management keys.
- Removed the Data Residency option "European Economic Area", because EUrouter refuses every request that uses it. If a workflow still has it, choose another option.
- The Chat Model list shows only models that can chat, and the Embeddings list only models that can embed.
- A management key now gives a clear message, because it can't call models.
- Embeddings are sent 16 documents at a time by default instead of 512, because some providers refuse large batches. Raise Batch Size if your provider allows it, for fewer requests.
- Strip New Lines and the timeouts now use the defaults that the node shows. Existing vector stores keep working. Index again if you want all vectors made the same way.
- Provider names work in any letter case, and an Only Use Providers list without a name gives an error instead of no limit.
- An App Title with letters such as Ł no longer breaks chats. It is now used only together with an App URL.
- A token limit of 0 now means the model's default.
- The texts now say that app names can appear in EUrouter's public rankings, and what the retention setting does.

### Changed

- New icon and updated texts and examples. The base URL is now `https://api.eurouter.ai/v1`; the old one keeps working.

## [1.2.1] - 2026-04-15

### Changed

- Removed emojis and unused routing code after n8n's review.

## [1.2.0] - 2026-04-08

### Added

- Optional per-credential App Attribution overrides for `App URL`, `App Title`, and `App Categories`.
- Full Provider Routing & Privacy controls on the Embeddings node to match the Chat node.
- UI polish across both nodes, including updated icons, node subtitles, clearer collection names, improved copy, and refreshed documentation links.

### Changed

- Updated the package metadata and README to document the current nodes, routing controls, and local testing flow.
- Refreshed the default branding copy to reflect the broader model catalog and current EUrouter positioning.

### Fixed

- Credential validation now checks the auth-protected `/credits` endpoint so invalid API keys fail correctly.
- Embeddings requests now support the same EUrouter provider-routing and privacy parameters as chat requests.

## [1.1.0] - 2026-04-08

### Added

- Initial `CHANGELOG.md` to track semver releases in-repo.
- Official n8n community-node ESLint setup and calibration release checklist.

### Changed

- Fixed local build packaging so SVG assets are copied into `dist/`.
- Added release-prep scripts for dry-run packaging and published-package scanner checks.

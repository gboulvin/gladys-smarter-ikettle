# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

### Added

- First version of the Smarter iKettle integration, created from the Gladys JavaScript template.
- Local control of Smarter iKettle kettles over TCP (no cloud): heating switch, water temperature sensor, polled once a minute.
- Scene triggers `water_ready` and `kettle_unreachable`, scene actions `boil_water` and `stop_kettle`, dashboard widget `kettle_status`.
- `test_connection` action in the Configuration screen, and English, French, German and Spanish texts and documentation.
- Cover image drawn for the integration.

### Changed

- The SDK `@gladysassistant/integration-sdk` is at its latest version (0.16.1), no upgrade was needed.

### Removed

- The demo devices, the Open-Meteo example and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-smarter-ikettle/commits/main

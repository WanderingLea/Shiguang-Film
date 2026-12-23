<div align="center">

<img src="docs/icon.png" alt="Shiguang Film (拾光)" width="128" />

# Shiguang Film（拾光）

**Place your phone gallery on a tactile light table and curate every frame**

[中文（默认）](README.md) | **English**

[![Release](https://img.shields.io/github/v/release/WanderingLea/Shiguang-Film?include_prereleases&style=flat-square&logo=github&label=Release&color=426F92)](https://github.com/WanderingLea/Shiguang-Film/releases)
[![Downloads](https://img.shields.io/github/downloads/WanderingLea/Shiguang-Film/total?style=flat-square&logo=android&logoColor=white&label=Downloads&color=107C10)](https://github.com/WanderingLea/Shiguang-Film/releases)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-C50F1F?style=flat-square&logo=github&logoColor=white)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Android%2011%2B-3DDC84?style=flat-square&logo=android&logoColor=white)](#installation)

[![Co-developed with GPT-6 Astra & Gemini 4](https://img.shields.io/badge/Co--developed%20with-GPT--6%20Astra%20%26%20Gemini%204-8E75B2?style=flat-square&logo=googlegemini&logoColor=white)](#license-ai-policy--credits)
[![Policy: No Claude / Anthropic](https://img.shields.io/badge/Policy-No%20Claude%20%2F%20Anthropic-C50F1F?style=flat-square&logo=anthropic&logoColor=white)](AI_POLICY.md)

</div>

---

Shiguang Film is an offline, local-first photo and video curation app for Android 11+, modeled after physical 35mm negative binders, archival conservation light tables, and handheld slide viewers.

- **Current Version**: `0.27.0-beta.1` (Pre-release)
- **Repository**: [WanderingLea/Shiguang-Film](https://github.com/WanderingLea/Shiguang-Film)
- **License**: **MITNC-1.0 (`LicenseRef-MITNC-1.0`)** ([LICENSE](LICENSE) — source-available MIT-style permissive terms excluding Anthropic / Claude; see [AI_POLICY.md](AI_POLICY.md))
- **Package ID**: `cn.shiguang.album.film`
- **Developers**: [WanderingLea (鲤愚)](https://github.com/WanderingLea), Jupitang (GPT-6 Astra), Gu Tongguang (Gemini 4)

---

## Features

### 1. Three Core Themes & Four Tactile Craft Presets
- **Classic Binder (Default)**: Acid-free 35mm negative preserver binder with a brushed 4-ring D-mechanism, multi-punched clear binding strip, continuous film strip, and backlit viewing stage.
- **Photo Archive**: Archival clamshell box, finding-aid cards, transmitted light table, and expandable contact sheet overview.
- **Slide Viewer**: Mechanical slide transport, aspect-adaptive cardboard slide mounts, and curved glass reflections — with mutually exclusive dynamic photo tinting and 5 classic mount reproductions.
- **Four Built-in Skeuomorphic Presets**:
  - **Blue-Grey Archive** (*Archive · Modern*): Hollinger-inspired metal-edge pale blue-grey acid-free box, powder-coated steel flat-file drawers, and a 5000K anodized-aluminum frosted-acrylic light table;
  - **Brass Cabinet** (*Archive · Classic*): Birch drawers, brass accession plaques, and cotton index slips;
  - **Saddle Leather Binder** (*Classic · Craft*): Stitched saddle leather, antique brass 4-ring mechanism, and amber light table;
  - **Precision Slide Viewer** (*Viewer · Craft*): Cast-aluminum body, coated optics frame, and knurled mechanical keys.
- **Three Independent Palettes**: Light, Dark, and true `#000` AMOLED Black, freely combinable with every theme and preset.

### 2. Lossless Inspection & Safe Curation
- **Untouched Media**: Photos and thumbnails never receive vintage filters or corner cropping. Supports pinch/double-tap zoom, tall-image width fitting, region-aware high-resolution decoding, GIFs, and system-decodable videos.
- **Long-Press Actions & EXIF / Location**: Long-press to launch system editor, system share, or file/EXIF inspection; optionally displays embedded GPS coordinates and lets you trigger system geocoding or open a maps app on demand.
- **Flexible Organization & Dual Recycle Bin**: Curate by Year / Month / Week / Day, by Album (with directory search), or Random; pin destination albums, exclude albums, undo, and resume sessions. Every delete/move enters a review queue before confirmation, supporting both **System Trash** and **App Trash**.
- **Original Foley Audio & Statistics**: Synthesized mechanical, paper, and darkroom audio cues played natively on Android, paired with verified curation statistics (7-day trend, cumulative bytes, and recent 40 records).

### 3. Declarative `.sgtheme` Theme Ecosystem
- Install custom `.sgtheme` packages via **Settings → Appearance → Import Theme** to restyle layouts, palettes, fonts, icons, textures, and motion (zero executable theme scripts; permissions and delete confirmations cannot be altered).
- See [Theme Format Spec](docs/THEMES.md), [Agent Authoring Skill](skills/shiguang-theme-author/SKILL.md), and the sample theme [Night Signal](themes/night-signal/).

---

## Installation

1. Download the latest `Shiguang-Film-*.apk` from [Releases](https://github.com/WanderingLea/Shiguang-Film/releases).
2. Verify the published **APK SHA-256** and **Signing Certificate SHA-256** to ensure integrity and smooth in-place upgrades across releases.
3. Optionally download `night-signal-1.0.0.sgtheme` and import it under **Settings → Appearance → Import Theme**.

> **Local-First Privacy**: The app declares **no `INTERNET` permission**. Gallery access, thumbnails, drafts, and themes stay on-device. Coordinates are only handed to Android's system geocoder when you explicitly tap location lookup.

---

## Building & Testing

See [docs/BUILD.md](docs/BUILD.md) and [CHANGELOG.md](CHANGELOG.md) for SDK/JDK requirements, external release signing, and full test coverage.

```text
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
python scripts/check.py
python scripts/build.py
python scripts/package.py
```

---

## License, AI Policy & Credits

- **License**: Original code, themes, tooling, skills, and synthesized sound effects are licensed under the **MIT + NO CLAUDE License (`MITNC-1.0` / `LicenseRef-MITNC-1.0`)** — see [LICENSE](LICENSE). Everyone except Excluded Parties (Anthropic, PBC and its affiliates/products) receives full MIT-style permissive rights subject to Section 2 flow-down. Because it excludes a specific corporate entity, `MITNC-1.0` is a **source-available** license and does not claim OSI Open Source or FSF Free Software certification.
- **AI Exclusion & PR Policy**: See [AI_POLICY.md](AI_POLICY.md), [CLAUDE.md](CLAUDE.md), and [CONTRIBUTING.md](CONTRIBUTING.md). Anthropic / Claude receives zero license rights under `LICENSE` Section 2, and Pull Requests generated or edited with Claude / Anthropic tools are rejected without merge.
- **Third-Party Fonts & References**: Embedded font assets (`Noto Serif SC` subset and `Ma Shan Zheng` title glyph paths) retain their original **SIL Open Font License 1.1** unaffected by `MITNC-1.0`. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [docs/DESIGN-REFERENCES.md](docs/DESIGN-REFERENCES.md).

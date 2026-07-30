# Changelog

All notable changes to this package will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)
and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-07-30

### Added

- **TipTap v3 image extension** — Framework-agnostic image node extension designed as an enhanced replacement for the default TipTap image extension.
- **Image node modes** — Support for upload placeholders and rendered image states.
- **Upload placeholder** — Dashed drop zone with click-to-upload, drag-and-drop support, progress states, and inline errors.
- **External image support** — `setExternalImage` command for inserting images from URLs such as CDN, gallery, or media libraries.
- **Alignment controls** — Floating toolbar with Inline, Left, Center, and Right alignment options.
- **Resize support** — Optional drag-to-resize handles with configurable directions, minimum dimensions, and aspect-ratio locking.
- **Clipboard paste support** — `pasteImages` option (default `false`) enables pasting image files directly from the clipboard. A progress placeholder is inserted at the cursor while the upload is in progress.
- **Multi-image uploads** — Upload callbacks can return multiple `ImageAsset` objects, which are inserted automatically.
- **Framework independence** — Pure DOM node views with no React, Vue, or Tailwind dependencies.
- **Commands API** — Added `setImageUpload`, `setExternalImage`, and `setImageAlignment` commands to the TipTap command interface.
- **HTML parsing support** — Supports parsing from `span[data-image-node]`, `div[data-image-node]`, and `img[data-image-node]`.

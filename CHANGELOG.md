# Changelog

All notable changes to this package will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)
and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.1] - 2026-12-30

### Fixed

- **Hover toolbar boundary clamping**: Added `reposition()` so the floating toolbar flips cleanly inside the editor/viewport edges (left/right and bottom).
- **Portaled `ALT` editor**: Moved the inline `ALT` editor popover to `document.body` (`position: fixed`, boundary-clamped, outside-click dismissal, cleaned up on `destroy()`), fixing focus loss on repeat edits and preventing text selection inside the input from dragging the image node.
- **Prevent typing from replacing a selected image**: Added an `image-replace-guard` ProseMirror plugin so printable keys and `Enter` on a selected image insert text/a new paragraph after the image instead of overwriting it (`Backspace`/`Delete` still delete normally).
- **Avoid forced `NodeSelection` on toolbar updates**: Updated `setAlign()` and `saveAlt()` to use `tr.setNodeMarkup(...)` directly and added `stopEvent` for toolbar elements on both plain and `ResizableNodeView` views.

## [0.3.0] - 2026-12-30

### Added

- **`onDelete` callback**: Optional `onDelete?: (asset: ImageAsset) => void | Promise<void>` fired when an image is removed via the hover toolbar delete button, passing the image's `ImageAsset` metadata (`src`, `id`, `alt`, `title`, `width`, `height`, `mimeType`, `size`) so hosts can clean up files on their server or storage.

## [0.2.0] - 2026-12-29

### Added

- **Drop images anywhere**: `handleDrop` support in `imagePastePlugin` lets users drop image files anywhere in the editor when `onUpload` or `allowBase64` is enabled.
- **Opt-in base64 fallback (`allowBase64`)**: Explicit `allowBase64?: boolean` option (default `false`) falls back to inline base64 data URIs when `onUpload` is `null` across click-to-upload, drag-and-drop, and clipboard paste.
- **Resize `maxWidth` / `maxHeight` options**: Added optional `maxWidth` and `maxHeight` bounds to `ImageExtOptions.resize`, forwarded to `ResizableNodeView` and used to proportionally scale unsized images on load (defaulting to `680px × 600px` to prevent pagination overflow).
- **Hover toolbar Delete button & active alignment state**: Added a trash/delete button and visual active highlight for the current alignment mode (`Inline`, `Left`, `Center`, `Right`).
- **Inline Alt Text editor**: Added an `ALT` button on the hover toolbar to edit image `alt` text inline without leaving the document.
- **Broken image fallback**: Shows a styled fallback message with alt text when an `<img>` fails to load (`onerror`), while keeping toolbar actions available.
- **External library picker button**: Wired the `onPick` option to render a **Browse library** button on the upload placeholder.
- **Plain `<img>` parsing & alignment serialization**: Added fallback `<img[src]>` parsing and `data-align`/inline float & dimension serialization in `renderHTML`.

### Fixed

- **Stale `node` closure in `update`/`onUpdate`**: Tracked `currentNode` across placeholder, plain image, and `ResizableNodeView` updates so repeated alignment and attribute changes always sync to the DOM.
- **Concurrent paste race & reversed order**: Tagged each paste placeholder with a unique `uploadId`, inserted multi-image uploads in original order via `tr.replaceWith`, and surfaced `"No images returned"` errors instead of leaving placeholders stuck.
- **Pagination & alignment layout**: Switched `[data-resize-container]` from `display: flex` to `display: block` and `[data-resize-wrapper]` to `display: inline-block; max-width: 100%; line-height: 0;` to avoid BFC float shifts.
- **Cached image sizing**: Invoked `applyNaturalSize()` immediately when `img.complete && img.naturalWidth > 0`.
- **Dynamic `inline()` / `group()` schema**: Derived node schema behavior from `this.options.inline`.
- **Drop validation, click guard & accessibility**: Validated all dropped files (not just `files[0]`), guarded placeholder `mousedown` to left-click (`button === 0`), changed the placeholder close control from `<span>` to `<button>`, and forwarded `width`/`height` across upload, pick, and paste.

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

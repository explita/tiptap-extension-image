# @explita/tiptap-extension-image

A rich TipTap image extension with upload placeholders, drag-and-drop, resizable handles, alignment toolbar, and external image support.

#

## Features

- **Two visual modes:** Upload placeholder (dashed drop zone) and rendered `<img>` element
- **Click to upload:** Opens a native file picker filtered to PNG, JPEG, GIF, and WebP
- **Drag-and-drop:** Drag an image file directly onto the placeholder; visual feedback on hover
- **Clipboard paste support:** Paste images directly from the clipboard and upload through the configured `onUpload` callback (requires `pasteImages: true` and `onUpload`)
- **External image support:** External images bypass upload processing and are stored directly as their source URL.
- **Hover toolbar:** Floating bar with Inline / Left / Center / Right alignment buttons and a Delete button on hover
- **Resize handles:** Optional drag-to-resize via `ResizableNodeView` with configurable directions, min/max dimensions, and aspect-ratio lock
- **Error states:** Inline error messages for invalid file types, failed uploads, or empty results
- **Multi-image upload:** Upload callback can return multiple images — all are inserted in order
- **Framework-agnostic:** No React, Vue, or Tailwind dependencies — plain DOM node view
- **No external CSS required:** All styles are inline; customize via `HTMLAttributes` or `[data-image-node]` CSS selectors

#

## Installation

```bash
npm install @explita/tiptap-extension-image
# or
pnpm add @explita/tiptap-extension-image
```

This package has a peer dependency on `@tiptap/core` and `@tiptap/pm` (v3).

> This extension is designed as a replacement for `@tiptap/extension-image`.
> Do not install both extensions in the same editor instance.

#

## Usage

### Basic setup

```ts
import { Editor } from "@tiptap/core";
import { Image } from "@explita/tiptap-extension-image";

const editor = new Editor({
  extensions: [
    Image.configure({
      onUpload: async (files) => {
        // Upload the files to your server/CDN and return image metadata
        const formData = new FormData();
        for (const f of files) formData.append("files", f);
        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        return data.map((item) => ({
          src: item.url,
          alt: item.alt,
          title: item.title,
        }));
      },
    }),
  ],
});
```

#

### Upload errors

Throw an error from `onUpload` to display the error state:

```ts
onUpload: async (files) => {
  const result = await upload(files[0]);

  if (!result.success) {
    throw new Error("Upload failed");
  }

  return [{ src: result.url }];
};
```

#

### Commands

```ts
// Insert an upload placeholder
editor.chain().setImageUpload().run();

// Insert an external image from a URL
editor
  .chain()
  .setExternalImage({
    src: "https://example.com/image.jpg",
    alt: "Alt text",
    title: "Title",
  })
  .run();

// Change alignment of the selected image
editor.chain().setImageAlignment("left").run();
editor.chain().setImageAlignment("center").run();
editor.chain().setImageAlignment("right").run();
editor.chain().setImageAlignment(null).run(); // inline / reset
```

#

### Clipboard paste uploads

Set `pasteImages: true` **together with `onUpload`** to intercept pasted image files from the clipboard. A temporary uploading placeholder is inserted at the cursor while `onUpload` runs, then replaced with the returned `ImageAsset[]` (multiple concurrent pastes are tracked independently).

> If both `onUpload` is `null` and `allowBase64` is `false` (default), pasted image files are ignored. Set `allowBase64: true` to explicitly opt in to inline base64 data URIs when no upload backend is configured.

```ts
// With a backend uploader
Image.configure({
  pasteImages: true,
  onUpload: async (files) => {
    const formData = new FormData();
    for (const f of files) formData.append("files", f);
    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    return data.map((item) => ({
      src: item.url,
      alt: item.alt,
      width: item.width,
      height: item.height,
    }));
  },
});

// Or opt in to base64 fallback (no backend required)
Image.configure({
  pasteImages: true,
  allowBase64: true,
});
```

#

### With external picker (vault, gallery, etc.)

When `onPick` is configured, a **Browse library** button appears directly on the upload placeholder alongside click-to-upload and drag-and-drop.

```ts
Image.configure({
  onPick: async () => {
    // Open your custom picker UI
    const images = await myPicker.open();
    return images; // ImageAsset[] or null if cancelled
  },
  onUpload: async (files) => {
    // Fallback upload
    const url = await uploadFile(files[0]);
    return [{ src: url }];
  },
});
```

#

### With resize handles

```ts
Image.configure({
  resize: {
    enabled: true,
    directions: ["bottom-right", "right"], // ResizableNodeViewDirection[]
    minWidth: 50,
    minHeight: 50,
    maxWidth: 680,
    maxHeight: 600,
    preserveAspectRatio: true,
  },
});
```

> When an inserted image has no explicit `width`/`height` attributes, it automatically scales down on load to fit `maxWidth` (default `680px`) and `maxHeight` (default `600px`) while preserving aspect ratio.

#

## Configuration

| Option           | Type                                                       | Default | Description                                                                                            |
| ---------------- | ---------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------ |
| `inline`         | `boolean`                                                  | `true`  | Dynamically controls the node's ProseMirror `inline()`/`group()` schema (`span` inline or `div` block) |
| `onUpload`       | `((files: File[]) => Promise\<ImageAsset[]\>) \| null`     | `null`  | Callback to upload files; used by click-to-upload, drag-and-drop, and `pasteImages`                    |
| `onPick`         | `(() => Promise\<ImageAsset[] \| null\>) \| null`          | `null`  | Callback to pick from an external source (renders a **Browse library** button on the placeholder)      |
| `onDelete`       | `((asset: ImageAsset) => void \| Promise\<void\>) \| null` | `null`  | Optional callback fired when an image is deleted via the hover toolbar (for server/storage cleanup)    |
| `HTMLAttributes` | `Record\<string, any\>`                                    | `{}`    | Extra HTML attributes merged onto the `<img>` element                                                  |
| `resize`         | `ResizeConfig \| false`                                    | `false` | Configures drag-resize handles and min/max bounds (see below)                                          |
| `pasteImages`    | `boolean`                                                  | `false` | Intercepts clipboard image files and uploads them via `onUpload` (or base64 if `allowBase64: true`)    |
| `allowBase64`    | `boolean`                                                  | `false` | Explicit opt-in to fall back to base64 data URIs when `onUpload` is `null` (upload, drop, and paste)   |

> **Note:** `onDelete` fires only when clicking the hover toolbar **Delete** button (not on keyboard `Backspace`/`Delete`), so pressing Undo (`Ctrl+Z` / `⌘Z`) after a keystroke won't restore an image pointing to a deleted URL. For full cleanup including keyboard deletions, diff image IDs/URLs on save.

#

### `ImageAsset`

```ts
interface ImageAsset {
  id?: string;
  src: string;
  alt?: string;
  title?: string;
  width?: number;
  height?: number;
  mimeType?: string;
  size?: number;
}
```

#

### `ResizeConfig`

```ts
interface ResizeConfig {
  enabled: boolean;
  directions?: ResizableNodeViewDirection[]; // e.g. ["bottom-right", "right"]
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  preserveAspectRatio?: boolean;
}
```

#

## Commands API

The extension extends TipTap's `Commands` interface with three commands:

| Command             | Signature                                                      | Description                                               |
| ------------------- | -------------------------------------------------------------- | --------------------------------------------------------- |
| `setImageUpload`    | `() => ReturnType`                                             | Inserts a new upload placeholder node                     |
| `setExternalImage`  | `(params: ImageAsset) => ReturnType`                           | Inserts an image from a URL or full `ImageAsset` metadata |
| `setImageAlignment` | `(align: "left" \| "center" \| "right" \| null) => ReturnType` | Sets alignment on the selected image                      |

#

## HTML Parsing / Rendering

- **Parses from:** `<span[data-image-node]>`, `<div[data-image-node]>`, `<img[data-image-node]>`, and fallback `<img[src]>` (preserving `width`, `height`, `align`/`data-align`/`float`, `data-id`, `data-mime-type`, and `data-size`)
- **Renders as:** `<img>` with `data-image-node`, `data-align`, and inline alignment/dimension styles (image mode), or `<span>`/`<div>` with `data-image-node` (placeholder mode). Internal upload state attributes (`uploading`, `uploadId`, `uploadError`) are not serialized to HTML.

#

## Styling

All visual styling is applied via inline CSS. You can override it by targeting the `[data-image-node]` attribute:

```css
[data-image-node] {
  border-radius: 8px;
}

/* Placeholder-specific */
[data-image-node] {
  /* The placeholder is a <span> or <div> with this attribute */
}

/*
 * Dark mode support.
 *
 * The extension already references CSS variables — with light-mode
 * fallbacks — in all its inline styles.  To switch colours for dark
 * mode you only need to define the variables under whatever class or
 * attribute your app uses (e.g. `.dark`, `[data-theme="dark"]`,
 * `.theme-dark`, `body.dark`).  The new values cascade automatically;
 * no `!important` overrides are needed.
 *
 * Full list of available variables with their default (light) values:
 */
.dark {
  /* ── Placeholder ── */
  --image-ph-bg: #1f2937;
  --image-ph-border: #4b5563;
  --image-ph-icon: #9ca3af;
  --image-ph-label: #d1d5db;
  --image-ph-hint: #6b7280;

  /* ── Placeholder hover ── */
  --image-ph-hover-bg: #374151;
  --image-ph-hover-border: #6b7280;
  --image-ph-hover-icon: #e5e7eb;

  /* ── Drag-over / active ── */
  --image-ph-active-bg: #1e3a5f;
  --image-ph-active-border: #60a5fa;
  --image-ph-active-label: #60a5fa;

  /* ── Upload in progress ── */
  --image-ph-progress-bg: #1e3a5f;
  --image-ph-progress-border: #60a5fa;
  --image-ph-progress-icon: #60a5fa;
  --image-ph-progress-label: #60a5fa;

  /* ── Error state ── */
  --image-ph-error-bg: #3b1a1a;
  --image-ph-error-border: #f87171;
  --image-ph-error-text: #fca5a5;

  /* ── Close button ── */
  --image-close-bg: #4b5563;
  --image-close-color: #d1d5db;
  --image-close-hover-bg: #6b7280;
  --image-close-hover-color: #f9fafb;

  /* ── Alignment toolbar ── */
  --image-toolbar-bg: rgba(45, 45, 45, 0.92);
  --image-toolbar-btn: rgba(255, 255, 255, 0.6);
  --image-toolbar-btn-hover-bg: rgba(255, 255, 255, 0.15);
  --image-toolbar-btn-active-bg: #2563eb;
  --image-toolbar-btn-active: #ffffff;
}
```

Or use the `HTMLAttributes` option to pass additional attributes:

```ts
Image.configure({
  HTMLAttributes: {
    class: "my-custom-image",
    style: "border-radius: 8px;",
  },
});
```

#

## License

MIT © [Explita](https://github.com/explita)

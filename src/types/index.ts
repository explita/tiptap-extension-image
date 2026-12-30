import { ResizableNodeViewDirection } from "@tiptap/core";

/** A reference to an uploaded image returned by the {@link ImageExtOptions.onUpload | onUpload} callback. */
export interface ImageAsset {
  /** Optional database or storage identifier for the image. */
  id?: string;
  /** The URL or data URI of the uploaded image. */
  src: string;
  /** Optional alt text for the image. */
  alt?: string;
  /** Optional title attribute for the image. */
  title?: string;
  /** Optional intrinsic width of the image in pixels. */
  width?: number;
  /** Optional intrinsic height of the image in pixels. */
  height?: number;
  /** Optional MIME type of the image (e.g. `"image/png"`). */
  mimeType?: string;
  /** Optional file size in bytes. */
  size?: number;
}

export interface ImageExtOptions {
  /**
   * Whether the node renders as inline (`true`) or block (`false`).
   * Inline images sit within text; block images break the flow.
   * @default true
   */
  inline: boolean;

  /**
   * Callback to upload one or more image files.
   * Returns an array of uploaded image objects.
   */
  onUpload: ((files: File[]) => Promise<ImageAsset[]>) | null;

  /**
   * Callback to pick an image from an external source (vault, gallery, etc.).
   * Returns an array of image objects, or null if cancelled.
   */
  onPick: (() => Promise<ImageAsset[] | null>) | null;

  /**
   * Optional callback fired when an image is deleted via the hover toolbar.
   * Useful for cleaning up files on your server/storage.
   */
  onDelete?: ((asset: ImageAsset) => void | Promise<void>) | null;

  /**
   * HTML attributes to add to the rendered `<img>` element.
   * @default {}
   */
  HTMLAttributes: Record<string, any>;

  /**
   * Controls if the image should be resizable and how the resize is configured.
   * @default false
   */
  resize:
    | {
        enabled: boolean;
        directions?: ResizableNodeViewDirection[];
        minWidth?: number;
        minHeight?: number;
        maxWidth?: number;
        maxHeight?: number;
        preserveAspectRatio?: boolean;
      }
    | false;

  /**
   * Enable paste detection for image files.
   * When `true`, pasted image files are intercepted, a progress placeholder is
   * inserted at the cursor, and the file is uploaded via {@link onUpload}
   * (or encoded as base64 data URIs when {@link allowBase64} is `true`).
   * @default false
   */
  pasteImages?: boolean;

  /**
   * Explicit opt-in to fall back to base64 data URIs when {@link onUpload} is `null`.
   * Applies to click-to-upload, drag-and-drop, and clipboard paste.
   * @default false
   */
  allowBase64?: boolean;
}

import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { Node as PMNode } from "@tiptap/pm/model";
import { EditorView } from "@tiptap/pm/view";
import type { ImageAsset } from "../types/index.js";

let fallbackUploadSeq = 0;

function createUploadId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  fallbackUploadSeq += 1;
  return `img-upload-${Date.now()}-${fallbackUploadSeq}`;
}

function findPlaceholderPos(doc: PMNode, uploadId: string): number | null {
  let found: number | null = null;
  doc.descendants((node, pos) => {
    if (
      node.type.name === "image" &&
      node.attrs.uploading &&
      node.attrs.uploadId === uploadId
    ) {
      found = pos;
      return false;
    }
  });
  return found;
}

function uploadAndReplace(
  view: EditorView,
  insertPos: number,
  imageFiles: File[],
  upload: (files: File[]) => Promise<ImageAsset[]>,
) {
  const uploadId = createUploadId();
  const placeholderNode = view.state.schema.nodes.image.create({
    uploading: true,
    uploadId,
  });
  view.dispatch(view.state.tr.insert(insertPos, placeholderNode));

  const showErrorOnPlaceholder = (message: string) => {
    const placeholderPos = findPlaceholderPos(view.state.doc, uploadId);
    if (placeholderPos === null) return;
    view.dispatch(
      view.state.tr.setNodeMarkup(placeholderPos, undefined, {
        uploading: false,
        uploadId: null,
        uploadError: message,
      }),
    );
  };

  upload(imageFiles)
    .then((images) => {
      if (!Array.isArray(images) || !images.length) {
        showErrorOnPlaceholder("No images returned");
        return;
      }

      const placeholderPos = findPlaceholderPos(view.state.doc, uploadId);
      if (placeholderPos === null) return;

      const nodes = images.map((img) =>
        view.state.schema.nodes.image.create({
          src: img.src,
          alt: img.alt || "",
          title: img.title || "",
          width: img.width ?? null,
          height: img.height ?? null,
          id: img.id || null,
          mimeType: img.mimeType || null,
          size: img.size ?? null,
          uploading: false,
          uploadId: null,
          uploadError: null,
        }),
      );

      const tr = view.state.tr.replaceWith(
        placeholderPos,
        placeholderPos + placeholderNode.nodeSize,
        nodes,
      );
      view.dispatch(tr);
    })
    .catch((err: unknown) => {
      showErrorOnPlaceholder(
        err instanceof Error ? err.message : "Upload failed",
      );
    });
}

/**
 * Creates a ProseMirror plugin that intercepts pasted and dropped image files.
 * On paste/drop it inserts a placeholder node with `uploading: true`, calls
 * the provided `onUpload` callback, then replaces the placeholder with the
 * uploaded images on success or shows an error message on failure.
 */
export function imagePastePlugin(
  onUpload: ((files: File[]) => Promise<ImageAsset[]>) | null,
  options?: { paste?: boolean; drop?: boolean },
) {
  const enablePaste = options?.paste ?? true;
  const enableDrop = options?.drop ?? true;

  return new Plugin({
    key: new PluginKey("image-paste"),
    props: {
      handleDOMEvents: {
        dragover: (_view: EditorView, event: DragEvent) => {
          if (!enableDrop || !onUpload) return false;
          if (!event.dataTransfer?.types?.includes("Files")) return false;
          event.preventDefault();
          return false;
        },
      },

      handlePaste: (view: EditorView, event: ClipboardEvent) => {
        if (!enablePaste || !onUpload) return false;

        const items = Array.from(event.clipboardData?.items ?? []);
        const imageFiles = items
          .filter((item) => item.type.startsWith("image/"))
          .map((item) => item.getAsFile())
          .filter((f): f is File => f !== null);

        if (!imageFiles.length) return false;

        event.preventDefault();
        uploadAndReplace(view, view.state.selection.$to.pos, imageFiles, onUpload);
        return true;
      },

      handleDrop: (view: EditorView, event: DragEvent) => {
        if (!enableDrop || !onUpload) return false;

        // Ignore drops directly onto an image placeholder (handled by its own DOM listener)
        const target = event.target as HTMLElement | null;
        if (target?.closest?.("div[data-image-node], span[data-image-node]")) {
          return false;
        }

        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) =>
          f.type.startsWith("image/"),
        );
        if (!files.length) return false;

        event.preventDefault();
        const coords = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        });
        const insertPos = coords?.pos ?? view.state.selection.$to.pos;
        uploadAndReplace(view, insertPos, files, onUpload);
        return true;
      },
    },
  });
}

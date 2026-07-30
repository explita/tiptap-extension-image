import { Plugin, PluginKey } from "@tiptap/pm/state";
import { EditorView } from "@tiptap/pm/view";

/**
 * Creates a ProseMirror plugin that intercepts paste events containing image
 * files. On paste it inserts a placeholder node with `uploading: true`, calls
 * the provided `onUpload` callback, then replaces the placeholder with the
 * uploaded images on success or shows an error message on failure.
 *
 * @param onUpload - Callback that receives image `File[]` and returns a promise
 *   resolving to an array of image objects `{ src, alt?, title? }`. Pass `null`
 *   to disable upload-on-paste.
 */
export function imagePastePlugin(
  onUpload: ((files: File[]) => Promise<any[]>) | null,
) {
  return new Plugin({
    key: new PluginKey("image-paste"),
    props: {
      handlePaste: (view: EditorView, event: ClipboardEvent) => {
        const upload = onUpload;
        if (!upload) return false;

        const items = Array.from(event.clipboardData?.items ?? []);
        const imageFiles = items
          .filter((item) => item.type.startsWith("image/"))
          .map((item) => item.getAsFile())
          .filter((f): f is File => f !== null);

        if (!imageFiles.length) return false;

        event.preventDefault();

        // Insert placeholder with uploading state so user sees feedback
        const pos = view.state.selection.$to.pos;
        const placeholderNode = view.state.schema.nodes.image.create({
          uploading: true,
        });
        view.dispatch(view.state.tr.insert(pos, placeholderNode));

        upload(imageFiles)
          .then((images: any) => {
            if (!Array.isArray(images) || !images.length) return;

            // Find the placeholder in the current doc (pos may be stale)
            let placeholderPos: number | null = null;
            view.state.doc.descendants((node, p) => {
              if (node.attrs.uploading && node.type.name === "image") {
                placeholderPos = p;
                return false;
              }
            });
            if (placeholderPos === null) return;

            // Delete placeholder, then insert images at the freed position
            let tr = view.state.tr.delete(
              placeholderPos,
              placeholderPos + placeholderNode.nodeSize,
            );

            for (const img of images) {
              tr = tr.insert(
                placeholderPos,
                view.state.schema.nodes.image.create({
                  src: img.src,
                  alt: img.alt || "",
                  title: img.title || "",
                  id: img.id || null,
                  mimeType: img.mimeType || null,
                  size: img.size || null,
                }),
              );
            }

            view.dispatch(tr);
          })
          .catch((err: any) => {
            // Find the placeholder in the current doc
            let placeholderPos: number | null = null;
            view.state.doc.descendants((node, p) => {
              if (node.attrs.uploading && node.type.name === "image") {
                placeholderPos = p;
                return false;
              }
            });
            if (placeholderPos === null) return;

            // Show error in the placeholder instead of silently removing it
            view.dispatch(
              view.state.tr.setNodeMarkup(placeholderPos, undefined, {
                uploading: false,
                uploadError:
                  err instanceof Error ? err.message : "Upload failed",
              }),
            );
          });

        return true;
      },
    },
  });
}

import { Node, mergeAttributes, ResizableNodeView } from "@tiptap/core";
import { NodeSelection, Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import type { Node as PMNode } from "@tiptap/pm/model";
import { imagePastePlugin } from "./plugins/image-paste.js";
import type { ImageAsset, ImageExtOptions } from "./types/index.js";
import {
  applyImageAlignment,
  assetToAttrs,
  parseAlignment,
  parseDimension,
} from "./helpers/attrs.js";
import { resolveUploadFn } from "./helpers/upload.js";
import {
  buildAlignmentToolbar,
  createErrorFallback,
} from "./helpers/toolbar.js";
import { createPlaceholderView } from "./helpers/placeholder.js";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    image: {
      /** Insert an image upload placeholder. */
      setImageUpload: () => ReturnType;

      /** Insert an image directly from an external URL or {@link ImageAsset}. */
      setExternalImage: (params: ImageAsset) => ReturnType;

      /** Set the alignment of an image. */
      setImageAlignment: (
        align: "left" | "center" | "right" | null,
      ) => ReturnType;
    };
  }
}

/**
 * A TipTap node extension for images with upload placeholder and optional resize handles.
 *
 * Framework-agnostic (no React, no Tailwind). Style via `HTMLAttributes` or
 * CSS selectors (`[data-image-node]`).
 */
export const Image = Node.create<ImageExtOptions>({
  name: "image",

  inline() {
    return this.options.inline;
  },

  group() {
    return this.options.inline ? "inline" : "block";
  },

  atom: true,

  draggable: true,

  addOptions() {
    return {
      inline: true,
      onUpload: null,
      onPick: null,
      onDelete: null,
      HTMLAttributes: {},
      resize: false,
      pasteImages: false,
      allowBase64: false,
    };
  },

  addAttributes() {
    return {
      src: { default: null },
      alt: { default: null },
      title: { default: null },
      width: {
        default: null,
        parseHTML: (el) =>
          parseDimension(el.getAttribute("width")) ??
          parseDimension(el.style.width),
      },
      height: {
        default: null,
        parseHTML: (el) =>
          parseDimension(el.getAttribute("height")) ??
          parseDimension(el.style.height),
      },
      align: {
        default: null,
        parseHTML: (el) => parseAlignment(el),
      },
      uploading: { default: false, rendered: false },
      uploadId: { default: null, rendered: false },
      uploadError: { default: null, rendered: false },
      id: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-id") || null,
      },
      mimeType: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-mime-type") || null,
      },
      size: {
        default: null,
        parseHTML: (el) => {
          const raw = el.getAttribute("data-size");
          if (!raw) return null;
          const num = Number(raw);
          return Number.isFinite(num) ? num : null;
        },
      },
    };
  },

  parseHTML() {
    return [
      { tag: "span[data-image-node]" },
      { tag: "div[data-image-node]" },
      { tag: "img[data-image-node]" },
      { tag: "img[src]" },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    if (node.attrs.src) {
      const attrs: Record<string, string | number> = {
        "data-image-node": "",
      };

      if (node.attrs.id) attrs["data-id"] = node.attrs.id;
      if (node.attrs.mimeType) attrs["data-mime-type"] = node.attrs.mimeType;
      if (node.attrs.size != null) attrs["data-size"] = node.attrs.size;

      const styles: string[] = [];
      if (node.attrs.width) styles.push(`width:${node.attrs.width}px`);
      if (node.attrs.height) styles.push(`height:${node.attrs.height}px`);
      if (!node.attrs.width) styles.push("max-width:100%");
      if (!node.attrs.height) styles.push("height:auto");

      if (node.attrs.align === "center") {
        attrs["data-align"] = "center";
        styles.push("display:block", "margin-left:auto", "margin-right:auto");
      } else if (node.attrs.align === "left") {
        attrs["data-align"] = "left";
        styles.push("float:left", "margin-right:0.75em");
      } else if (node.attrs.align === "right") {
        attrs["data-align"] = "right";
        styles.push("float:right", "margin-left:0.75em");
      }

      if (styles.length) {
        const existingStyle =
          typeof HTMLAttributes.style === "string" ? HTMLAttributes.style : "";
        attrs.style = existingStyle
          ? `${existingStyle};${styles.join(";")}`
          : styles.join(";");
      }

      return [
        "img",
        mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, attrs),
      ];
    }
    const tag = this.options.inline ? "span" : "div";
    return [tag, mergeAttributes(HTMLAttributes, { "data-image-node": "" })];
  },

  addCommands() {
    return {
      setImageUpload:
        () =>
        ({ commands }) => {
          return commands.insertContent({ type: this.name });
        },

      setExternalImage:
        (asset) =>
        ({ editor }) => {
          editor.commands.focus();
          const pos = editor.state.selection.$to.pos;
          return editor
            .chain()
            .focus()
            .insertContentAt(pos, {
              type: this.name,
              attrs: assetToAttrs(asset),
            })
            .run();
        },

      setImageAlignment:
        (align) =>
        ({ commands }) => {
          return commands.updateAttributes(this.name, { align });
        },
    };
  },

  addNodeView() {
    const resize = this.options.resize;
    const uploadFn = resolveUploadFn(this.options);
    const pickFn = this.options.onPick;
    const onDelete = this.options.onDelete ?? null;
    const inline = this.options.inline;

    return ({ node, getPos, editor, HTMLAttributes }) => {
      let currentNode: PMNode = node;

      const replaceWithAssets = (images: ImageAsset[]) => {
        const pos = getPos();
        if (typeof pos !== "number") return false;

        let tr = editor.state.tr.setNodeMarkup(
          pos,
          undefined,
          assetToAttrs(images[0]),
        );

        let insertAt = tr.mapping.map(pos + currentNode.nodeSize);
        for (let i = 1; i < images.length; i++) {
          const created = editor.schema.nodes.image.create(
            assetToAttrs(images[i]),
          );
          tr = tr.insert(insertAt, created);
          insertAt += created.nodeSize;
        }

        editor.view.dispatch(tr);
        return true;
      };

      if (!currentNode.attrs.src) {
        return createPlaceholderView({
          editor,
          initialNode: currentNode,
          getPos,
          uploadFn,
          pickFn,
          replaceWithAssets,
        });
      }

      /* ── Image mode (src is set) ── */
      const img = document.createElement("img");
      img.draggable = false;
      img.setAttribute("data-image-node", "");
      img.style.display = inline ? "inline" : "block";

      const merged = mergeAttributes(
        this.options.HTMLAttributes,
        HTMLAttributes,
      );
      Object.entries(merged).forEach(([key, value]) => {
        if (value != null && key !== "width" && key !== "height") {
          img.setAttribute(key, String(value));
        }
      });

      const syncImageAttrs = (n: PMNode) => {
        if (n.attrs.src !== null) img.src = n.attrs.src;
        img.alt = n.attrs.alt ?? "";
        img.title = n.attrs.title ?? "";
        const maxW =
          resize && resize.enabled && resize.maxWidth
            ? `${resize.maxWidth}px`
            : "100%";
        const maxH =
          resize && resize.enabled && resize.maxHeight
            ? `${resize.maxHeight}px`
            : "";
        img.style.maxWidth = maxW;
        img.style.maxHeight = maxH;
        img.style.width = n.attrs.width ? `${n.attrs.width}px` : "";
        img.style.height = n.attrs.height ? `${n.attrs.height}px` : "auto";
        if (n.attrs.id) img.dataset.id = n.attrs.id;
        else delete img.dataset.id;
        if (n.attrs.mimeType) img.dataset.mimeType = n.attrs.mimeType;
        else delete img.dataset.mimeType;
        if (n.attrs.size != null) img.dataset.size = String(n.attrs.size);
        else delete img.dataset.size;
      };

      syncImageAttrs(currentNode);

      // Plain image (no resize)
      if (!resize || !resize.enabled) {
        const wrapper = document.createElement(inline ? "span" : "div");
        wrapper.style.position = "relative";
        wrapper.style.display = inline ? "inline-block" : "block";
        applyImageAlignment(wrapper, currentNode.attrs.align, inline);
        img.style.display = "block";
        wrapper.appendChild(img);

        const errorFallback = createErrorFallback();
        wrapper.appendChild(errorFallback.element);

        const toolbar = buildAlignmentToolbar({
          editor,
          getPos,
          getNode: () => currentNode,
          onDelete,
        });
        wrapper.appendChild(toolbar.element);

        img.onload = () => {
          img.style.display = "block";
          errorFallback.hide();
        };
        img.onerror = () => {
          img.style.display = "none";
          errorFallback.show(currentNode.attrs.alt ?? "");
        };

        wrapper.addEventListener("mouseenter", () => {
          toolbar.element.style.display = "flex";
          toolbar.reposition();
        });
        wrapper.addEventListener("mouseleave", () => {
          if (!toolbar.isEditingAlt()) toolbar.element.style.display = "none";
        });

        return {
          dom: wrapper,

          update(updatedNode) {
            if (updatedNode.type !== currentNode.type) return false;
            if (!updatedNode.attrs.src) return false;
            syncImageAttrs(updatedNode);
            if (updatedNode.attrs.align !== currentNode.attrs.align) {
              applyImageAlignment(wrapper, updatedNode.attrs.align, inline);
              toolbar.syncActiveAlign(updatedNode.attrs.align);
            }
            currentNode = updatedNode;
            return true;
          },

          destroy() {
            toolbar.destroy();
          },

          stopEvent(event: Event) {
            const target = event.target as HTMLElement | null;
            return Boolean(target && toolbar.element.contains(target));
          },

          ignoreMutation() {
            return true;
          },
        };
      }

      // Resizable image
      const {
        directions,
        minWidth,
        minHeight,
        maxWidth,
        maxHeight,
        preserveAspectRatio = true,
      } = resize;

      const nodeView = new ResizableNodeView({
        element: img,
        editor,
        node: currentNode,
        getPos,
        onResize: (w, h) => {
          img.style.width = `${w}px`;
          img.style.height = `${h}px`;
        },
        onCommit: (w, h) => {
          const pos = getPos();
          if (pos === undefined) return;
          editor
            .chain()
            .setNodeSelection(pos)
            .updateAttributes("image", { width: w, height: h })
            .run();
        },
        onUpdate(updatedNode) {
          if (updatedNode.type !== currentNode.type) return false;
          return true;
        },
        options: {
          directions,
          min: { width: minWidth ?? 100, height: minHeight ?? 100 },
          ...(maxWidth || maxHeight
            ? {
                max: {
                  ...(maxWidth ? { width: maxWidth } : {}),
                  ...(maxHeight ? { height: maxHeight } : {}),
                },
              }
            : {}),
          preserveAspectRatio,
        },
      });

      const containerEl = nodeView.dom;
      const wrapperEl =
        (containerEl.querySelector("[data-resize-wrapper]") as HTMLElement) ??
        containerEl;
      containerEl.style.display = inline ? "inline-block" : "block";
      containerEl.style.maxWidth = "100%";
      containerEl.style.position = "relative";
      if (wrapperEl !== containerEl) {
        wrapperEl.style.display = "inline-block";
        wrapperEl.style.maxWidth = "100%";
        wrapperEl.style.lineHeight = "0";
      }
      applyImageAlignment(containerEl, currentNode.attrs.align, inline);

      const errorFallback = createErrorFallback();
      wrapperEl.appendChild(errorFallback.element);

      const toolbar = buildAlignmentToolbar({
        editor,
        getPos,
        getNode: () => currentNode,
        onDelete,
      });
      wrapperEl.appendChild(toolbar.element);
      wrapperEl.addEventListener("mouseenter", () => {
        toolbar.element.style.display = "flex";
        toolbar.reposition();
      });
      wrapperEl.addEventListener("mouseleave", () => {
        if (!toolbar.isEditingAlt()) toolbar.element.style.display = "none";
      });

      const applyNaturalSize = () => {
        img.style.display = "block";
        errorFallback.hide();
        if (!currentNode.attrs.width && img.naturalWidth > 0) {
          let w = img.naturalWidth;
          let h = img.naturalHeight;
          const capW = maxWidth ?? 680;
          const capH = maxHeight ?? 600;
          if (w > capW) {
            const ratio = capW / w;
            w = capW;
            h = h * ratio;
          }
          if (h > capH) {
            const ratio = capH / h;
            h = capH;
            w = w * ratio;
          }
          img.style.width = `${Math.round(w)}px`;
          img.style.height = "auto";
        } else if (!currentNode.attrs.height && img.naturalHeight > 0) {
          img.style.height = "auto";
        }
      };

      img.onload = applyNaturalSize;
      img.onerror = () => {
        img.style.display = "none";
        errorFallback.show(currentNode.attrs.alt ?? "");
      };
      if (img.complete) {
        if (img.naturalWidth > 0) {
          applyNaturalSize();
        } else {
          img.style.display = "none";
          errorFallback.show(currentNode.attrs.alt ?? "");
        }
      }

      nodeView.onUpdate = (updatedNode: PMNode) => {
        if (updatedNode.type !== currentNode.type) return false;
        if (!updatedNode.attrs.src) return false;
        syncImageAttrs(updatedNode);
        if (updatedNode.attrs.align !== currentNode.attrs.align) {
          applyImageAlignment(containerEl, updatedNode.attrs.align, inline);
          toolbar.syncActiveAlign(updatedNode.attrs.align);
        }
        currentNode = updatedNode;
        return true;
      };

      (nodeView as { stopEvent?: (event: Event) => boolean }).stopEvent = (
        event: Event,
      ) => {
        const target = event.target as HTMLElement | null;
        return Boolean(target && toolbar.element.contains(target));
      };

      const origDestroy = nodeView.destroy.bind(nodeView);
      nodeView.destroy = () => {
        toolbar.destroy();
        origDestroy();
      };

      return nodeView;
    };
  },

  addProseMirrorPlugins() {
    const guardPlugin = new Plugin({
      key: new PluginKey("image-replace-guard"),
      props: {
        handleTextInput(view, _from, _to, text) {
          const { selection, schema } = view.state;
          if (
            !(selection instanceof NodeSelection) ||
            selection.node.type.name !== "image"
          ) {
            return false;
          }
          const after = selection.to;
          if (selection.node.isInline) {
            view.dispatch(
              view.state.tr.insertText(text, after, after).scrollIntoView(),
            );
            return true;
          }
          const paragraphType = schema.nodes.paragraph;
          if (!paragraphType) return false;
          const p = paragraphType.create(null, schema.text(text));
          const tr = view.state.tr.insert(after, p);
          const cursorPos = Math.min(after + 1 + text.length, tr.doc.content.size);
          tr.setSelection(TextSelection.create(tr.doc, cursorPos));
          view.dispatch(tr.scrollIntoView());
          return true;
        },
        handleKeyDown(view, event) {
          if (event.key !== "Enter") return false;
          const { selection, schema } = view.state;
          if (
            !(selection instanceof NodeSelection) ||
            selection.node.type.name !== "image" ||
            selection.node.isInline
          ) {
            return false;
          }
          const paragraphType = schema.nodes.paragraph;
          if (!paragraphType) return false;
          const p = paragraphType.createAndFill();
          if (!p) return false;
          const after = selection.to;
          const tr = view.state.tr.insert(after, p);
          const cursorPos = Math.min(after + 1, tr.doc.content.size);
          tr.setSelection(TextSelection.create(tr.doc, cursorPos));
          view.dispatch(tr.scrollIntoView());
          return true;
        },
      },
    });

    const uploadFn = resolveUploadFn(this.options);
    if (!uploadFn) return [guardPlugin];

    return [
      guardPlugin,
      imagePastePlugin(uploadFn, {
        paste: Boolean(this.options.pasteImages),
        drop: true,
      }),
    ];
  },
});

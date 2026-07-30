import { Node, mergeAttributes, ResizableNodeView } from "@tiptap/core";
import { createToolbarButtons } from "./image-alignment-buttons.js";
import { imagePastePlugin } from "./plugins/image-paste.js";
import { ImageExtOptions } from "./types/index.js";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    image: {
      /**
       * Insert an image upload placeholder.
       */
      setImageUpload: () => ReturnType;

      /**
       * Insert an image directly from a vault document URL.
       */
      setExternalImage: (params: {
        src: string;
        alt?: string;
        title?: string;
      }) => ReturnType;

      /**
       * Set the alignment of an image.
       */
      setImageAlignment: (
        align: "left" | "center" | "right" | null,
      ) => ReturnType;
    };
  }
}

/**
 * A TipTap node extension for images with upload placeholder and optional resize handles.
 *
 * Two visual modes:
 * 1. **Placeholder** — when `src` is null, renders a clickable area that triggers a file upload.
 * 2. **Image** — when `src` is set, renders the `<img>` and optionally wraps it with
 *    `ResizableNodeView` for drag-resize handles.
 *
 * Framework-agnostic (no React, no Tailwind). Style via `HTMLAttributes` or
 * CSS selectors (`[data-image-node]`).
 */
export const Image = Node.create<ImageExtOptions>({
  name: "image",

  group: "block",

  // inline: true,

  atom: true,

  draggable: true,

  addOptions() {
    return {
      inline: true,
      onUpload: null,
      onPick: null,
      HTMLAttributes: {},
      resize: false,
      pasteImages: false,
    };
  },

  addAttributes() {
    return {
      src: { default: null },
      alt: { default: null },
      title: { default: null },
      width: { default: null },
      height: { default: null },
      align: { default: null },
      uploading: { default: false },
      uploadError: { default: null },
      id: { default: null },
      mimeType: { default: null },
      size: { default: null },
    };
  },

  parseHTML() {
    return [
      { tag: "span[data-image-node]" },
      { tag: "div[data-image-node]" },
      { tag: "img[data-image-node]" },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    if (node.attrs.src) {
      const attrs: Record<string, any> = {
        "data-image-node": "",
      };

      if (node.attrs.id) attrs["data-id"] = node.attrs.id;
      if (node.attrs.mimeType) attrs["data-mime-type"] = node.attrs.mimeType;
      if (node.attrs.size) attrs["data-size"] = node.attrs.size;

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
        ({ src, alt, title }) =>
        ({ editor }) => {
          editor.commands.focus();
          const pos = editor.state.selection.$to.pos;
          return editor
            .chain()
            .focus()
            .insertContentAt(pos, {
              type: this.name,
              attrs: { src, alt: alt || "", title: title || "" },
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
    const uploadFn = this.options.onUpload;

    const inline = this.options.inline;

    /** Apply alignment CSS to an image or container element. */
    const applyImageAlignment = (el: HTMLElement, align: string | null) => {
      if (align === "center") {
        // Margin auto centers a block with a defined width (width: fit-content)
        el.style.cssFloat = "none";
        el.style.marginLeft = "auto";
        el.style.marginRight = "auto";
        el.style.left = "";
        el.style.transform = "";
      } else if (align === "left") {
        el.style.cssFloat = "left";
        el.style.marginRight = "0.75em";
        el.style.marginLeft = "";
        el.style.left = "";
        el.style.transform = "";
      } else if (align === "right") {
        el.style.cssFloat = "right";
        el.style.marginLeft = "0.75em";
        el.style.marginRight = "";
        el.style.left = "";
        el.style.transform = "";
      } else {
        // Reset to default
        el.style.cssFloat = "none";
        el.style.marginLeft = "";
        el.style.marginRight = "";
        el.style.left = "";
        el.style.transform = "";
      }
    };

    return ({ node, getPos, editor, HTMLAttributes }) => {
      /* ── Build hover alignment toolbar ── */
      const buildAlignmentToolbar = () => {
        const bar = document.createElement("div");
        bar.style.cssText =
          "position:absolute;top:4px;right:4px;display:none;gap:1px;" +
          "background:var(--image-toolbar-bg, rgba(30,30,30,0.85));backdrop-filter:blur(4px);" +
          "border-radius:6px;padding:2px;z-index:20;";

        // Fresh buttons per toolbar — never reuse singleton DOM elements
        const btns = createToolbarButtons();

        btns.noneBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const pos = getPos();
          if (typeof pos !== "number") return;
          editor
            .chain()
            .setNodeSelection(pos)
            .updateAttributes("image", { align: null })
            .run();
        });
        bar.appendChild(btns.noneBtn);

        btns.leftBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const pos = getPos();
          if (typeof pos !== "number") return;
          editor
            .chain()
            .setNodeSelection(pos)
            .updateAttributes("image", { align: "left" })
            .run();
        });
        bar.appendChild(btns.leftBtn);

        btns.centerBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const pos = getPos();
          if (typeof pos !== "number") return;
          editor
            .chain()
            .setNodeSelection(pos)
            .updateAttributes("image", { align: "center" })
            .run();
        });
        bar.appendChild(btns.centerBtn);

        btns.rightBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const pos = getPos();
          if (typeof pos !== "number") return;
          editor
            .chain()
            .setNodeSelection(pos)
            .updateAttributes("image", { align: "right" })
            .run();
        });
        bar.appendChild(btns.rightBtn);

        return bar;
      };

      /* ── Placeholder mode (no src yet) ── */
      if (!node.attrs.src) {
        const container = document.createElement("div");
        container.contentEditable = "false";
        container.setAttribute("data-image-node", "");
        container.style.cssText =
          "display:flex;flex-direction:column;align-items:center;justify-content:center;" +
          "gap:0.625rem;padding:2.5rem 2rem;border:2px dashed var(--image-ph-border, #d1d5db);border-radius:0.75rem;" +
          "cursor:pointer;transition:background-color .2s,border-color .2s,box-shadow .2s;" +
          "user-select:none;background:var(--image-ph-bg, #f9fafb);position:relative;";

        // Image icon SVG
        const icon = document.createElement("div");
        icon.style.cssText =
          "color:var(--image-ph-icon, #9ca3af);margin-bottom:0.125rem;";
        icon.innerHTML =
          '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
          '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>' +
          '<circle cx="8.5" cy="8.5" r="1.5"/>' +
          '<polyline points="21 15 16 10 5 21"/>' +
          "</svg>";
        container.appendChild(icon);

        // Close button
        const closeBtn = document.createElement("span");
        closeBtn.setAttribute("role", "button");
        closeBtn.setAttribute("tabindex", "0");
        closeBtn.setAttribute("aria-label", "Remove image");
        closeBtn.textContent = "\u00D7";
        closeBtn.style.cssText =
          "position:absolute;top:0.5rem;right:0.5rem;width:1.75rem;height:1.75rem;" +
          "display:flex;align-items:center;justify-content:center;" +
          "font-size:1.25rem;line-height:1;font-weight:600;" +
          "border-radius:9999px;background:var(--image-close-bg, #e5e7eb);color:var(--image-close-color, #6b7280);cursor:pointer;" +
          "transition:background-color .15s,color .15s,transform .15s;z-index:10;" +
          "opacity:0.85;";
        closeBtn.addEventListener("mouseenter", () => {
          closeBtn.style.background = "var(--image-close-hover-bg, #d1d5db)";
          closeBtn.style.color = "var(--image-close-hover-color, #374151)";
          closeBtn.style.opacity = "1";
        });
        closeBtn.addEventListener("mouseleave", () => {
          closeBtn.style.background = "var(--image-close-bg, #e5e7eb)";
          closeBtn.style.color = "var(--image-close-color, #6b7280)";
          closeBtn.style.opacity = "0.85";
        });
        closeBtn.addEventListener("mousedown", (e) => {
          e.stopPropagation();
        });
        closeBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const pos = getPos();
          if (typeof pos === "number") {
            editor.commands.deleteRange({ from: pos, to: pos + node.nodeSize });
          }
        });
        container.appendChild(closeBtn);

        // Label
        const label = document.createElement("div");
        label.textContent = "Click to upload";
        label.style.cssText =
          "font-size:0.875rem;font-weight:500;color:var(--image-ph-label, #4b5563);text-align:center;";
        container.appendChild(label);

        // Hint
        const hint = document.createElement("div");
        hint.textContent = "PNG, JPG, GIF or WebP";
        hint.style.cssText =
          "font-size:0.75rem;color:var(--image-ph-hint, #9ca3af);text-align:center;";
        container.appendChild(hint);

        // Hover feedback
        container.addEventListener("mouseenter", () => {
          if (busy) return;
          container.style.borderColor = "var(--image-ph-hover-border, #9ca3af)";
          container.style.backgroundColor = "var(--image-ph-hover-bg, #f3f4f6)";
          icon.style.color = "var(--image-ph-hover-icon, #6b7280)";
        });
        container.addEventListener("mouseleave", () => {
          if (busy) return;
          container.style.borderColor = "var(--image-ph-border, #d1d5db)";
          container.style.backgroundColor = "var(--image-ph-bg, #f9fafb)";
          icon.style.color = "var(--image-ph-icon, #9ca3af)";
        });

        // Drag-and-drop — visual feedback on dragover (continuous) to avoid child-element flicker
        container.addEventListener("dragover", (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (busy) return;
          container.style.borderColor =
            "var(--image-ph-active-border, #3b82f6)";
          container.style.backgroundColor =
            "var(--image-ph-active-bg, #eff6ff)";
          container.style.borderStyle = "solid";
          label.textContent = "Drop image here";
          label.style.color = "var(--image-ph-active-label, #3b82f6)";
        });
        container.addEventListener("dragleave", () => {
          if (busy) return;
          container.style.borderColor = "var(--image-ph-border, #d1d5db)";
          container.style.backgroundColor = "var(--image-ph-bg, #f9fafb)";
          container.style.borderStyle = "dashed";
          label.textContent = "Click to upload";
          label.style.color = "var(--image-ph-label, #4b5563)";
        });
        container.addEventListener("drop", (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (busy) return;
          container.style.borderStyle = "dashed";
          label.textContent = "Click to upload";
          label.style.color = "var(--image-ph-label, #4b5563)";
          const files = e.dataTransfer?.files;
          if (files?.length) {
            const f = files[0];
            if (f.type.startsWith("image/")) {
              fileInput.files = e.dataTransfer?.files ?? null;
              fileInput.dispatchEvent(new Event("change"));
            } else {
              label.textContent = `Invalid type: ${f.type || "unknown"}`;
              label.style.color = "var(--image-ph-error-text, #ef4444)";
              container.style.borderColor =
                "var(--image-ph-error-border, #fca5a5)";
              container.style.backgroundColor =
                "var(--image-ph-error-bg, #fef2f2)";
            }
          }
        });

        const fileInput = document.createElement("input");
        fileInput.type = "file";
        fileInput.multiple = true;
        fileInput.accept = "image/png,image/jpeg,image/gif,image/webp";
        fileInput.style.display = "none";
        container.appendChild(fileInput);

        let busy = false;

        const showUploading = () => {
          busy = true;
          closeBtn.style.display = "none";
          hint.style.display = "none";
          label.textContent = "Uploading…";
          label.style.color = "var(--image-ph-progress-label, #3b82f6)";
          container.style.borderColor =
            "var(--image-ph-progress-border, #93c5fd)";
          container.style.backgroundColor =
            "var(--image-ph-progress-bg, #eff6ff)";
          icon.style.color = "var(--image-ph-progress-icon, #3b82f6)";
        };

        const resetToIdle = () => {
          busy = false;
          closeBtn.style.display = "flex";
          hint.style.display = "";
          label.textContent = "Click to upload";
          label.style.color = "var(--image-ph-label, #4b5563)";
          container.style.borderColor = "var(--image-ph-border, #d1d5db)";
          container.style.backgroundColor = "var(--image-ph-bg, #f9fafb)";
          icon.style.color = "var(--image-ph-icon, #9ca3af)";
        };

        const showError = (msg: string) => {
          busy = false;
          hint.style.display = "none";
          label.textContent = msg;
          label.style.color = "var(--image-ph-error-text, #ef4444)";
          container.style.borderColor = "var(--image-ph-error-border, #fca5a5)";
          container.style.backgroundColor = "var(--image-ph-error-bg, #fef2f2)";
          icon.style.color = "var(--image-ph-error-text, #ef4444)";
          closeBtn.style.display = "flex";
        };

        // If node was created with uploading state (e.g. via paste), show progress immediately
        if (node.attrs.uploading) {
          showUploading();
        }

        // If node has an upload error (set by paste handler), show it
        if (node.attrs.uploadError) {
          showError(node.attrs.uploadError);
        }

        const startUpload = () => {
          if (busy) return;
          if (!uploadFn) {
            showError("Upload not available");
            return;
          }
          fileInput.click();
        };

        container.addEventListener("mousedown", (e) => {
          e.stopPropagation();
          startUpload();
        });

        fileInput.addEventListener("change", async () => {
          const files = Array.from(fileInput.files ?? []);
          if (!files.length || !uploadFn) return;

          const invalid = files.find((f) => !f.type.startsWith("image/"));
          if (invalid) {
            showError(`Invalid type: ${invalid.type || "unknown"}`);
            return;
          }

          showUploading();

          try {
            const images = await uploadFn(files);

            if (!Array.isArray(images) || images.length === 0) {
              showError("No images returned");
              return;
            }

            const pos = getPos();
            if (typeof pos !== "number") {
              resetToIdle();
              return;
            }

            let tr = editor.state.tr.setNodeMarkup(pos, undefined, {
              src: images[0].src,
              alt: images[0].alt || "",
              title: images[0].title || "",
              id: images[0].id || null,
              mimeType: images[0].mimeType || null,
              size: images[0].size || null,
            });

            for (let i = 1; i < images.length; i++) {
              const after = tr.mapping.map(pos + node.nodeSize);
              tr = tr.insert(
                after,
                editor.schema.nodes.image.create({
                  src: images[i].src,
                  alt: images[i].alt || "",
                  title: images[i].title || "",
                  id: images[i].id || null,
                  mimeType: images[i].mimeType || null,
                  size: images[i].size || null,
                }),
              );
            }

            editor.view.dispatch(tr);
          } catch (err) {
            showError(err instanceof Error ? err.message : "Upload failed");
          }
        });

        return {
          dom: container,

          update(updatedNode) {
            if (updatedNode.type !== node.type) return false;
            if (updatedNode.attrs.src) return false; // triggers rebuild → image mode

            // Sync error state if uploadError changed
            if (updatedNode.attrs.uploadError) {
              showError(updatedNode.attrs.uploadError);
            }

            return true;
          },

          destroy() {
            // All event listeners use the DOM element itself (no external refs),
            // so they'll be garbage-collected with the container.
          },

          ignoreMutation() {
            return true;
          },
        };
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

      if (node.attrs.src !== null) img.src = node.attrs.src;
      if (node.attrs.alt !== null) img.alt = node.attrs.alt;
      if (node.attrs.title !== null) img.title = node.attrs.title;

      if (node.attrs.width) img.style.width = `${node.attrs.width}px`;
      if (node.attrs.height) img.style.height = `${node.attrs.height}px`;

      if (node.attrs.id) img.dataset.id = node.attrs.id;
      if (node.attrs.mimeType) img.dataset.mimeType = node.attrs.mimeType;
      if (node.attrs.size) img.dataset.size = String(node.attrs.size);

      // Plain image (no resize)
      if (!resize || !resize.enabled) {
        const wrapper = document.createElement(inline ? "span" : "div");
        wrapper.style.position = "relative";
        wrapper.style.display = inline ? "inline-block" : "block";
        if (!inline) wrapper.style.width = "fit-content";
        // Apply alignment (must run after display/width so center can override them)
        applyImageAlignment(wrapper, node.attrs.align);
        img.style.display = "block";
        wrapper.appendChild(img);

        const toolbar = buildAlignmentToolbar();
        wrapper.appendChild(toolbar);

        wrapper.addEventListener("mouseenter", () => {
          toolbar.style.display = "flex";
        });
        wrapper.addEventListener("mouseleave", () => {
          toolbar.style.display = "none";
        });

        return {
          dom: wrapper,

          update(updatedNode) {
            if (updatedNode.type !== node.type) return false;
            if (updatedNode.attrs.src !== node.attrs.src)
              img.src = updatedNode.attrs.src;
            if (updatedNode.attrs.alt !== node.attrs.alt)
              img.alt = updatedNode.attrs.alt;
            if (updatedNode.attrs.title !== node.attrs.title)
              img.title = updatedNode.attrs.title;
            if (updatedNode.attrs.width !== node.attrs.width)
              img.style.width = updatedNode.attrs.width
                ? `${updatedNode.attrs.width}px`
                : "";
            if (updatedNode.attrs.height !== node.attrs.height)
              img.style.height = updatedNode.attrs.height
                ? `${updatedNode.attrs.height}px`
                : "";
            if (updatedNode.attrs.id !== node.attrs.id)
              img.dataset.id = updatedNode.attrs.id ?? "";
            if (updatedNode.attrs.mimeType !== node.attrs.mimeType)
              img.dataset.mimeType = updatedNode.attrs.mimeType ?? "";
            if (updatedNode.attrs.size !== node.attrs.size)
              img.dataset.size =
                updatedNode.attrs.size != null
                  ? String(updatedNode.attrs.size)
                  : "";
            if (updatedNode.attrs.align !== node.attrs.align)
              applyImageAlignment(wrapper, updatedNode.attrs.align);
            return true;
          },

          destroy() {
            // noop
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
        preserveAspectRatio = true,
      } = resize;

      const nodeView = new ResizableNodeView({
        element: img,
        editor,
        node,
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
          if (updatedNode.type !== node.type) return false;
          return true;
        },
        options: {
          directions,
          min: { width: minWidth ?? 100, height: minHeight ?? 100 },
          preserveAspectRatio,
        },
      });

      // Match the wrapper's display to the inline option
      const containerEl = nodeView.dom;
      containerEl.style.display = inline ? "inline-flex" : "flex";
      if (!inline) containerEl.style.width = "fit-content";
      containerEl.style.position = "relative";
      applyImageAlignment(containerEl, node.attrs.align);
      // Hide container until image loads to avoid flash of empty box
      if (!img.complete) {
        containerEl.style.visibility = "hidden";
      }

      // Hover alignment toolbar
      const toolbar = buildAlignmentToolbar();
      containerEl.appendChild(toolbar);
      containerEl.addEventListener("mouseenter", () => {
        toolbar.style.display = "flex";
      });
      containerEl.addEventListener("mouseleave", () => {
        toolbar.style.display = "none";
      });

      img.onload = () => {
        containerEl.style.visibility = "";
      };
      img.onerror = () => {
        containerEl.style.visibility = "";
      };

      // Override onUpdate to sync alignment and data attributes
      nodeView.onUpdate = (updatedNode: any) => {
        if (updatedNode.type !== node.type) return false;
        if (updatedNode.attrs.align !== node.attrs.align)
          applyImageAlignment(containerEl, updatedNode.attrs.align);
        if (updatedNode.attrs.id !== node.attrs.id)
          img.dataset.id = updatedNode.attrs.id ?? "";
        if (updatedNode.attrs.mimeType !== node.attrs.mimeType)
          img.dataset.mimeType = updatedNode.attrs.mimeType ?? "";
        if (updatedNode.attrs.size !== node.attrs.size)
          img.dataset.size =
            updatedNode.attrs.size != null
              ? String(updatedNode.attrs.size)
              : "";
        return true;
      };

      return nodeView;
    };
  },

  addProseMirrorPlugins() {
    if (!this.options.pasteImages) return [];

    return [imagePastePlugin(this.options.onUpload)];
  },
});

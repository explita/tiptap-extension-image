import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { ImageAsset } from "../types/index.js";

export function createPlaceholderView(params: {
  editor: Editor;
  initialNode: PMNode;
  getPos: () => number | undefined;
  uploadFn: ((files: File[]) => Promise<ImageAsset[]>) | null;
  pickFn: (() => Promise<ImageAsset[] | null>) | null;
  replaceWithAssets: (images: ImageAsset[]) => boolean;
}) {
  const { editor, initialNode, getPos, uploadFn, pickFn, replaceWithAssets } =
    params;
  let currentNode = initialNode;
  let busy = false;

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
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", "Remove image");
  closeBtn.textContent = "\u00D7";
  closeBtn.style.cssText =
    "position:absolute;top:0.5rem;right:0.5rem;width:1.75rem;height:1.75rem;" +
    "display:flex;align-items:center;justify-content:center;border:0;padding:0;" +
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
      editor.commands.deleteRange({
        from: pos,
        to: pos + currentNode.nodeSize,
      });
    }
  });
  container.appendChild(closeBtn);

  // Label & hint
  const label = document.createElement("div");
  label.textContent = "Click to upload";
  label.style.cssText =
    "font-size:0.875rem;font-weight:500;color:var(--image-ph-label, #4b5563);text-align:center;";
  container.appendChild(label);

  const hint = document.createElement("div");
  hint.textContent = "PNG, JPG, GIF or WebP";
  hint.style.cssText =
    "font-size:0.75rem;color:var(--image-ph-hint, #9ca3af);text-align:center;";
  container.appendChild(hint);

  let pickBtn: HTMLButtonElement | null = null;

  const showUploading = () => {
    busy = true;
    closeBtn.style.display = "none";
    hint.style.display = "none";
    if (pickBtn) pickBtn.style.display = "none";
    label.textContent = "Uploading…";
    label.style.color = "var(--image-ph-progress-label, #3b82f6)";
    container.style.borderColor = "var(--image-ph-progress-border, #93c5fd)";
    container.style.backgroundColor = "var(--image-ph-progress-bg, #eff6ff)";
    icon.style.color = "var(--image-ph-progress-icon, #3b82f6)";
  };

  const resetToIdle = () => {
    busy = false;
    closeBtn.style.display = "flex";
    hint.style.display = "";
    if (pickBtn) pickBtn.style.display = "";
    label.textContent = "Click to upload";
    label.style.color = "var(--image-ph-label, #4b5563)";
    container.style.borderColor = "var(--image-ph-border, #d1d5db)";
    container.style.backgroundColor = "var(--image-ph-bg, #f9fafb)";
    icon.style.color = "var(--image-ph-icon, #9ca3af)";
  };

  const showError = (msg: string) => {
    busy = false;
    hint.style.display = "none";
    if (pickBtn) pickBtn.style.display = "";
    label.textContent = msg;
    label.style.color = "var(--image-ph-error-text, #ef4444)";
    container.style.borderColor = "var(--image-ph-error-border, #fca5a5)";
    container.style.backgroundColor = "var(--image-ph-error-bg, #fef2f2)";
    icon.style.color = "var(--image-ph-error-text, #ef4444)";
    closeBtn.style.display = "flex";
  };

  if (pickFn) {
    pickBtn = document.createElement("button");
    pickBtn.type = "button";
    pickBtn.textContent = "Browse library";
    pickBtn.style.cssText =
      "margin-top:0.25rem;padding:0.25rem 0.75rem;font-size:0.75rem;font-weight:500;" +
      "border-radius:0.375rem;border:1px solid var(--image-ph-border, #d1d5db);" +
      "background:transparent;color:var(--image-ph-label, #4b5563);cursor:pointer;";
    pickBtn.addEventListener("mousedown", (e) => e.stopPropagation());
    pickBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (busy) return;
      try {
        const images = await pickFn();
        if (!images || images.length === 0) return;
        replaceWithAssets(images);
      } catch (err) {
        showError(err instanceof Error ? err.message : "Pick failed");
      }
    });
    container.appendChild(pickBtn);
  }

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

  // File input
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.multiple = true;
  fileInput.accept = "image/png,image/jpeg,image/gif,image/webp";
  fileInput.style.display = "none";
  container.appendChild(fileInput);

  // Drag-and-drop
  container.addEventListener("dragover", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    container.style.borderColor = "var(--image-ph-active-border, #3b82f6)";
    container.style.backgroundColor = "var(--image-ph-active-bg, #eff6ff)";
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
      const invalid = Array.from(files).find(
        (f) => !f.type.startsWith("image/"),
      );
      if (!invalid) {
        fileInput.files = files;
        fileInput.dispatchEvent(new Event("change"));
      } else {
        showError(`Invalid type: ${invalid.type || "unknown"}`);
      }
    }
  });

  if (currentNode.attrs.uploading) {
    showUploading();
  }
  if (currentNode.attrs.uploadError) {
    showError(currentNode.attrs.uploadError);
  }

  container.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (busy) return;
    if (!uploadFn) {
      showError("Upload not available");
      return;
    }
    fileInput.click();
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
      if (!replaceWithAssets(images)) {
        resetToIdle();
      }
    } catch (err) {
      showError(err instanceof Error ? err.message : "Upload failed");
    }
  });

  return {
    dom: container,

    update(updatedNode: PMNode) {
      if (updatedNode.type !== currentNode.type) return false;
      if (updatedNode.attrs.src) return false;

      if (updatedNode.attrs.uploadError) {
        showError(updatedNode.attrs.uploadError);
      } else if (updatedNode.attrs.uploading && !busy) {
        showUploading();
      }

      currentNode = updatedNode;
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

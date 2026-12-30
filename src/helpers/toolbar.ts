import type { Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { ImageAsset } from "../types/index.js";
import {
  createToolbarButtons,
  setToolbarButtonActive,
} from "../image-alignment-buttons.js";

export interface AlignmentToolbarHandle {
  element: HTMLDivElement;
  syncActiveAlign: (align: string | null) => void;
  isEditingAlt: () => boolean;
  reposition: () => void;
  destroy: () => void;
}

export function buildAlignmentToolbar(params: {
  editor: Editor;
  getPos: () => number | undefined;
  getNode: () => PMNode;
  onDelete?: ((asset: ImageAsset) => void | Promise<void>) | null;
}): AlignmentToolbarHandle {
  const { editor, getPos, getNode, onDelete } = params;

  const bar = document.createElement("div");
  bar.draggable = false;
  bar.style.cssText =
    "position:absolute;top:4px;right:4px;display:none;flex-direction:column;align-items:flex-end;gap:4px;z-index:20;max-width:calc(100vw - 16px);";
  bar.addEventListener("dragstart", (e) => {
    e.preventDefault();
    e.stopPropagation();
  });

  const reposition = () => {
    bar.style.top = "4px";
    bar.style.bottom = "auto";
    bar.style.right = "4px";
    bar.style.left = "auto";
    bar.style.alignItems = "flex-end";

    const barRect = bar.getBoundingClientRect();
    if (barRect.width === 0 && barRect.height === 0) return;

    const boundEl =
      (bar.closest(".ProseMirror") as HTMLElement | null) ??
      document.documentElement;
    const boundRect = boundEl.getBoundingClientRect();
    const minLeft = Math.max(8, boundRect.left + 4);
    const maxRight = Math.min(window.innerWidth - 8, boundRect.right - 4);
    const maxBottom = window.innerHeight - 8;

    if (barRect.left < minLeft) {
      bar.style.right = "auto";
      bar.style.left = "4px";
      bar.style.alignItems = "flex-start";
    } else if (barRect.right > maxRight) {
      bar.style.left = "auto";
      bar.style.right = "4px";
      bar.style.alignItems = "flex-end";
    }

    if (barRect.bottom > maxBottom) {
      bar.style.top = "auto";
      bar.style.bottom = "4px";
    }
  };

  const row = document.createElement("div");
  row.style.cssText =
    "display:flex;align-items:center;gap:1px;" +
    "background:var(--image-toolbar-bg, rgba(30,30,30,0.85));backdrop-filter:blur(4px);" +
    "border-radius:6px;padding:2px;";

  const btns = createToolbarButtons();

  const syncActiveAlign = (align: string | null) => {
    setToolbarButtonActive(btns.noneBtn, !align);
    setToolbarButtonActive(btns.leftBtn, align === "left");
    setToolbarButtonActive(btns.centerBtn, align === "center");
    setToolbarButtonActive(btns.rightBtn, align === "right");
  };

  const setAlign = (align: "left" | "center" | "right" | null) => {
    syncActiveAlign(align);
    const pos = getPos();
    if (typeof pos !== "number") return;
    const node = editor.state.doc.nodeAt(pos);
    if (!node) return;
    editor.view.dispatch(
      editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, align }),
    );
  };

  btns.noneBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setAlign(null);
  });
  row.appendChild(btns.noneBtn);

  btns.leftBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setAlign("left");
  });
  row.appendChild(btns.leftBtn);

  btns.centerBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setAlign("center");
  });
  row.appendChild(btns.centerBtn);

  btns.rightBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setAlign("right");
  });
  row.appendChild(btns.rightBtn);

  const divider = document.createElement("span");
  divider.style.cssText =
    "width:1px;align-self:stretch;margin:3px 2px;background:rgba(255,255,255,0.2);";
  row.appendChild(divider);

  // Portal the ALT editor to document.body so it sits completely outside
  // ProseMirror's contenteditable and the image node's draggable="true" wrapper.
  let altOpen = false;
  const altPanel = document.createElement("div");
  altPanel.style.cssText =
    "position:fixed;display:none;align-items:center;gap:6px;padding:6px 8px;z-index:9999;" +
    "background:var(--image-toolbar-bg, rgba(30,30,30,0.95));backdrop-filter:blur(6px);" +
    "border-radius:6px;box-shadow:0 6px 20px rgba(0,0,0,0.25);";

  const altInput = document.createElement("input");
  altInput.type = "text";
  altInput.placeholder = "Describe this image…";
  altInput.style.cssText =
    "width:200px;height:24px;padding:0 8px;border-radius:4px;border:1px solid rgba(255,255,255,0.25);" +
    "background:rgba(255,255,255,0.1);color:#fff;font-size:12px;outline:none;";

  const saveAltBtn = document.createElement("button");
  saveAltBtn.type = "button";
  saveAltBtn.textContent = "Save";
  saveAltBtn.style.cssText =
    "height:24px;padding:0 10px;border:0;border-radius:4px;background:#2563eb;color:#fff;" +
    "font-size:12px;font-weight:500;cursor:pointer;";

  const closeAlt = () => {
    altOpen = false;
    altPanel.style.display = "none";
    setToolbarButtonActive(btns.altBtn, false);
    document.removeEventListener("mousedown", onOutsideClick);
  };

  const onOutsideClick = (e: MouseEvent) => {
    const target = e.target as Node | null;
    if (!target) return;
    if (altPanel.contains(target) || btns.altBtn.contains(target)) return;
    closeAlt();
  };

  const positionAltPanel = () => {
    const barRect = row.getBoundingClientRect();
    const pr = altPanel.getBoundingClientRect();
    const panelW = pr.width || 276;
    const panelH = pr.height || 38;
    const left = Math.max(
      8,
      Math.min(window.innerWidth - panelW - 8, barRect.right - panelW),
    );
    const below = barRect.bottom + 6;
    const top =
      below + panelH > window.innerHeight - 8
        ? Math.max(8, barRect.top - panelH - 6)
        : below;
    altPanel.style.left = `${left}px`;
    altPanel.style.top = `${top}px`;
  };

  const saveAlt = () => {
    const pos = getPos();
    if (typeof pos === "number") {
      const node = editor.state.doc.nodeAt(pos);
      if (node) {
        editor.view.dispatch(
          editor.state.tr.setNodeMarkup(pos, undefined, {
            ...node.attrs,
            alt: altInput.value.trim(),
          }),
        );
      }
    }
    closeAlt();
  };

  altInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      saveAlt();
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeAlt();
    }
  });
  saveAltBtn.addEventListener("click", saveAlt);

  altPanel.appendChild(altInput);
  altPanel.appendChild(saveAltBtn);
  document.body.appendChild(altPanel);

  btns.altBtn.addEventListener("mousedown", (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  btns.altBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (altOpen) {
      closeAlt();
      return;
    }
    altOpen = true;
    altInput.value = getNode().attrs.alt ?? "";
    altPanel.style.display = "flex";
    positionAltPanel();
    setToolbarButtonActive(btns.altBtn, true);
    document.addEventListener("mousedown", onOutsideClick);
    altInput.focus();
    altInput.select();
  });
  row.appendChild(btns.altBtn);

  btns.deleteBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    closeAlt();
    const pos = getPos();
    if (typeof pos !== "number") return;
    const node = getNode();
    const asset: ImageAsset = {
      src: node.attrs.src ?? "",
      alt: node.attrs.alt ?? undefined,
      title: node.attrs.title ?? undefined,
      width: node.attrs.width ?? undefined,
      height: node.attrs.height ?? undefined,
      id: node.attrs.id ?? undefined,
      mimeType: node.attrs.mimeType ?? undefined,
      size: node.attrs.size ?? undefined,
    };
    editor.commands.deleteRange({
      from: pos,
      to: pos + node.nodeSize,
    });
    if (onDelete && asset.src) {
      void Promise.resolve(onDelete(asset)).catch(() => {
        // Host handles deletion errors
      });
    }
  });
  row.appendChild(btns.deleteBtn);

  bar.appendChild(row);
  syncActiveAlign(getNode().attrs.align);

  return {
    element: bar,
    syncActiveAlign,
    isEditingAlt: () => altOpen,
    reposition,
    destroy: () => {
      closeAlt();
      altPanel.remove();
    },
  };
}

export function createErrorFallback() {
  const el = document.createElement("div");
  el.style.cssText =
    "display:none;flex-direction:column;align-items:center;justify-content:center;gap:4px;" +
    "min-width:160px;min-height:80px;padding:12px 16px;border-radius:6px;" +
    "border:1px dashed var(--image-ph-error-border, #fca5a5);" +
    "background:var(--image-ph-error-bg, #fef2f2);color:var(--image-ph-error-text, #ef4444);" +
    "font-size:12px;line-height:1.4;text-align:center;";
  const title = document.createElement("span");
  title.textContent = "Failed to load image";
  title.style.fontWeight = "500";
  const sub = document.createElement("span");
  sub.style.cssText = "font-size:11px;opacity:0.85;";
  el.appendChild(title);
  el.appendChild(sub);
  return {
    element: el,
    show: (alt: string) => {
      sub.textContent = alt || "";
      sub.style.display = alt ? "" : "none";
      el.style.display = "flex";
    },
    hide: () => {
      el.style.display = "none";
    },
  };
}

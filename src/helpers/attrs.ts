import type { ImageAsset } from "../types/index.js";

export function parseDimension(value: string | null | undefined): number | null {
  if (!value) return null;
  const num = parseFloat(value);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function parseAlignment(el: HTMLElement): "left" | "center" | "right" | null {
  const dataAlign = el.getAttribute("data-align");
  if (dataAlign === "left" || dataAlign === "center" || dataAlign === "right") {
    return dataAlign;
  }
  const float = el.style.cssFloat || el.style.float;
  if (float === "left" || float === "right") return float;
  if (el.style.marginLeft === "auto" && el.style.marginRight === "auto") {
    return "center";
  }
  return null;
}

export function assetToAttrs(asset: ImageAsset) {
  return {
    src: asset.src,
    alt: asset.alt || "",
    title: asset.title || "",
    width: asset.width ?? null,
    height: asset.height ?? null,
    id: asset.id || null,
    mimeType: asset.mimeType || null,
    size: asset.size ?? null,
    uploading: false,
    uploadId: null,
    uploadError: null,
  };
}

/** Apply alignment CSS to an image or container element. */
export function applyImageAlignment(
  el: HTMLElement,
  align: string | null,
  inline: boolean,
) {
  if (align === "center") {
    el.style.cssFloat = "none";
    el.style.width = inline ? "" : "100%";
    el.style.textAlign = "center";
    el.style.marginLeft = "";
    el.style.marginRight = "";
    el.style.left = "";
    el.style.transform = "";
  } else if (align === "left") {
    el.style.cssFloat = "left";
    el.style.width = inline ? "" : "fit-content";
    el.style.textAlign = "";
    el.style.marginRight = "0.75em";
    el.style.marginLeft = "";
    el.style.left = "";
    el.style.transform = "";
  } else if (align === "right") {
    el.style.cssFloat = "right";
    el.style.width = inline ? "" : "fit-content";
    el.style.textAlign = "";
    el.style.marginLeft = "0.75em";
    el.style.marginRight = "";
    el.style.left = "";
    el.style.transform = "";
  } else {
    el.style.cssFloat = "none";
    el.style.width = inline ? "" : "100%";
    el.style.textAlign = "left";
    el.style.marginLeft = "";
    el.style.marginRight = "";
    el.style.left = "";
    el.style.transform = "";
  }
}

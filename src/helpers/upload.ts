import type { ImageAsset, ImageExtOptions } from "../types/index.js";

function readFileAsDataUrl(file: File): Promise<ImageAsset> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve({
          src: reader.result,
          alt: file.name,
          mimeType: file.type || undefined,
          size: file.size,
        });
      } else {
        reject(new Error("Failed to read image file"));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.readAsDataURL(file);
  });
}

export function filesToBase64Assets(files: File[]): Promise<ImageAsset[]> {
  return Promise.all(files.map(readFileAsDataUrl));
}

export function resolveUploadFn(options: ImageExtOptions) {
  return options.onUpload ?? (options.allowBase64 ? filesToBase64Assets : null);
}

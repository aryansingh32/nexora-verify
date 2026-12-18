export const CERTIFICATE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const CERTIFICATE_PHOTO_TYPES = ["image/jpeg", "image/png"];

export const CERTIFICATE_PHOTO_STORAGE_MAX_BYTES = 512 * 1024;
const CERTIFICATE_PHOTO_MAX_SIDE = 1200;

export async function compressCertificatePhoto(photo: File): Promise<Blob> {
  const bitmap = await createImageBitmap(photo).catch(() => {
    throw new Error("This image could not be opened. Choose another JPG or PNG.");
  });

  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { alpha: false });
    if (!context)
      throw new Error("Could not prepare the photo. Try opening this page in another browser.");

    const fit = Math.min(1, CERTIFICATE_PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    for (const scale of [fit, fit * 0.75, fit * 0.5]) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      const compressed = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, "image/jpeg", 0.82);
      });
      if (!compressed || compressed.type !== "image/jpeg") {
        throw new Error("Could not compress the photo. Try opening this page in another browser.");
      }
      if (compressed.size <= CERTIFICATE_PHOTO_STORAGE_MAX_BYTES) return compressed;
    }

    throw new Error("This photo is still too large after compression. Choose a smaller image.");
  } finally {
    bitmap.close();
  }
}

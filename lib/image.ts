/**
 * Foto's van een iPhone zijn groot (vaak 3-8 MB, 4000 px). Voor het uitlezen is 2400 px ruim genoeg:
 * we verkleinen ze in de browser naar een JPEG van ±0,5-1 MB. PDF's blijven ongemoeid.
 */
const MAX_SIDE = 2400;

export async function prepareFile(file: File): Promise<File> {
  if (file.type === "application/pdf") return file;
  // iPhones zetten HEIC meestal zelf om naar JPEG; lukt het lezen niet, dan geven we een duidelijke fout.
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob) throw new Error("jpeg");
  const base = file.name.replace(/\.[^.]+$/, "") || "foto";
  return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
}

/** Veilige bestandsnaam voor het pad in Blob */
export const safeName = (name: string) => name.normalize("NFD").replace(/[^\w.\- ]+/g, "").replace(/\s+/g, "-").slice(0, 60) || "factura";

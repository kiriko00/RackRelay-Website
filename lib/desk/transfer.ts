import { exportPhotoName, type ExportSetup } from "../assisted/exports";
import { orderedPhotoName, zipArchive } from "../photos/archive";
import {
  forTemplate,
  listingText,
  offerState,
  type Item,
  type Offer,
} from "./item";

export function download(blob: Blob, name: string) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function photoFile(photo: Blob, index: number) {
  return new File([photo], orderedPhotoName(index, "photo.jpg"), {
    type: "image/jpeg",
  });
}
export async function listingKit(
  items: Item[],
  channel?: Offer["channel"],
  template?: ExportSetup,
) {
  const files: { name: string; bytes: Uint8Array }[] = [];
  let total = 0;
  for (const item of items) {
    const offers = item.offers.filter(
      (o) =>
        (!channel || o.channel === channel) &&
        offerState(item, o) === "Prepared",
    );
    if (!offers.length) throw new Error("Choose items with prepared listings.");
    const prefix = items.length > 1 ? item.id + "-" : "";
    if (!template) {
      for (const o of offers)
        files.push({
          name: prefix + o.channel + ".txt",
          bytes: new TextEncoder().encode(listingText(item, o)),
        });
    }
    for (const [n, photo] of item.photos.entries()) {
      total += photo.size;
      if (total > 50 * 1024 * 1024)
        throw new Error("Select fewer items for a ZIP of up to 50 MB.");
      const name = template
        ? exportPhotoName(
            forTemplate(item, template.provider),
            n,
            "photo.jpg",
            template.mode === "photos-zip",
          )
        : prefix + orderedPhotoName(n, "photo.jpg");
      files.push({ name, bytes: new Uint8Array(await photo.arrayBuffer()) });
    }
  }
  if (!files.length) throw new Error("Add photos to these items first.");
  return new Blob([zipArchive(files)], { type: "application/zip" });
}

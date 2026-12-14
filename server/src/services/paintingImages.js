import { fileTypeFromBuffer } from "file-type";
import sharp from "sharp";

const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function inspectPaintingImage(file) {
  if (!file) return null;

  const detectedType = await fileTypeFromBuffer(file.buffer);
  if (!detectedType || !allowedImageTypes.has(detectedType.mime)) {
    const error = new Error("Upload a valid JPG, PNG, or WebP image.");
    error.status = 400;
    throw error;
  }

  return {
    data: file.buffer,
    contentType: detectedType.mime,
  };
}

export async function extractPaintingColors(imageBuffer) {
  const { data, info } = await sharp(imageBuffer)
    .rotate()
    .resize(128, 128, { fit: "inside" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const colorCounts = new Map();

  for (let index = 0; index < data.length; index += info.channels) {
    const color = [data[index], data[index + 1], data[index + 2]]
      .map((channel) => Math.min(255, Math.floor(channel / 32) * 32 + 16));
    const key = color.join(",");
    colorCounts.set(key, (colorCounts.get(key) || 0) + 1);
  }

  return [...colorCounts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 5)
    .map(([color]) => {
      const hex = color
        .split(",")
        .map((channel) => Number(channel).toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();
      return `#${hex}`;
    });
}

export async function savePaintingImage(client, paintingId, image) {
  if (!image) return;

  await client.query(
    `INSERT INTO painting_images (painting_id, image_data, content_type)
     VALUES ($1, $2, $3)
     ON CONFLICT (painting_id)
     DO UPDATE SET image_data = EXCLUDED.image_data,
                   content_type = EXCLUDED.content_type`,
    [paintingId, image.data, image.contentType],
  );
}

export async function deletePaintingImage(client, paintingId) {
  await client.query("DELETE FROM painting_images WHERE painting_id = $1", [paintingId]);
}

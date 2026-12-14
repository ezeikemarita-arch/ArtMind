import io
import warnings

from PIL import Image, ImageOps, UnidentifiedImageError

MAX_IMAGE_PIXELS = 12_000_000
EXPECTED_FORMATS = {
    "image/jpeg": "JPEG",
    "image/png": "PNG",
    "image/webp": "WEBP",
}


def decode_uploaded_image(image_bytes, content_type):
    expected_format = EXPECTED_FORMATS.get(content_type)
    if not expected_format:
        raise ValueError("Upload a JPG, PNG, or WebP image.")

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(image_bytes)) as source:
                if source.format != expected_format:
                    raise ValueError("The image content does not match its file type.")
                if source.width * source.height > MAX_IMAGE_PIXELS:
                    raise ValueError("Image dimensions are too large to analyze safely.")

                oriented = ImageOps.exif_transpose(source)
                if "A" in oriented.getbands() or "transparency" in oriented.info:
                    rgba = oriented.convert("RGBA")
                    background = Image.new("RGBA", rgba.size, "white")
                    return Image.alpha_composite(background, rgba).convert("RGB")
                return oriented.convert("RGB")
    except (
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
        OSError,
        UnidentifiedImageError,
    ) as error:
        raise ValueError("The uploaded file is not a safe, supported image.") from error

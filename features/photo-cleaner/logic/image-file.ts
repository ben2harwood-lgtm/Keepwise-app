import { PAPER } from "./raster";
import { fitWithin, orientationMatrix, readTiffOrientation, swapsSides, type Size } from "./scale";

/** Size of the working copy. Larger photos are shrunk in this browser to fit. */
export const PHOTO_LIMITS = { mib: 40, edge: 4096, pixels: 12_500_000 };
/** Largest photo this tool will try to open before shrinking it. 48 MP phone photos fit. */
export const SOURCE_LIMITS = { edge: 16_384, pixels: 50_000_000 };

export const HEIC_HELP = "This browser couldn’t open this HEIC photo. Share the photo as a JPEG instead. "
  + "On an iPhone, choose it from your photo library on this page, which usually sends a JPEG. "
  + "On a Mac, open it in Preview, choose File, then Export, and pick JPEG.";
const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "msf1"]);

export class PhotoError extends Error {}

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const MAX_PARTS = 4096;
const STRIPPED_PNG_TYPES = {
  eXIf: "Exif camera data",
  tEXt: "Embedded text",
  zTXt: "Embedded text",
  iTXt: "Embedded text",
  iCCP: "Colour profile",
  tIME: "Modification time",
} as Record<string, string | undefined>;

export type PhotoInfo = {
  format: "PNG" | "JPEG" | "HEIC";
  /** Stored size, before any Exif orientation. 0 for HEIC, whose size is only known once decoded. */
  width: number;
  height: number;
  metadata: string[];
  /** Exif orientation, 1 to 8. */
  orientation?: number;
  /** False when this tool can't list the hidden information in this format. */
  metadataListed?: boolean;
};

function invalid(): never {
  throw new PhotoError("The image file is incomplete, damaged or uses an unsupported encoding.");
}

function checkDimensions(width: number, height: number) {
  if (width === 0 || height === 0) invalid();
  if (width > SOURCE_LIMITS.edge || height > SOURCE_LIMITS.edge || width * height > SOURCE_LIMITS.pixels) {
    throw new PhotoError("The image is too large. Choose a smaller image.");
  }
}

function view(bytes: Uint8Array) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function walkPng(bytes: Uint8Array, visit: (type: string, start: number, end: number) => void) {
  if (!PNG_SIGNATURE.every((value, index) => bytes[index] === value)) invalid();

  const data = view(bytes);
  let offset = PNG_SIGNATURE.length;
  let imageData = false;
  for (let count = 0; count < MAX_PARTS && offset + 12 <= bytes.length; count++) {
    const size = data.getUint32(offset);
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    const end = offset + size + 12;
    if (end > bytes.length || !/^[A-Za-z]{4}$/.test(type)) invalid();
    if (count === 0 ? type !== "IHDR" || size !== 13 : type === "IHDR") invalid();
    visit(type, offset, end);
    if (type === "IDAT") imageData = true;
    if (type === "IEND") {
      if (!imageData || size !== 0 || end !== bytes.length) invalid();
      return;
    }
    offset = end;
  }
  invalid();
}

function inspectPng(bytes: Uint8Array): PhotoInfo {
  const data = view(bytes);
  const metadata = new Set<string>();
  let width = 0;
  let height = 0;
  let orientation = 1;
  walkPng(bytes, (type, start, end) => {
    if (type === "eXIf") orientation = readTiffOrientation(bytes.subarray(start + 8, end - 4));
    if (type === "IHDR") {
      width = data.getUint32(start + 8);
      height = data.getUint32(start + 12);
      checkDimensions(width, height);
    }
    if (type === "acTL" || type === "fcTL" || type === "fdAT") {
      throw new PhotoError("Choose a still image. Animated PNG files are outside this tool’s scope.");
    }
    const label = Object.prototype.hasOwnProperty.call(STRIPPED_PNG_TYPES, type) && STRIPPED_PNG_TYPES[type];
    if (label) metadata.add(label);
  });
  return { format: "PNG", width, height, metadata: [...metadata], orientation };
}

function jpegMetadata(marker: number, bytes: Uint8Array, offset: number, end: number) {
  if (marker === 0xfe) return "Embedded text";
  if (marker === 0xed) return "Photoshop or IPTC data";
  if (marker >= 0xe1 && marker <= 0xef && marker !== 0xee) {
    const prefix = String.fromCharCode(...bytes.subarray(offset, Math.min(end, offset + 35)));
    if (marker === 0xe1 && prefix.startsWith("Exif\0\0")) return "Exif camera data";
    if (marker === 0xe1 && prefix.startsWith("http://ns.adobe.com/")) return "XMP data";
    if (marker === 0xe2 && prefix.startsWith("ICC_PROFILE\0")) return "Colour profile";
    if (marker === 0xe2 && prefix.startsWith("MPF\0")) {
      throw new PhotoError("Choose a single photo. Multi-picture JPEG files are outside this tool’s scope.");
    }
    return "Other application data";
  }
}

function inspectJpeg(bytes: Uint8Array): PhotoInfo {
  const data = view(bytes);
  const metadata = new Set<string>();
  let width = 0;
  let height = 0;
  let orientation = 1;
  let offset = 2;
  for (let count = 0; count < MAX_PARTS && offset + 4 <= bytes.length; count++) {
    if (bytes[offset++] !== 0xff) invalid();
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (offset + 2 > bytes.length || marker < 0xc0 || (marker >= 0xd0 && marker <= 0xd9)) invalid();
    const length = data.getUint16(offset);
    const end = offset + length;
    if (length < 2 || end > bytes.length) invalid();
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      if (width || length < 8) invalid();
      height = data.getUint16(offset + 3);
      width = data.getUint16(offset + 5);
      checkDimensions(width, height);
    } else if (marker === 0xda) {
      if (!width || end === bytes.length) invalid();
      return { format: "JPEG", width, height, metadata: [...metadata], orientation };
    }
    const label = jpegMetadata(marker, bytes, offset + 2, end);
    if (label) metadata.add(label);
    if (label === "Exif camera data" && orientation === 1) orientation = readTiffOrientation(bytes.subarray(offset + 8, end));
    offset = end;
  }
  invalid();
}

export function inspectImage(buffer: ArrayBuffer): PhotoInfo {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return inspectJpeg(bytes);
  if (PNG_SIGNATURE.every((value, index) => bytes[index] === value)) return inspectPng(bytes);
  if (isHeic(bytes)) return { format: "HEIC", width: 0, height: 0, metadata: [], metadataListed: false };
  throw new PhotoError("Choose a JPEG or a still PNG image.");
}

/** HEIC files start with an ftyp box whose main brand names an HEVC image. */
function isHeic(bytes: Uint8Array) {
  if (bytes.length < 12 || String.fromCharCode(...bytes.subarray(4, 8)) !== "ftyp") return false;
  return HEIC_BRANDS.has(String.fromCharCode(...bytes.subarray(8, 12)));
}

export type OpenedPhoto = {
  info: PhotoInfo;
  /** The working picture, upright and at most PHOTO_LIMITS in size. */
  image: ImageBitmap;
  /** The photo's own upright size. */
  original: Size;
  /** True when the working picture is smaller than the photo. */
  scaled: boolean;
};

/** Draws the decoded picture upright and, if needed, smaller. Only this fresh drawing is used from here on. */
async function redraw(decoded: ImageBitmap, target: Size, orientation: number) {
  const canvas = document.createElement("canvas");
  try {
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new PhotoError("This browser could not create the edited image.");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, target.width, target.height);
    ctx.setTransform(...orientationMatrix(orientation, target));
    const turned = swapsSides(orientation);
    ctx.drawImage(decoded, 0, 0, turned ? target.height : target.width, turned ? target.width : target.height);
    return await createImageBitmap(canvas);
  } finally {
    canvas.width = 0;
  }
}

// A 2 × 1 white JPEG whose Exif says "turn a quarter". A browser that applies Exif orientation opens it as 1 × 2.
const ORIENTATION_PROBE = "/9j/4AAQSkZJRgABAQAAAQABAAD/4QAiRXhpZgAATU0AKgAAAAgAAQESAAMAAAABAAYAAAAAAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAABAAIDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKAAD//Z";
let turnsJpegs: Promise<boolean> | undefined;

/** Whether this browser applies Exif orientation to JPEGs. Decoded once, in this browser, from the bytes above. */
export function browserTurnsJpegs(): Promise<boolean> {
  turnsJpegs ??= (async () => {
    try {
      const bytes = Uint8Array.from(atob(ORIENTATION_PROBE), (c) => c.charCodeAt(0));
      const probe = await createImageBitmap(new Blob([bytes], { type: "image/jpeg" }), { imageOrientation: "from-image" });
      const turned = probe.width === 1 && probe.height === 2;
      probe.close();
      return turned;
    } catch {
      return true; // Unknown: leave the photo as the browser drew it.
    }
  })();
  return turnsJpegs;
}

export async function openPhoto(file: File): Promise<OpenedPhoto> {
  if (file.size > PHOTO_LIMITS.mib * 1024 * 1024) {
    throw new PhotoError(`Choose an image file of ${PHOTO_LIMITS.mib} MiB or less.`);
  }
  const bytes = await file.arrayBuffer();
  const info = inspectImage(bytes);
  let decoded: ImageBitmap;
  try {
    decoded = await createImageBitmap(new Blob([bytes], { type: `image/${info.format.toLowerCase()}` }), {
      imageOrientation: "from-image",
    });
  } catch (failure) {
    if (info.format === "HEIC") throw new PhotoError(HEIC_HELP);
    throw failure;
  }

  const orientation = info.orientation ?? 1;
  // Browsers apply Exif orientation when decoding. If one didn't, a quarter-turned photo arrives with its stored
  // width and height, and this tool turns it upright itself. A mirrored or upside-down photo (2 to 4) keeps its size,
  // so for a JPEG a tiny built-in test photo shows whether this browser applies the orientation at all.
  let manual = 1;
  const flipOnly = orientation >= 2 && orientation <= 4;
  if (info.format === "HEIC") {
    if (decoded.width > SOURCE_LIMITS.edge || decoded.height > SOURCE_LIMITS.edge
      || decoded.width * decoded.height > SOURCE_LIMITS.pixels) {
      decoded.close();
      throw new PhotoError("The image is too large. Choose a smaller image.");
    }
  } else {
    const sameSize = decoded.width === info.width && decoded.height === info.height;
    const rotated = decoded.width === info.height && decoded.height === info.width;
    if (!sameSize && !rotated) {
      decoded.close();
      invalid();
    }
    if (swapsSides(orientation) && sameSize && info.width !== info.height) manual = orientation;
    else if (info.format === "JPEG" && (flipOnly || (swapsSides(orientation) && info.width === info.height))
      && !(await browserTurnsJpegs())) manual = orientation;
  }

  const original = swapsSides(manual)
    ? { width: decoded.height, height: decoded.width }
    : { width: decoded.width, height: decoded.height };
  const fit = fitWithin(original, PHOTO_LIMITS);
  if (!fit.scaled && manual === 1) return { info, image: decoded, original, scaled: false };
  try {
    const image = await redraw(decoded, { width: fit.width, height: fit.height }, manual);
    return { info, image, original, scaled: fit.scaled };
  } finally {
    decoded.close();
  }
}

/** Keep only pixel-bearing chunks from this browser's fresh encode. Never pass source-file chunks through. */
export function cleanPngEncode(buffer: ArrayBuffer, width: number, height: number): Blob {
  const bytes = new Uint8Array(buffer);
  const data = view(bytes);
  const chunks: BlobPart[] = [bytes.subarray(0, PNG_SIGNATURE.length)];
  walkPng(bytes, (type, start, end) => {
    if (type === "IHDR") {
      if (data.getUint32(start + 8) !== width || data.getUint32(start + 12) !== height) invalid();
    }
    if (type === "IHDR" || type === "PLTE" || type === "IDAT" || type === "IEND") {
      chunks.push(bytes.subarray(start, end));
    } else if (/^[A-Z]/.test(type)) {
      invalid();
    }
  });
  return new Blob(chunks, { type: "image/png" });
}

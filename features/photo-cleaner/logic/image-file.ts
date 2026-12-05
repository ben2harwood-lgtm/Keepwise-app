export const PHOTO_LIMITS = { mib: 12, edge: 4096, pixels: 12_500_000 };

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
  format: "PNG" | "JPEG";
  width: number;
  height: number;
  metadata: string[];
};

function invalid(): never {
  throw new PhotoError("The image file is incomplete, damaged or uses an unsupported encoding.");
}

function checkDimensions(width: number, height: number) {
  if (width === 0 || height === 0) invalid();
  if (width > PHOTO_LIMITS.edge || height > PHOTO_LIMITS.edge || width * height > PHOTO_LIMITS.pixels) {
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
  walkPng(bytes, (type, start) => {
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
  return { format: "PNG", width, height, metadata: [...metadata] };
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
      return { format: "JPEG", width, height, metadata: [...metadata] };
    }
    const label = jpegMetadata(marker, bytes, offset + 2, end);
    if (label) metadata.add(label);
    offset = end;
  }
  invalid();
}

export function inspectImage(buffer: ArrayBuffer): PhotoInfo {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return inspectJpeg(bytes);
  if (PNG_SIGNATURE.every((value, index) => bytes[index] === value)) return inspectPng(bytes);
  throw new PhotoError("Choose a JPEG or a still PNG image.");
}

export async function openPhoto(file: File) {
  if (file.size > PHOTO_LIMITS.mib * 1024 * 1024) {
    throw new PhotoError(`Choose an image file of ${PHOTO_LIMITS.mib} MiB or less.`);
  }
  const bytes = await file.arrayBuffer();
  const info = inspectImage(bytes);
  const image = await createImageBitmap(new Blob([bytes], { type: `image/${info.format.toLowerCase()}` }), {
    imageOrientation: "from-image",
  });
  const sameSize = image.width === info.width && image.height === info.height;
  const rotated = image.width === info.height && image.height === info.width;
  if (!sameSize && !rotated) {
    image.close();
    invalid();
  }
  return { info, image };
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

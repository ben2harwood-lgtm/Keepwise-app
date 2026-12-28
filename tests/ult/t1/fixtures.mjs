const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function pngChunk(type, data = Buffer.alloc(0)) {
  const payload = Buffer.concat([Buffer.from(type, "ascii"), data]);
  let crc = 0xffffffff;
  for (const byte of payload) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  const size = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(~crc >>> 0);
  return Buffer.concat([size, payload, checksum]);
}

export function syntheticPng(width, height, ...chunks) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([pngSignature, pngChunk("IHDR", header), ...chunks, pngChunk("IDAT"), pngChunk("IEND")]);
}

export function seededPng(png) {
  return Buffer.concat([
    png.subarray(0, 33),
    pngChunk("tEXt", Buffer.from("Comment\0FICTIONAL ADDRESS UNDER THE RED SQUARE")),
    pngChunk("eXIf", orientationExif(1)),
    png.subarray(33),
  ]);
}

export function orientationExif(orientation) {
  return Buffer.from([
    0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0,
    0x12, 1, 3, 0, 1, 0, 0, 0, orientation, 0, 0, 0,
    0, 0, 0, 0,
  ]);
}

export function jpegSegment(marker, data) {
  const prefix = Buffer.from([0xff, marker, 0, 0]);
  prefix.writeUInt16BE(data.length + 2, 2);
  return Buffer.concat([prefix, data]);
}

export function seededJpeg(jpeg) {
  return Buffer.concat([
    jpeg.subarray(0, 2),
    jpegSegment(0xe1, Buffer.concat([Buffer.from("Exif\0\0"), orientationExif(6)])),
    jpegSegment(0xe1, Buffer.from("http://ns.adobe.com/xap/1.0/\0SYNTHETIC XMP MARKER")),
    jpegSegment(0xfe, Buffer.from("FICTIONAL CAMERA COMMENT")),
    jpeg.subarray(2),
  ]);
}

export function pngTypes(png) {
  const types = [];
  for (let cursor = 8; cursor < png.length;) {
    const end = cursor + 12 + png.readUInt32BE(cursor);
    const type = png.toString("ascii", cursor + 4, cursor + 8);
    const expected = pngChunk(type, png.subarray(cursor + 8, end - 4));
    if (!png.subarray(cursor, end).equals(expected)) throw new Error("An exported PNG chunk has an invalid CRC");
    types.push(type);
    cursor = end;
  }
  return types;
}

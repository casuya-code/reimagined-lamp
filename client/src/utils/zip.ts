// Minimal ZIP (store, no compression) builder for PNG sequence downloads.

function crc32(buf: Uint8Array): number {
  let c = ~0 >>> 0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (~c) >>> 0;
}

function u16(n: number) { return [n & 0xff, (n >> 8) & 0xff]; }
function u32(n: number) { return [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >> 24) & 0xff]; }
function strBytes(s: string) { return new TextEncoder().encode(s); }

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

export function buildZip(entries: ZipEntry[]): Blob {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const name = strBytes(entry.name);
    const data = entry.data;
    const crc = crc32(data);
    const localHeader = new Uint8Array([
      0x50,0x4b,0x03,0x04, // local sig
      20,0, // version
      0,0,  // flags
      0,0,  // method store
      0,0,0,0, // mod time/date
      ...u32(crc),
      ...u32(data.length),
      ...u32(data.length),
      ...u16(name.length),
      0,0, // extra len
    ]);
    localParts.push(localHeader, name, data);

    const centralHeader = new Uint8Array([
      0x50,0x4b,0x01,0x02, // central sig
      20,0, // version made by
      20,0, // version needed
      0,0, // flags
      0,0, // method
      0,0,0,0, // mod time/date
      ...u32(crc),
      ...u32(data.length),
      ...u32(data.length),
      ...u16(name.length),
      0,0, // extra
      0,0, // comment
      0,0, // disk
      0,0, // attrs internal
      0,0,0,0, // attrs external
      ...u32(offset),
    ]);
    centralParts.push(centralHeader, name);
    offset += localHeader.length + name.length + data.length;
  }

  const centralSize = centralParts.reduce((n,p)=>n+p.length,0);
  const end = new Uint8Array([
    0x50,0x4b,0x05,0x06,
    0,0, // disk
    0,0, // disk start
    ...u16(entries.length),
    ...u16(entries.length),
    ...u32(centralSize),
    ...u32(offset),
    0,0, // comment len
  ]);

  return new Blob([...localParts, ...centralParts, end] as BlobPart[], { type: 'application/zip' });
}

import { randomUUID } from 'node:crypto';
import { chmodSync, closeSync, constants, copyFileSync, fsyncSync, lstatSync, openSync, readSync, rmSync } from 'node:fs';
import { join } from 'node:path';

export const maxImageBytes = 32 * 1024 * 1024;
const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
export const imagePathPattern = new RegExp(`^assets/${uuid}\\.(png|jpg|gif|webp|avif)$`);

export function imageMime(relativePath: string): string | undefined {
  const type = imagePathPattern.exec(relativePath)?.[1];
  return type === 'jpg' ? 'image/jpeg' : type ? `image/${type}` : undefined;
}

export function assertPlainDirectory(path: string): void {
  if (!lstatSync(path).isDirectory()) throw new Error('Campaign folder is unavailable.');
}

export function plainFileSize(path: string): number {
  const stat = lstatSync(path);
  if (!stat.isFile()) throw new Error('Expected a regular file.');
  return stat.size;
}

function detectImage(path: string): string {
  const bytes = Buffer.alloc(32);
  const fd = openSync(path, 'r');
  let length: number;
  try {
    length = readSync(fd, bytes, 0, bytes.length, 0);
  } finally {
    closeSync(fd);
  }
  const header = bytes.subarray(0, length);
  if (header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
  if (header.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return 'jpg';
  if (/^GIF8[79]a$/.test(header.toString('ascii', 0, 6))) return 'gif';
  if (header.toString('ascii', 0, 4) === 'RIFF' && header.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (header.toString('ascii', 4, 8) === 'ftyp' && /^(avif|avis)$/.test(header.toString('ascii', 8, 12))) return 'avif';
  throw new Error('Choose a PNG, JPEG, GIF, WebP, or AVIF image.');
}

export function copyManagedImage(source: string, campaignFolder: string): string {
  const size = plainFileSize(source);
  if (!size || size > maxImageBytes) throw new Error('Images must be between 1 byte and 32 MB.');
  const extension = detectImage(source);
  assertPlainDirectory(join(campaignFolder, 'assets'));
  const relativePath = `assets/${randomUUID()}.${extension}`;
  copyAndFlush(source, join(campaignFolder, relativePath));
  return relativePath;
}

export function copyStoredImage(sourceFolder: string, destinationFolder: string, relativePath: string): void {
  if (!imagePathPattern.test(relativePath)) throw new Error('Invalid managed image path.');
  assertPlainDirectory(join(sourceFolder, 'assets'));
  const source = join(sourceFolder, relativePath);
  validateRestoredImage(source, relativePath);
  copyAndFlush(source, join(destinationFolder, relativePath));
}

function copyAndFlush(source: string, destination: string): void {
  copyFileSync(source, destination, constants.COPYFILE_EXCL);
  try {
    chmodSync(destination, 0o600);
    const fd = openSync(destination, 'r+');
    try {
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
  } catch (error) {
    rmSync(destination, { force: true });
    throw error;
  }
}

export function validateRestoredImage(path: string, relativePath: string): void {
  const size = plainFileSize(path);
  const type = detectImage(path);
  if (!size || size > maxImageBytes || !relativePath.endsWith(`.${type}`)) {
    throw new Error('A backup image does not match its recorded format.');
  }
}

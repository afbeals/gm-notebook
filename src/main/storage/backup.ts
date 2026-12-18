import { randomUUID, createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { readFile, rename, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { ZipFile as ZipWriter } from 'yazl';
import { open as openZip, type Entry, type ZipFile as ZipReader } from 'yauzl';
import { imagePathPattern, maxImageBytes, plainFileSize, validateRestoredImage } from './assets';

export const databaseFile = 'campaign.sqlite';
const manifestFile = 'manifest.json';
const maxManifestBytes = 1024 * 1024;
const maxDatabaseBytes = 64 * 1024 * 1024;
const maxBackupBytes = 1024 * 1024 * 1024;
const maxArchiveFiles = 8192;

type FileDescriptor = { path: string; bytes: number; sha256: string; };
type Manifest = { version: 1; files: FileDescriptor[]; };

const maxBytes = (path: string) =>
  path === manifestFile ? maxManifestBytes : path === databaseFile ? maxDatabaseBytes : maxImageBytes;

function allowedFile(path: string): boolean {
  return path === databaseFile || imagePathPattern.test(path);
}

async function checksum(path: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

function parseManifest(value: unknown): Manifest {
  if (typeof value !== 'object' || value === null || !('version' in value) || value.version !== 1 ||
      !('files' in value) || !Array.isArray(value.files)) {
    throw new Error('Unsupported GM Notebook backup format.');
  }
  const paths = new Set<string>();
  const files = value.files.map((item: unknown) => {
    if (typeof item !== 'object' || item === null || !('path' in item) || !('bytes' in item) || !('sha256' in item) ||
        typeof item.path !== 'string' || !allowedFile(item.path) || paths.has(item.path) ||
        typeof item.bytes !== 'number' || !Number.isSafeInteger(item.bytes) || item.bytes <= 0 ||
        item.bytes > maxBytes(item.path) || typeof item.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(item.sha256)) {
      throw new Error('The backup manifest lists an invalid or duplicate file.');
    }
    paths.add(item.path);
    return { path: item.path, bytes: item.bytes, sha256: item.sha256 };
  });
  if (!paths.has(databaseFile)) throw new Error('The backup has no campaign database.');
  return { version: 1, files };
}

export async function writeBackup(
  databaseSnapshot: string,
  campaignFolder: string,
  imagePaths: string[],
  destination: string,
): Promise<void> {
  const temporaryPath = join(dirname(destination), `.gm-notebook-${randomUUID()}.tmp`);
  const inputs = [
    { logicalPath: databaseFile, actualPath: databaseSnapshot },
    ...[...new Set(imagePaths)].map(path => {
      if (!imagePathPattern.test(path)) throw new Error('An image has an invalid storage reference.');
      return { logicalPath: path, actualPath: join(campaignFolder, path) };
    }),
  ];

  if (inputs.length + 1 > maxArchiveFiles) throw new Error('Campaign exceeds the supported backup file count.');
  const files: FileDescriptor[] = [];
  let total = 0;
  for (const { logicalPath, actualPath } of inputs) {
    const bytes = plainFileSize(actualPath);
    total += bytes;
    if (!bytes || bytes > maxBytes(logicalPath) || total > maxBackupBytes) {
      throw new Error('Campaign exceeds the supported backup size.');
    }
    files.push({ path: logicalPath, bytes, sha256: await checksum(actualPath) });
  }

  const manifest: Manifest = { version: 1, files };
  const manifestBytes = Buffer.from(JSON.stringify(manifest));
  if (manifestBytes.length > maxManifestBytes) throw new Error('Campaign exceeds the supported backup size.');

  const archive = new ZipWriter();
  archive.addBuffer(manifestBytes, manifestFile);
  for (const { actualPath, logicalPath } of inputs) archive.addFile(actualPath, logicalPath);
  try {
    const output = createWriteStream(temporaryPath, { flags: 'wx', mode: 0o600 });
    archive.on('error', error => output.destroy(error));
    const written = pipeline(archive.outputStream, output);
    archive.end();
    await written;
    await rename(temporaryPath, destination);
  } finally {
    await rm(temporaryPath, { force: true });
  }
}

function openBackup(source: string): Promise<ZipReader> {
  return new Promise((resolve, reject) => {
    openZip(source, { lazyEntries: true, autoClose: false, validateEntrySizes: true, strictFileNames: true }, (error, zip) => {
      if (error) reject(error);
      else resolve(zip);
    });
  });
}

function readEntry(zip: ZipReader): Promise<Entry | undefined> {
  return new Promise((resolve, reject) => {
    function clear() {
      zip.removeListener('entry', onEntry);
      zip.removeListener('end', onEnd);
      zip.removeListener('error', onError);
    }
    function onEntry(entry: Entry) {
      clear();
      resolve(entry);
    }
    function onEnd() {
      clear();
      resolve(undefined);
    }
    function onError(error: Error) {
      clear();
      reject(error);
    }

    zip.once('entry', onEntry);
    zip.once('end', onEnd);
    zip.once('error', onError);
    zip.readEntry();
  });
}

function openEntry(zip: ZipReader, entry: Entry): Promise<Readable> {
  return new Promise((resolve, reject) => {
    zip.openReadStream(entry, (error, stream) => {
      if (error) reject(error);
      else resolve(stream);
    });
  });
}

export async function unpackBackup(source: string, stagingFolder: string): Promise<string[]> {
  const zip = await openBackup(source);
  const sizes = new Map<string, number>();
  let total = 0;
  try {
    for (let entry = await readEntry(zip); entry; entry = await readEntry(zip)) {
      const path = entry.fileName;
      const size = entry.uncompressedSize;
      total += size;
      if ((path !== manifestFile && !allowedFile(path)) || sizes.has(path) || sizes.size >= maxArchiveFiles || size <= 0 ||
          size > maxBytes(path) || total > maxBackupBytes) {
        throw new Error('The backup contains an unexpected path, duplicate file, or oversized entry.');
      }
      sizes.set(path, size);
      const stream = await openEntry(zip, entry);
      await pipeline(stream, createWriteStream(join(stagingFolder, path), { flags: 'wx', mode: 0o600 }));
    }
  } finally {
    zip.close();
  }

  if (!sizes.has(manifestFile)) throw new Error('The backup manifest is missing.');
  const manifest = parseManifest(JSON.parse(await readFile(join(stagingFolder, manifestFile), 'utf8')));
  if (sizes.size !== manifest.files.length + 1) throw new Error('Backup contents do not match the manifest.');

  for (const file of manifest.files) {
    const restoredPath = join(stagingFolder, file.path);
    if (sizes.get(file.path) !== file.bytes || await checksum(restoredPath) !== file.sha256) {
      throw new Error('A backup file is missing or failed its integrity check.');
    }
    if (file.path !== databaseFile) validateRestoredImage(restoredPath, file.path);
  }

  await rm(join(stagingFolder, manifestFile));
  return manifest.files.map(file => file.path).filter(path => path !== databaseFile);
}

import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, realpathSync, renameSync, rmSync, unlinkSync } from 'node:fs';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';
import type { Asset, Campaign, CampaignSummary, Character, Scene, Session } from '../shared/model';
import { campaignSchema } from '../shared/schema';
import { assertPlainDirectory, copyManagedImage, copyStoredImage, imageMime, plainFileSize } from './storage/assets';
import { databaseFile, unpackBackup, writeBackup } from './storage/backup';

const campaignIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const databaseVersion = 1;

function openDatabase(path: string, readOnly: boolean): DatabaseSync {
  const database = new DatabaseSync(path, { readOnly, allowExtension: false });
  try {
    database.exec('PRAGMA trusted_schema = OFF; PRAGMA busy_timeout = 3000;');
    return database;
  } catch (error) {
    database.close();
    throw error;
  }
}

function readAggregate(database: DatabaseSync, expectedId?: string): Campaign {
  const version = database.prepare('PRAGMA user_version').get()?.user_version;
  if (version !== databaseVersion) throw new Error('Unsupported campaign database version.');
  const payload = database.prepare('SELECT payload FROM app_state WHERE singleton = 1').get()?.payload;
  if (typeof payload !== 'string') throw new Error('The campaign database is missing its saved state.');
  const campaign = campaignSchema.parse(JSON.parse(payload));
  if (expectedId !== undefined && campaign.id !== expectedId) {
    throw new Error('Campaign identity does not match its folder.');
  }
  return campaign;
}

function readDatabase(path: string, expectedId?: string, verifyIntegrity = false): Campaign {
  plainFileSize(path);
  const database = openDatabase(path, true);
  try {
    if (verifyIntegrity && database.prepare('PRAGMA quick_check(1)').get()?.quick_check !== 'ok') {
      throw new Error('The restored campaign database failed its integrity check.');
    }
    return readAggregate(database, expectedId);
  } finally {
    database.close();
  }
}

function writeNewDatabase(path: string, input: Campaign): Campaign {
  const campaign = campaignSchema.parse(input);
  const database = openDatabase(path, false);
  try {
    database.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      BEGIN IMMEDIATE;
      CREATE TABLE app_state (
        singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
        payload TEXT NOT NULL CHECK (json_valid(payload))
      ) STRICT;
      PRAGMA user_version = ${databaseVersion};
    `);
    database.prepare('INSERT INTO app_state(singleton, payload) VALUES (1, ?)').run(JSON.stringify(campaign));
    database.exec('COMMIT');
    return campaign;
  } finally {
    database.close();
  }
}

export class Storage {
  private readonly campaigns: string;

  constructor(dataDir: string) {
    this.campaigns = resolve(dataDir, 'campaigns');
    mkdirSync(this.campaigns, { recursive: true, mode: 0o700 });
    assertPlainDirectory(this.campaigns);
  }

  private campaignFolder(id: string): string {
    if (!campaignIdPattern.test(id)) throw new Error('Invalid campaign ID.');
    const folder = join(this.campaigns, id);
    assertPlainDirectory(folder);
    return folder;
  }

  trashCampaign(id: string, moveToTrash: (path: string) => Promise<void>): Promise<void> {
    return moveToTrash(this.campaignFolder(id));
  }

  removeAsset(id: string, assetId: string): Campaign {
    return this.updateCampaign(id, campaign => {
      if (!campaign.assets.some(asset => asset.id === assetId)) throw new Error('Image not found.');

      function unlinkImage<T extends Scene | Character>(entry: T): T {
        return entry.assetId === assetId ? { ...entry, assetId: undefined } : entry;
      }

      function unlinkScene(scene: Scene): Scene {
        const withoutLegacyImage = unlinkImage(scene);
        if (!scene.images?.some(image => image.assetId === assetId)) return withoutLegacyImage;
        return { ...withoutLegacyImage, images: scene.images.filter(image => image.assetId !== assetId) };
      }

      function unlinkSession(session: Session): Session {
        if (!session.prep) return session;
        return {
          ...session,
          prep: {
            ...session.prep,
            scenes: session.prep.scenes.map(unlinkScene),
            characters: session.prep.characters.map(unlinkImage),
          },
        };
      }

      // Keep the immutable file available to any backup already reading it.
      return {
        ...campaign,
        assets: campaign.assets.filter(asset => asset.id !== assetId),
        scenes: campaign.scenes.map(unlinkScene),
        characters: campaign.characters.map(unlinkImage),
        session: campaign.session ? unlinkSession(campaign.session) : undefined,
        history: campaign.history.map(unlinkSession),
      };
    });
  }

  private stagingFolder(): string {
    return mkdtempSync(join(this.campaigns, '.gm-notebook-'));
  }

  listCampaigns(): CampaignSummary[] {
    return readdirSync(this.campaigns, { withFileTypes: true })
      .filter(entry => entry.isDirectory() && campaignIdPattern.test(entry.name))
      .map(entry => {
        try {
          const { id, name, description, session } = this.loadCampaign(entry.name);
          return { id, name, description, active: Boolean(session && !session.endedAt) };
        } catch {
          return {
            id: entry.name,
            name: 'Unavailable campaign',
            description: 'GM Notebook could not read this campaign. You can restore a separate copy from a backup.',
            active: false,
          };
        }
      })
      .sort((left, right) => left.name.localeCompare(right.name) || left.id.localeCompare(right.id));
  }

  createCampaign(name: string, description: string): Campaign {
    const campaign: Campaign = {
      id: randomUUID(),
      name,
      description,
      scenes: [],
      characters: [],
      rules: [],
      assets: [],
      dice: { mode: 'individual', startingDice: 10, sides: 6, successFaces: [] },
      history: [],
    };
    const stage = this.stagingFolder();
    try {
      mkdirSync(join(stage, 'assets'), { mode: 0o700 });
      return this.publishCampaign(stage, campaign);
    } finally {
      rmSync(stage, { recursive: true, force: true });
    }
  }

  private publishCampaign(stage: string, campaign: Campaign): Campaign {
    const saved = writeNewDatabase(join(stage, databaseFile), campaign);
    renameSync(stage, join(this.campaigns, saved.id));
    return saved;
  }

  copyCampaign(id: string, name: string, description: string): Campaign {
    const original = this.loadCampaign(id);
    const folder = this.campaignFolder(id);
    const stage = this.stagingFolder();
    try {
      mkdirSync(join(stage, 'assets'), { mode: 0o700 });
      const imagePaths = new Set(original.assets.map(asset => asset.fileName));
      for (const fileName of imagePaths) copyStoredImage(folder, stage, fileName);
      return this.publishCampaign(stage, {
        ...original,
        id: randomUUID(),
        name,
        description,
        session: undefined,
        history: [],
      });
    } finally {
      rmSync(stage, { recursive: true, force: true });
    }
  }

  loadCampaign(id: string): Campaign {
    return readDatabase(join(this.campaignFolder(id), databaseFile), id);
  }

  updateCampaign(id: string, mutate: (campaign: Campaign) => Campaign): Campaign {
    const path = join(this.campaignFolder(id), databaseFile);
    plainFileSize(path);
    const database = openDatabase(path, false);
    try {
      database.exec('PRAGMA synchronous = FULL; BEGIN IMMEDIATE;');
      const current = readAggregate(database, id);
      const updated = campaignSchema.parse(mutate(current));
      if (updated.id !== id) throw new Error('Campaign ID cannot change.');
      database.prepare('UPDATE app_state SET payload = ? WHERE singleton = 1').run(JSON.stringify(updated));
      database.exec('COMMIT');
      return updated;
    } finally {
      database.close();
    }
  }

  importAsset(id: string, source: string): Campaign {
    const folder = this.campaignFolder(id);
    const fileName = copyManagedImage(source, folder);
    try {
      const mediaType = imageMime(fileName);
      if (!mediaType) throw new Error('Unknown imported image format.');
      const asset: Asset = {
        id: randomUUID(),
        name: basename(source, extname(source)).trim().slice(0, 160) || 'Untitled image',
        description: '',
        mediaType,
        fileName,
        hotspots: [],
      };
      return this.updateCampaign(id, campaign => ({ ...campaign, assets: [...campaign.assets, asset] }));
    } catch (error) {
      rmSync(join(folder, fileName), { force: true });
      throw error;
    }
  }

  replaceAsset(id: string, assetId: string, source: string): Campaign {
    const existing = this.loadCampaign(id).assets.find(asset => asset.id === assetId);
    if (!existing) throw new Error('Image not found.');
    const folder = this.campaignFolder(id);
    const fileName = copyManagedImage(source, folder);
    try {
      const mediaType = imageMime(fileName);
      if (!mediaType) throw new Error('Unknown imported image format.');
      return this.updateCampaign(id, campaign => {
        if (!campaign.assets.some(asset => asset.id === assetId)) throw new Error('Image not found.');
        return {
          ...campaign,
          assets: campaign.assets.map(asset => asset.id === assetId ? { ...asset, fileName, mediaType } : asset),
        };
      });
    } catch (error) {
      rmSync(join(folder, fileName), { force: true });
      throw error;
    }
  }

  resolveAsset(id: string, assetId: string): string {
    const folder = this.campaignFolder(id);
    const { assets } = this.loadCampaign(id);
    const asset = assets.find(candidate => candidate.id === assetId);
    if (!asset || imageMime(asset.fileName) !== asset.mediaType) throw new Error('Image not found.');
    assertPlainDirectory(join(folder, 'assets'));
    const path = join(folder, asset.fileName);
    plainFileSize(path);
    return path;
  }

  async exportBackup(id: string, destination: string): Promise<void> {
    const exportFolder = realpathSync(dirname(destination));
    const fromLibrary = relative(realpathSync(this.campaigns), exportFolder);
    const insideLibrary = !isAbsolute(fromLibrary) && fromLibrary !== '..' && !fromLibrary.startsWith(`..${sep}`);
    if (insideLibrary) throw new Error('Choose a backup location outside the managed campaign library.');
    const folder = this.campaignFolder(id);
    const path = join(folder, databaseFile);
    const stage = this.stagingFolder();
    const snapshotPath = join(stage, databaseFile);
    try {
      plainFileSize(path);
      const database = openDatabase(path, true);
      try {
        await backup(database, snapshotPath);
      } finally {
        database.close();
      }
      const { assets } = readDatabase(snapshotPath, id);
      if (assets.length) assertPlainDirectory(join(folder, 'assets'));
      await writeBackup(snapshotPath, folder, assets.map(asset => asset.fileName), destination);
    } finally {
      rmSync(stage, { recursive: true, force: true });
    }
  }

  async restoreBackup(source: string): Promise<Campaign> {
    const stage = this.stagingFolder();
    try {
      mkdirSync(join(stage, 'assets'), { mode: 0o700 });
      const files = new Set(await unpackBackup(source, stage));
      const path = join(stage, databaseFile);
      const original = readDatabase(path, undefined, true);
      const referenced = new Set(original.assets.map(asset => {
        if (!files.has(asset.fileName) || imageMime(asset.fileName) !== asset.mediaType) {
          throw new Error('A saved image reference is missing or invalid.');
        }
        return asset.fileName;
      }));
      if (referenced.size !== files.size) throw new Error('The backup contains unreferenced images.');
      unlinkSync(path);
      rmSync(`${path}-wal`, { force: true });
      rmSync(`${path}-shm`, { force: true });
      return this.publishCampaign(stage, { ...original, id: randomUUID() });
    } finally {
      rmSync(stage, { recursive: true, force: true });
    }
  }
}

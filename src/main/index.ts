import { app, BrowserWindow, dialog, ipcMain, net, protocol, session, shell } from 'electron';
import type { IpcMainInvokeEvent } from 'electron';
import { pathToFileURL } from 'node:url';
import { applyGameplayCommand } from '../gameplay/gameplay';
import { assetEditSchema, campaignEditSchema, gameplayCommandSchema, idSchema, nameSchema, textSchema } from '../shared/schema';
import { Storage } from './storage';

declare const MAIN_WINDOW_WEBPACK_ENTRY: string;
declare const MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY: string;

protocol.registerSchemesAsPrivileged([{ scheme: 'gm-asset', privileges: { standard: true, secure: true } }]);

let window: BrowserWindow | undefined;

function openWindow(): void {
  window = new BrowserWindow({
    title: 'GM Notebook',
    width: 1440,
    height: 940,
    minWidth: 1024,
    minHeight: 640,
    backgroundColor: '#151923',
    webPreferences: {
      preload: MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY,
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true,
      devTools: !app.isPackaged,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.on('closed', () => { window = undefined; });
  void window.loadURL(MAIN_WINDOW_WEBPACK_ENTRY);
}

function installHandlers(storage: Storage): void {
  function add(name: string, handler: (...args: unknown[]) => unknown): void {
    ipcMain.handle(`notebook:${name}`, (event: IpcMainInvokeEvent, ...args: unknown[]) => {
      if (!window || event.sender !== window.webContents || event.senderFrame !== event.sender.mainFrame) {
        throw new Error('Unrecognized notebook window.');
      }
      return handler(...args);
    });
  }

  add('listCampaigns', () => storage.listCampaigns());
  add('createCampaign', (name, description) => storage.createCampaign(nameSchema.parse(name), textSchema.parse(description)));
  add('copyCampaign', (id, name, description) => storage.copyCampaign(idSchema.parse(id), nameSchema.parse(name), textSchema.parse(description)));
  add('loadCampaign', id => storage.loadCampaign(idSchema.parse(id)));
  add('trashCampaign', async id => {
    const campaignId = idSchema.parse(id);
    const { name, session: activeSession } = storage.loadCampaign(campaignId);
    const result = await dialog.showMessageBox(window!, {
      type: 'warning',
      title: 'Move campaign to Trash',
      message: `Move “${name}” to Trash?`,
      detail: activeSession
        ? 'This campaign has a session in progress. Its prep, media, active session, and history will go to the system Trash together.'
        : 'The campaign’s prep, media, and session history will go to the system Trash together.',
      buttons: ['Cancel', 'Move to Trash'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
    });
    if (result.response !== 1) return false;
    await storage.trashCampaign(campaignId, path => shell.trashItem(path));
    return true;
  });
  add('savePrep', (id, input) => {
    const prep = campaignEditSchema.parse(input);
    return storage.updateCampaign(idSchema.parse(id), campaign => ({ ...campaign, ...prep }));
  });
  add('play', (id, input) => {
    const command = gameplayCommandSchema.parse(input);
    return storage.updateCampaign(idSchema.parse(id), campaign => applyGameplayCommand(campaign, command));
  });
  async function pickImage(title: string): Promise<string | undefined> {
    const value = await dialog.showOpenDialog(window!, {
      title, properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp'] }],
    });
    return value.filePaths[0];
  }

  add('importAsset', async id => {
    const campaignId = idSchema.parse(id);
    const source = await pickImage('Import an image');
    return source ? storage.importAsset(campaignId, source) : null;
  });
  add('replaceAsset', async (id, assetId) => {
    const campaignId = idSchema.parse(id);
    const imageId = idSchema.parse(assetId);
    const source = await pickImage('Replace image and keep its references');
    return source ? storage.replaceAsset(campaignId, imageId, source) : null;
  });
  add('removeAsset', async (id, assetId) => {
    const campaignId = idSchema.parse(id);
    const imageId = idSchema.parse(assetId);
    const asset = storage.loadCampaign(campaignId).assets.find(image => image.id === imageId);
    if (!asset) throw new Error('Image not found.');
    const result = await dialog.showMessageBox(window!, {
      type: 'warning',
      title: 'Remove image',
      message: `Remove “${asset.name}” from this campaign?`,
      detail: 'This removes its description, hotspots, and image links in scenes and characters, including saved session references. Your original imported file is kept.',
      buttons: ['Cancel', 'Remove image'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
    });
    return result.response === 1 ? storage.removeAsset(campaignId, imageId) : null;
  });
  add('saveAsset', (id, input) => {
    const edit = assetEditSchema.parse(input);
    return storage.updateCampaign(idSchema.parse(id), campaign => {
      if (!campaign.assets.some(asset => asset.id === edit.id)) throw new Error('Image not found.');
      return { ...campaign, assets: campaign.assets.map(asset => asset.id === edit.id ? { ...asset, ...edit } : asset) };
    });
  });
  add('exportCampaign', async id => {
    const campaignId = idSchema.parse(id);
    const { name } = storage.loadCampaign(campaignId);
    const filename = name.replace(/[<>:"/\\|?*]/g, '-');
    const value = await dialog.showSaveDialog(window!, {
      title: 'Export campaign backup', defaultPath: `${filename}.zip`,
      filters: [{ name: 'Campaign backup', extensions: ['zip'] }],
    });
    if (!value.filePath) return false;
    await storage.exportBackup(campaignId, value.filePath);
    return true;
  });
  add('restoreCampaign', async () => {
    const value = await dialog.showOpenDialog(window!, {
      title: 'Restore a campaign backup', properties: ['openFile'],
      filters: [{ name: 'Campaign backup', extensions: ['zip'] }],
    });
    const source = value.filePaths[0];
    return source ? storage.restoreBackup(source) : null;
  });
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  const storage = new Storage(app.getPath('userData'));
  protocol.handle('gm-asset', async request => {
    try {
      const url = new URL(request.url);
      if (request.method !== 'GET' || url.host !== 'local') return new Response(null, { status: 404 });
      const parts = url.pathname.split('/').slice(1);
      if (parts.length !== 2) return new Response(null, { status: 404 });
      const file = storage.resolveAsset(idSchema.parse(parts[0]), idSchema.parse(parts[1]));
      const result = await net.fetch(pathToFileURL(file).href);
      return new Response(result.body, {
        status: result.status,
        headers: {
          'Content-Type': result.headers.get('Content-Type') ?? 'application/octet-stream',
          'Cache-Control': 'no-store',
        },
      });
    } catch {
      return new Response(null, { status: 404 });
    }
  });
  installHandlers(storage);
  openWindow();
  app.on('activate', () => { if (!window) openWindow(); });
}).catch(error => {
  dialog.showErrorBox('GM Notebook could not start', error instanceof Error ? error.message : String(error));
  app.quit();
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

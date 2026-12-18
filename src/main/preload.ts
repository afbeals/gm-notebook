import { contextBridge, ipcRenderer } from 'electron';
import type { NotebookApi } from '../shared/model';

const notebook: NotebookApi = {
  copyCampaign: (id, name, description) => ipcRenderer.invoke('notebook:copyCampaign', id, name, description),
  listCampaigns: () => ipcRenderer.invoke('notebook:listCampaigns'),
  createCampaign: (name, description) => ipcRenderer.invoke('notebook:createCampaign', name, description),
  trashCampaign: id => ipcRenderer.invoke('notebook:trashCampaign', id),
  loadCampaign: id => ipcRenderer.invoke('notebook:loadCampaign', id),
  savePrep: (id, prep) => ipcRenderer.invoke('notebook:savePrep', id, prep),
  play: (id, command) => ipcRenderer.invoke('notebook:play', id, command),
  importAsset: id => ipcRenderer.invoke('notebook:importAsset', id),
  replaceAsset: (id, assetId) => ipcRenderer.invoke('notebook:replaceAsset', id, assetId),
  removeAsset: (id, assetId) => ipcRenderer.invoke('notebook:removeAsset', id, assetId),
  saveAsset: (id, asset) => ipcRenderer.invoke('notebook:saveAsset', id, asset),
  exportCampaign: id => ipcRenderer.invoke('notebook:exportCampaign', id),
  restoreCampaign: () => ipcRenderer.invoke('notebook:restoreCampaign'),
};

contextBridge.exposeInMainWorld('notebook', notebook);

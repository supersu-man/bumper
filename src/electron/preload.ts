import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';
import type { BumpType, IpcChannel } from './enums';
import type { ElectronAPI } from './interfaces';

// Sandboxed preload scripts cannot require() relative modules at runtime.
// Keep channel strings inline while type-checking against IpcChannel.
const IPC_CHANNEL: { [K in keyof typeof IpcChannel]: `${(typeof IpcChannel)[K]}` } = {
  GetPaths: 'getPaths',
  AddPath: 'addPath',
  DeletePath: 'deletePath',
  GetProjectVersions: 'getProjectVersions',
  BumpProject: 'bumpProject',
  GitStatus: 'gitStatus',
  GitInfo: 'gitInfo',
  CommitTagPush: 'commitTagPush',
  RevertRelease: 'revertRelease',
  UpdateProgress: 'updateProgress',
};

const api: ElectronAPI = {
  getPaths: () => ipcRenderer.invoke(IPC_CHANNEL.GetPaths),
  addPath: () => ipcRenderer.invoke(IPC_CHANNEL.AddPath),
  deletePath: (projectPath: string) => ipcRenderer.invoke(IPC_CHANNEL.DeletePath, projectPath),
  getProjectVersions: (projectPath: string) =>
    ipcRenderer.invoke(IPC_CHANNEL.GetProjectVersions, projectPath),
  bumpProject: (projectPath: string, bumpType: BumpType) =>
    ipcRenderer.invoke(IPC_CHANNEL.BumpProject, projectPath, bumpType),
  gitStatus: (projectPath: string) => ipcRenderer.invoke(IPC_CHANNEL.GitStatus, projectPath),
  gitInfo: (projectPath?: string) => ipcRenderer.invoke(IPC_CHANNEL.GitInfo, projectPath),
  commitTagPush: (projectPath: string, version: string) =>
    ipcRenderer.invoke(IPC_CHANNEL.CommitTagPush, projectPath, version),
  revertRelease: (projectPath: string) =>
    ipcRenderer.invoke(IPC_CHANNEL.RevertRelease, projectPath),

  onUpdateProgress: (callback: (progress: number) => void) => {
    const listener = (_event: IpcRendererEvent, progress: number) => callback(progress);
    ipcRenderer.on(IPC_CHANNEL.UpdateProgress, listener);
    return () => {
      ipcRenderer.removeListener(IPC_CHANNEL.UpdateProgress, listener);
    };
  },
};

contextBridge.exposeInMainWorld('api', api);

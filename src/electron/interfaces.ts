import { BumpType, FileType, ProjectType } from './enums';

export interface Version {
  current: string;
  new: string;
}

export interface FilePath {
  path: string;
  type: FileType;
}

export interface FolderPath {
  path: string;
  name: string;
  type: ProjectType;
  files: FilePath[];
}

export interface ProjectVersions {
  supported: boolean;
  projectType?: ProjectType;
  message?: string;
  versionParts?: 2 | 3;
  versionCode?: string;
  versionName?: string;
  version?: string;
}

export interface GitInfo {
  userName?: string;
  userEmail?: string;
  branch?: string;
  remoteUrl?: string;
}

export interface ElectronAPI {
  getPaths: () => Promise<FolderPath[]>;
  addPath: () => Promise<{ error: boolean; message?: string; folderPath?: FolderPath }>;
  deletePath: (projectPath: string) => Promise<string>;

  getProjectVersions: (projectPath: string) => Promise<ProjectVersions>;
  bumpProject: (
    projectPath: string,
    bumpType: BumpType
  ) => Promise<{ error: boolean; message?: string }>;

  gitStatus: (projectPath: string) => Promise<number>;
  gitInfo: (projectPath?: string) => Promise<GitInfo>;
  commitTagPush: (
    projectPath: string,
    version: string
  ) => Promise<{ error: boolean; message?: string }>;
  revertRelease: (projectPath: string) => Promise<{ error: boolean; message?: string }>;

  onUpdateProgress: (callback: (progress: number) => void) => () => void;
}

declare global {
  interface Window {
    api: ElectronAPI;
  }
}

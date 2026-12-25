import { Injectable } from '@angular/core';
import { BumpType } from '../../electron/enums';
import { FolderPath, GitInfo, ProjectVersions } from '../../electron/interfaces';

@Injectable({
  providedIn: 'root',
})
export class ElectronService {
  getPaths(): Promise<FolderPath[]> {
    return window.api.getPaths();
  }

  addPath(): Promise<{ error: boolean; message?: string; folderPath?: FolderPath }> {
    return window.api.addPath();
  }

  deletePath(projectPath: string): Promise<string> {
    return window.api.deletePath(projectPath);
  }

  getProjectVersions(projectPath: string): Promise<ProjectVersions> {
    return window.api.getProjectVersions(projectPath);
  }

  bumpProject(
    projectPath: string,
    bumpType: BumpType
  ): Promise<{ error: boolean; message?: string }> {
    return window.api.bumpProject(projectPath, bumpType);
  }

  gitStatus(projectPath: string): Promise<number> {
    return window.api.gitStatus(projectPath);
  }

  gitInfo(projectPath?: string): Promise<GitInfo> {
    return window.api.gitInfo(projectPath);
  }

  revertRelease(projectPath: string): Promise<{ error: boolean; message?: string }> {
    return window.api.revertRelease(projectPath);
  }

  onUpdateProgress(callback: (progress: number) => void): () => void {
    return window.api.onUpdateProgress(callback);
  }
}

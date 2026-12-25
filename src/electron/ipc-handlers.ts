import { ipcMain, dialog } from 'electron';
import { FolderPath } from './interfaces';
import { fileOperations } from './files';
import { gitOperations } from './git';
import { GIT_MESSAGES, GIT_STATUS_CODES } from './constants';
import { BumpType, IpcChannel } from './enums';

export const setupIpcHandlers = (): void => {
  ipcMain.handle(IpcChannel.GetPaths, () => {
    return fileOperations.getFolderPaths();
  });

  ipcMain.handle(IpcChannel.AddPath, () => {
    const result = dialog.showOpenDialogSync({ properties: ['openDirectory'] });

    if (!result || !result.length) {
      return { error: true, message: GIT_MESSAGES.NO_FOLDER_SELECTED };
    }

    const projectPath = result[0];

    if (!fileOperations.validateProjectPath(projectPath)) {
      return { error: true, message: GIT_MESSAGES.NO_GRADLE };
    }

    const projectsPaths = fileOperations.getFolderPaths();

    const existing = projectsPaths.find((obj) => obj.path === projectPath);
    if (existing) {
      return { error: true, message: GIT_MESSAGES.PATH_EXISTS };
    }

    const folderPath = fileOperations.createFolderPath(projectPath);
    if (!folderPath) {
      return { error: true, message: GIT_MESSAGES.NO_GRADLE };
    }

    projectsPaths.push(folderPath);
    fileOperations.writeFolderPaths(projectsPaths);

    return { error: false, folderPath };
  });

  ipcMain.handle(IpcChannel.DeletePath, (_event, projectPath: string) => {
    let projectsPaths = fileOperations.getFolderPaths();
    projectsPaths = projectsPaths.filter(
      (folderPath: FolderPath) => folderPath.path !== projectPath
    );
    fileOperations.writeFolderPaths(projectsPaths);
    return 'success';
  });

  ipcMain.handle(IpcChannel.GetProjectVersions, (_event, projectPath: string) => {
    return fileOperations.getProjectVersions(projectPath);
  });

  ipcMain.handle(
    IpcChannel.BumpProject,
    async (_event, projectPath: string, bumpType: BumpType) => {
      try {
        const newVersion = fileOperations.bumpProjectFiles(projectPath, bumpType);
        await gitOperations.commitTagPush(projectPath, newVersion);
        return { error: false };
      } catch (error) {
        return { error: true, message: (error as Error).message };
      }
    }
  );

  ipcMain.handle(IpcChannel.CommitTagPush, async (_event, projectPath: string, version: string) => {
    try {
      await gitOperations.commitTagPush(projectPath, version);
      return { error: false };
    } catch (error) {
      return { error: true, message: (error as Error).message };
    }
  });

  ipcMain.handle(IpcChannel.GitStatus, async (_event, projectPath: string) => {
    try {
      return await gitOperations.getStatus(projectPath);
    } catch {
      return GIT_STATUS_CODES.UNCOMMITTED_CHANGES;
    }
  });

  ipcMain.handle(IpcChannel.GitInfo, async (_event, projectPath?: string) => {
    try {
      return await gitOperations.getGitInfo(projectPath);
    } catch {
      return {};
    }
  });

  ipcMain.handle(IpcChannel.RevertRelease, async (_event, projectPath: string) => {
    try {
      await gitOperations.revertRelease(projectPath);
      return { error: false };
    } catch (error) {
      return { error: true, message: (error as Error).message };
    }
  });
};

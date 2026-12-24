import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import { FolderPath, ProjectVersions } from './interfaces';
import { BumpType, FileType, ProjectType } from './enums';
import {
  bumpVersion,
  extractGradleVersions,
  extractPackageVersion,
  getVersionPartsCount,
  replaceGradleVersions,
  replacePackageVersion,
} from './version';

const pathsFilePath = path.join(app.getPath('userData'), 'paths.json');

const UNSUPPORTED_PROJECT_MESSAGE =
  'Project is not supported. Supported projects: Gradle (app/build.gradle), Gradle Kotlin (app/build.gradle.kts), or Package (package.json with optional package-lock.json) using numeric versions (e.g. 1.2 or 1.2.3).';

export const fileOperations = {
  getFolderPaths: (): FolderPath[] => {
    if (!fs.existsSync(pathsFilePath)) {
      fs.writeFileSync(pathsFilePath, '[]');
      return [];
    }
    try {
      const jsonString = fs.readFileSync(pathsFilePath, 'utf8');
      const parsed: unknown = JSON.parse(jsonString || '[]');
      return Array.isArray(parsed) ? (parsed as FolderPath[]) : [];
    } catch {
      return [];
    }
  },

  writeFolderPaths: (folderPaths: FolderPath[]): void => {
    fs.writeFileSync(pathsFilePath, JSON.stringify(folderPaths));
  },

  validateProjectPath: (projectPath: string): boolean => {
    return fileOperations.createFolderPath(projectPath) !== null;
  },

  createFolderPath: (projectPath: string): FolderPath | null => {
    const gradle = path.join(projectPath, 'app', FileType.Gradle);
    const gradleKt = path.join(projectPath, 'app', FileType.GradleKotlin);
    const myPackage = path.join(projectPath, FileType.Package);
    const myPackageLock = path.join(projectPath, FileType.PackageLock);

    const baseName = path.basename(projectPath);

    if (fs.existsSync(gradle)) {
      return {
        name: baseName,
        path: projectPath,
        type: ProjectType.Gradle,
        files: [{ path: gradle, type: FileType.Gradle }],
      };
    }

    if (fs.existsSync(gradleKt)) {
      return {
        name: baseName,
        path: projectPath,
        type: ProjectType.GradleKotlin,
        files: [{ path: gradleKt, type: FileType.GradleKotlin }],
      };
    }

    if (fs.existsSync(myPackage)) {
      if (fs.existsSync(myPackageLock)) {
        return {
          name: baseName,
          path: projectPath,
          type: ProjectType.PackageWithLock,
          files: [
            { path: myPackage, type: FileType.Package },
            { path: myPackageLock, type: FileType.PackageLock },
          ],
        };
      }
      return {
        name: baseName,
        path: projectPath,
        type: ProjectType.Package,
        files: [{ path: myPackage, type: FileType.Package }],
      };
    }

    return null;
  },

  getProjectVersions: (projectPath: string): ProjectVersions => {
    const detected = fileOperations.createFolderPath(projectPath);
    if (!detected) {
      return {
        supported: false,
        message: UNSUPPORTED_PROJECT_MESSAGE,
      };
    }

    if (detected.type === ProjectType.Gradle || detected.type === ProjectType.GradleKotlin) {
      const file = detected.files[0];
      const content = fs.readFileSync(file.path, 'utf8');
      const extracted = extractGradleVersions(
        content,
        file.type as FileType.Gradle | FileType.GradleKotlin
      );
      if (!extracted) {
        return {
          supported: false,
          projectType: detected.type,
          message:
            'Project is not supported. Could not find numeric versionCode and versionName (e.g. 1.2 or 1.2.3).',
        };
      }

      const versionParts = getVersionPartsCount(extracted.versionName);
      if (!versionParts) {
        return {
          supported: false,
          projectType: detected.type,
          message:
            'Project is not supported. Only numeric versions (e.g. 1.2 or 1.2.3) are supported.',
        };
      }

      return {
        supported: true,
        projectType: detected.type,
        versionParts,
        versionCode: extracted.versionCode,
        versionName: extracted.versionName,
      };
    }

    if (detected.type === ProjectType.Package || detected.type === ProjectType.PackageWithLock) {
      const packageContent = fs.readFileSync(detected.files[0].path, 'utf8');
      const version = extractPackageVersion(packageContent);
      if (!version) {
        return {
          supported: false,
          projectType: detected.type,
          message:
            'Project is not supported. Could not find a numeric version (e.g. 1.2 or 1.2.3) in package.json.',
        };
      }

      const versionParts = getVersionPartsCount(version);
      if (!versionParts) {
        return {
          supported: false,
          projectType: detected.type,
          message:
            'Project is not supported. Only numeric versions (e.g. 1.2 or 1.2.3) are supported.',
        };
      }

      return {
        supported: true,
        projectType: detected.type,
        versionParts,
        version,
      };
    }

    return {
      supported: false,
      message: UNSUPPORTED_PROJECT_MESSAGE,
    };
  },

  bumpProjectFiles: (projectPath: string, bumpType: BumpType): string => {
    const detected = fileOperations.createFolderPath(projectPath);
    if (!detected) {
      throw new Error(UNSUPPORTED_PROJECT_MESSAGE);
    }

    if (detected.type === ProjectType.Gradle || detected.type === ProjectType.GradleKotlin) {
      const file = detected.files[0];
      const content = fs.readFileSync(file.path, 'utf8');
      const extracted = extractGradleVersions(
        content,
        file.type as FileType.Gradle | FileType.GradleKotlin
      );
      if (!extracted) {
        throw new Error('Could not find numeric versionCode and versionName in Gradle file');
      }

      const newVersionCode = `${Number(extracted.versionCode) + 1}`;
      const newVersionName = bumpVersion(extracted.versionName, bumpType);
      if (!newVersionName) {
        throw new Error('Could not bump Gradle versionName');
      }

      const updatedContent = replaceGradleVersions(
        content,
        file.type as FileType.Gradle | FileType.GradleKotlin,
        newVersionName,
        newVersionCode
      );
      fs.writeFileSync(file.path, updatedContent);
      return newVersionName;
    }

    if (detected.type === ProjectType.Package || detected.type === ProjectType.PackageWithLock) {
      const packagePath = detected.files[0].path;
      const packageContent = fs.readFileSync(packagePath, 'utf8');
      const currentVersion = extractPackageVersion(packageContent);
      if (!currentVersion) {
        throw new Error('Could not find numeric version in package.json');
      }

      const newVersion = bumpVersion(currentVersion, bumpType);
      if (!newVersion) {
        throw new Error('Could not bump package.json version');
      }

      const lockPath = detected.files[1]?.path;
      const packageLockContent = lockPath ? fs.readFileSync(lockPath, 'utf8') : undefined;
      const { packageContent: updatedPackage, packageLockContent: updatedLock } =
        replacePackageVersion(packageContent, newVersion, packageLockContent);

      fs.writeFileSync(packagePath, updatedPackage);
      if (lockPath && updatedLock !== undefined) {
        fs.writeFileSync(lockPath, updatedLock);
      }
      return newVersion;
    }

    throw new Error(UNSUPPORTED_PROJECT_MESSAGE);
  },
};

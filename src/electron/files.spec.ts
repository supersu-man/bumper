import path from 'path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BumpType, FileType, ProjectType } from './enums';

const mockFs = vi.hoisted(() => ({
  existsSync: vi.fn(),
  readFileSync: vi.fn(),
  writeFileSync: vi.fn(),
}));

vi.mock('fs', () => ({
  default: mockFs,
  ...mockFs,
}));

vi.mock('electron', () => ({
  app: {
    getPath: vi.fn(() => '/mock-user-data'),
  },
}));

import { fileOperations } from './files';

describe('fileOperations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('initializes paths.json when missing and returns parsed paths', () => {
    mockFs.existsSync.mockReturnValue(false);
    mockFs.readFileSync.mockReturnValue('[]');

    const paths = fileOperations.getFolderPaths();

    expect(mockFs.writeFileSync).toHaveBeenCalledWith(
      path.join('/mock-user-data', 'paths.json'),
      '[]'
    );
    expect(paths).toEqual([]);
  });

  it('validates project paths for Gradle, Gradle Kotlin, and npm projects', () => {
    mockFs.existsSync.mockImplementation((target: string) =>
      target.endsWith(path.join('app', FileType.GradleKotlin))
    );

    expect(fileOperations.validateProjectPath('/repo')).toBe(true);

    mockFs.existsSync.mockReturnValue(false);
    expect(fileOperations.validateProjectPath('/empty')).toBe(false);
  });

  it('creates FolderPath for Gradle Kotlin project', () => {
    mockFs.existsSync.mockImplementation(
      (target: string) => target === path.join('/android-app', 'app', FileType.GradleKotlin)
    );

    const folder = fileOperations.createFolderPath('/android-app');

    expect(folder).toEqual({
      name: 'android-app',
      path: '/android-app',
      type: ProjectType.GradleKotlin,
      files: [
        {
          path: path.join('/android-app', 'app', FileType.GradleKotlin),
          type: FileType.GradleKotlin,
        },
      ],
    });
  });

  it('creates FolderPath for package.json with package-lock.json', () => {
    mockFs.existsSync.mockImplementation(
      (target: string) =>
        target === path.join('/my-app', FileType.Package) ||
        target === path.join('/my-app', FileType.PackageLock)
    );

    const folder = fileOperations.createFolderPath('/my-app');

    expect(folder).toEqual({
      name: 'my-app',
      path: '/my-app',
      type: ProjectType.PackageWithLock,
      files: [
        { path: path.join('/my-app', FileType.Package), type: FileType.Package },
        { path: path.join('/my-app', FileType.PackageLock), type: FileType.PackageLock },
      ],
    });
  });

  it('creates FolderPath for package.json without package-lock.json', () => {
    mockFs.existsSync.mockImplementation(
      (target: string) => target === path.join('/my-app', FileType.Package)
    );

    const folder = fileOperations.createFolderPath('/my-app');

    expect(folder).toEqual({
      name: 'my-app',
      path: '/my-app',
      type: ProjectType.Package,
      files: [{ path: path.join('/my-app', FileType.Package), type: FileType.Package }],
    });
  });

  it('returns empty array when paths.json contains invalid JSON', () => {
    mockFs.existsSync.mockReturnValue(true);
    mockFs.readFileSync.mockReturnValue('{invalid json');

    expect(fileOperations.getFolderPaths()).toEqual([]);
  });

  it('returns null when creating FolderPath for an unsupported directory', () => {
    mockFs.existsSync.mockReturnValue(false);
    expect(fileOperations.createFolderPath('/unsupported')).toBeNull();
  });

  it('gets project versions for a supported package.json project', () => {
    mockFs.existsSync.mockImplementation(
      (target: string) => target === path.join('/my-app', FileType.Package)
    );
    mockFs.readFileSync.mockReturnValue('{\n  "name": "my-app",\n  "version": "1.2.3"\n}');

    expect(fileOperations.getProjectVersions('/my-app')).toEqual({
      supported: true,
      projectType: ProjectType.Package,
      versionParts: 3,
      version: '1.2.3',
    });
  });

  it('marks projects with pre-release/beta versions as unsupported', () => {
    mockFs.existsSync.mockImplementation(
      (target: string) => target === path.join('/my-app', FileType.Package)
    );
    mockFs.readFileSync.mockReturnValue('{\n  "name": "my-app",\n  "version": "1.2.3-beta.1"\n}');

    const result = fileOperations.getProjectVersions('/my-app');
    expect(result.supported).toBe(false);
    expect(result.projectType).toBe(ProjectType.Package);
  });

  it('bumps package.json and package-lock.json directly in Electron', () => {
    mockFs.existsSync.mockImplementation(
      (target: string) =>
        target === path.join('/my-app', FileType.Package) ||
        target === path.join('/my-app', FileType.PackageLock)
    );
    mockFs.readFileSync.mockImplementation((target: string) => {
      if (target === path.join('/my-app', FileType.Package)) {
        return '{\n  "name": "my-app",\n  "version": "1.2.3"\n}';
      }
      return '{\n  "name": "my-app",\n  "version": "1.2.3",\n  "packages": {\n    "": {\n      "version": "1.2.3"\n    }\n  }\n}';
    });

    const newVersion = fileOperations.bumpProjectFiles('/my-app', BumpType.Minor);

    expect(newVersion).toBe('1.3.0');
    expect(mockFs.writeFileSync).toHaveBeenCalledTimes(2);
    expect(mockFs.writeFileSync).toHaveBeenCalledWith(
      path.join('/my-app', FileType.Package),
      expect.stringContaining('"version": "1.3.0"')
    );
    expect(mockFs.writeFileSync).toHaveBeenCalledWith(
      path.join('/my-app', FileType.PackageLock),
      expect.stringContaining('"version": "1.3.0"')
    );
  });
});

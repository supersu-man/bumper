import path from 'path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FileType, ProjectType } from './enums';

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

  it('creates FolderPath for a package project when both package.json and lockfile exist', () => {
    mockFs.existsSync.mockImplementation(
      (target: string) =>
        target === path.join('/my-app', FileType.Package) ||
        target === path.join('/my-app', FileType.PackageLock)
    );

    const folder = fileOperations.createFolderPath('/my-app');

    expect(folder).toEqual({
      name: 'my-app',
      path: '/my-app',
      type: ProjectType.Package,
      files: [
        { path: path.join('/my-app', FileType.Package), type: FileType.Package },
        { path: path.join('/my-app', FileType.PackageLock), type: FileType.PackageLock },
      ],
    });
  });

  it('returns null when creating FolderPath for an unsupported directory', () => {
    mockFs.existsSync.mockReturnValue(false);
    expect(fileOperations.createFolderPath('/unsupported')).toBeNull();
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockExecFile = vi.hoisted(() => vi.fn());

vi.mock('child_process', () => ({
  execFile: mockExecFile,
}));

import { gitOperations } from './git';

type ExecFileCallback = (error: Error | null, result: { stdout: string; stderr: string }) => void;

function mockGitResponses(responses: Array<{ stdout?: string; stderr?: string }>) {
  for (const res of responses) {
    mockExecFile.mockImplementationOnce(
      (_cmd: string, _args: string[], _opts: unknown, cb: ExecFileCallback) => {
        cb(null, { stdout: res.stdout ?? '', stderr: res.stderr ?? '' });
      }
    );
  }
}

describe('gitOperations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 1 when working tree has uncommitted changes', async () => {
    mockGitResponses([{ stdout: ' M package.json\n' }]);
    await expect(gitOperations.getStatus('/repo')).resolves.toBe(1);
  });

  it('returns 2 when branch is not up to date', async () => {
    mockGitResponses([{ stdout: '' }, { stdout: 'Your branch is behind' }]);
    await expect(gitOperations.getStatus('/repo')).resolves.toBe(2);
  });

  it('returns 3 when push does not report up-to-date', async () => {
    mockGitResponses([
      { stdout: '' },
      { stdout: 'Your branch is up to date' },
      { stdout: '', stderr: 'rejected' },
    ]);
    await expect(gitOperations.getStatus('/repo')).resolves.toBe(3);
  });

  it('returns 5 when clean, up to date, and pushable', async () => {
    mockGitResponses([
      { stdout: '' },
      { stdout: 'Your branch is up to date' },
      { stdout: '', stderr: 'Everything up-to-date' },
    ]);
    await expect(gitOperations.getStatus('/repo')).resolves.toBe(5);
  });

  it('runs git add, commit, tag, and push with argument arrays in commitTagPush', async () => {
    mockGitResponses([{}, {}, {}, {}, {}]);
    await gitOperations.commitTagPush('/repo', '1.2.3');

    expect(mockExecFile).toHaveBeenNthCalledWith(
      1,
      'git',
      ['add', '-A'],
      { cwd: '/repo' },
      expect.any(Function)
    );
    expect(mockExecFile).toHaveBeenNthCalledWith(
      2,
      'git',
      ['commit', '-m', 'v1.2.3'],
      { cwd: '/repo' },
      expect.any(Function)
    );
    expect(mockExecFile).toHaveBeenNthCalledWith(
      3,
      'git',
      ['tag', 'v1.2.3'],
      { cwd: '/repo' },
      expect.any(Function)
    );
    expect(mockExecFile).toHaveBeenNthCalledWith(
      4,
      'git',
      ['push'],
      { cwd: '/repo' },
      expect.any(Function)
    );
    expect(mockExecFile).toHaveBeenNthCalledWith(
      5,
      'git',
      ['push', '--tags'],
      { cwd: '/repo' },
      expect.any(Function)
    );
  });

  it('trims tag and commit message before reverting in revertRelease', async () => {
    mockGitResponses([{ stdout: 'v1.2.3\n' }, { stdout: 'v1.2.3\n' }, {}, {}, {}, {}]);
    await gitOperations.revertRelease('/repo');

    expect(mockExecFile).toHaveBeenNthCalledWith(
      3,
      'git',
      ['tag', '-d', 'v1.2.3'],
      { cwd: '/repo' },
      expect.any(Function)
    );
    expect(mockExecFile).toHaveBeenNthCalledWith(
      6,
      'git',
      ['push', '--force', 'origin'],
      { cwd: '/repo' },
      expect.any(Function)
    );
  });

  it('returns global git user info when no project path is provided', async () => {
    mockGitResponses([{ stdout: 'Jane Doe\n' }, { stdout: 'jane@example.com\n' }]);

    await expect(gitOperations.getGitInfo()).resolves.toEqual({
      userName: 'Jane Doe',
      userEmail: 'jane@example.com',
    });

    expect(mockExecFile).toHaveBeenNthCalledWith(
      1,
      'git',
      ['config', '--global', 'user.name'],
      { encoding: 'utf8' },
      expect.any(Function)
    );
    expect(mockExecFile).toHaveBeenNthCalledWith(
      2,
      'git',
      ['config', '--global', 'user.email'],
      { encoding: 'utf8' },
      expect.any(Function)
    );
  });

  it('returns repo git info when project path is provided and handles missing values', async () => {
    mockExecFile
      .mockImplementationOnce(
        (_cmd: string, _args: string[], _opts: unknown, cb: ExecFileCallback) => {
          cb(null, { stdout: 'John Smith\n', stderr: '' });
        }
      )
      .mockImplementationOnce(
        (_cmd: string, _args: string[], _opts: unknown, cb: ExecFileCallback) => {
          cb(new Error('not set'), { stdout: '', stderr: '' });
        }
      )
      .mockImplementationOnce(
        (_cmd: string, _args: string[], _opts: unknown, cb: ExecFileCallback) => {
          cb(null, { stdout: 'main\n', stderr: '' });
        }
      )
      .mockImplementationOnce(
        (_cmd: string, _args: string[], _opts: unknown, cb: ExecFileCallback) => {
          cb(null, { stdout: 'https://github.com/user/repo.git\n', stderr: '' });
        }
      );

    await expect(gitOperations.getGitInfo('/repo')).resolves.toEqual({
      userName: 'John Smith',
      userEmail: undefined,
      branch: 'main',
      remoteUrl: 'https://github.com/user/repo.git',
    });
  });
});

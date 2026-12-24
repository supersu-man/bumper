import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockExecSync = vi.hoisted(() => vi.fn());

vi.mock('child_process', () => ({
  execSync: mockExecSync,
}));

import { gitOperations } from './git';

describe('gitOperations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 1 when working tree has uncommitted changes', () => {
    mockExecSync.mockReturnValueOnce(' M package.json\n');
    expect(gitOperations.getStatus('/repo')).toBe(1);
  });

  it('returns 2 when branch is not up to date', () => {
    mockExecSync.mockReturnValueOnce('').mockReturnValueOnce('Your branch is behind');
    expect(gitOperations.getStatus('/repo')).toBe(2);
  });

  it('returns 3 when push does not report up-to-date', () => {
    mockExecSync
      .mockReturnValueOnce('')
      .mockReturnValueOnce('Your branch is up to date')
      .mockReturnValueOnce('rejected');
    expect(gitOperations.getStatus('/repo')).toBe(3);
  });

  it('returns 5 when clean, up to date, and pushable', () => {
    mockExecSync
      .mockReturnValueOnce('')
      .mockReturnValueOnce('Your branch is up to date')
      .mockReturnValueOnce('Everything up-to-date');
    expect(gitOperations.getStatus('/repo')).toBe(5);
  });

  it('runs git add, commit, tag, and push commands in commitTagPush', () => {
    gitOperations.commitTagPush('/repo', '1.2.3');

    expect(mockExecSync).toHaveBeenNthCalledWith(1, 'git add -A', { cwd: '/repo' });
    expect(mockExecSync).toHaveBeenNthCalledWith(2, 'git commit -m v1.2.3', { cwd: '/repo' });
    expect(mockExecSync).toHaveBeenNthCalledWith(3, 'git tag v1.2.3', { cwd: '/repo' });
    expect(mockExecSync).toHaveBeenNthCalledWith(4, 'git push', { cwd: '/repo' });
    expect(mockExecSync).toHaveBeenNthCalledWith(5, 'git push --tags', { cwd: '/repo' });
  });
});

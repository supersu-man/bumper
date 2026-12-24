import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export const gitOperations = {
  getStatus: async (projectPath: string): Promise<number> => {
    const { stdout: statusOut } = await execFileAsync('git', ['status', '--porcelain'], {
      cwd: projectPath,
      encoding: 'utf8',
    });
    if (statusOut.trim().length > 0) return 1;

    const { stdout: upstreamOut } = await execFileAsync('git', ['status', '-uno'], {
      cwd: projectPath,
      encoding: 'utf8',
    });
    if (!upstreamOut.includes('up to date')) return 2;

    const { stdout: pushStdout, stderr: pushStderr } = await execFileAsync('git', ['push'], {
      cwd: projectPath,
      encoding: 'utf8',
    });
    const pushOutput = `${pushStdout}${pushStderr}`;
    if (!pushOutput.includes('Everything up-to-date')) return 3;

    return 5;
  },

  commitTagPush: async (projectPath: string, version: string): Promise<void> => {
    const tag = `v${version}`;
    await execFileAsync('git', ['add', '-A'], { cwd: projectPath });
    await execFileAsync('git', ['commit', '-m', tag], { cwd: projectPath });
    await execFileAsync('git', ['tag', tag], { cwd: projectPath });
    await execFileAsync('git', ['push'], { cwd: projectPath });
    await execFileAsync('git', ['push', '--tags'], { cwd: projectPath });
  },

  revertRelease: async (projectPath: string): Promise<void> => {
    const { stdout: tagOut } = await execFileAsync('git', ['describe', '--tags', '--abbrev=0'], {
      cwd: projectPath,
      encoding: 'utf8',
    });
    const { stdout: msgOut } = await execFileAsync('git', ['log', '-1', '--pretty=%s'], {
      cwd: projectPath,
      encoding: 'utf8',
    });

    const latestTag = tagOut.trim();
    const latestCommitMessage = msgOut.trim();

    if (!latestTag || latestTag !== latestCommitMessage) return;

    await execFileAsync('git', ['tag', '-d', latestTag], { cwd: projectPath });
    await execFileAsync('git', ['push', 'origin', '--delete', latestTag], { cwd: projectPath });
    await execFileAsync('git', ['reset', '--hard', 'HEAD~1'], { cwd: projectPath });
    await execFileAsync('git', ['push', '--force', 'origin'], { cwd: projectPath });
  },
};

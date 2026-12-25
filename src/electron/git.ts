import { execFile } from 'child_process';
import { promisify } from 'util';
import { GitInfo } from './interfaces';

const execFileAsync = promisify(execFile);

const runGitValue = async (args: string[], cwd?: string): Promise<string | undefined> => {
  try {
    const options = cwd ? { cwd, encoding: 'utf8' as const } : { encoding: 'utf8' as const };
    const { stdout } = await execFileAsync('git', args, options);
    const trimmed = stdout.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  } catch {
    return undefined;
  }
};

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

  getGitInfo: async (projectPath?: string): Promise<GitInfo> => {
    if (!projectPath) {
      const [userName, userEmail] = await Promise.all([
        runGitValue(['config', '--global', 'user.name']),
        runGitValue(['config', '--global', 'user.email']),
      ]);
      return { userName, userEmail };
    }

    const [userName, userEmail, branch, remoteUrl] = await Promise.all([
      runGitValue(['config', 'user.name'], projectPath),
      runGitValue(['config', 'user.email'], projectPath),
      runGitValue(['rev-parse', '--abbrev-ref', 'HEAD'], projectPath),
      runGitValue(['remote', 'get-url', 'origin'], projectPath),
    ]);

    return { userName, userEmail, branch, remoteUrl };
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

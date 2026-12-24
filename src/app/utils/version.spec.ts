import { describe, expect, it } from 'vitest';
import { BumpType, FileType } from '../../electron/enums';
import {
  bumpVersion,
  extractGradleVersions,
  extractPackageVersion,
  replaceGradleVersions,
  replacePackageVersion,
} from './version';

describe('bumpVersion', () => {
  it('bumps 3-part semver versions for major, minor, and patch', () => {
    expect(bumpVersion('1.2.3', BumpType.Major)).toBe('2.0.0');
    expect(bumpVersion('1.2.3', BumpType.Minor)).toBe('1.3.0');
    expect(bumpVersion('1.2.3', BumpType.Patch)).toBe('1.2.4');
  });

  it('bumps 2-part versions for major, minor, and patch', () => {
    expect(bumpVersion('2.5', BumpType.Major)).toBe('3.0');
    expect(bumpVersion('2.5', BumpType.Minor)).toBe('2.6');
    expect(bumpVersion('2.5', BumpType.Patch)).toBe('2.6');
  });

  it('returns empty string for unsupported version formats', () => {
    expect(bumpVersion('1', BumpType.Patch)).toBe('');
    expect(bumpVersion('1.2.3.4', BumpType.Minor)).toBe('');
  });
});

describe('Gradle version parsing and replacement', () => {
  it('extracts and replaces Groovy build.gradle versions', () => {
    const gradle = `
      android {
        defaultConfig {
          versionCode 42
          versionName "1.4.2"
        }
      }
    `;

    expect(extractGradleVersions(gradle, FileType.Gradle)).toEqual({
      versionCode: '42',
      versionName: '1.4.2',
    });

    const updated = replaceGradleVersions(gradle, FileType.Gradle, '1.5.0', '43');
    expect(updated).toContain('versionCode 43');
    expect(updated).toContain('versionName "1.5.0"');
  });

  it('extracts and replaces Kotlin build.gradle.kts versions', () => {
    const gradleKts = `
      android {
        defaultConfig {
          versionCode = 10
          versionName = "2.1"
        }
      }
    `;

    expect(extractGradleVersions(gradleKts, FileType.GradleKotlin)).toEqual({
      versionCode: '10',
      versionName: '2.1',
    });

    const updated = replaceGradleVersions(gradleKts, FileType.GradleKotlin, '2.2', '11');
    expect(updated).toContain('versionCode = 11');
    expect(updated).toContain('versionName = "2.2"');
  });

  it('returns null when Gradle version fields are missing', () => {
    expect(extractGradleVersions('android {}', FileType.Gradle)).toBeNull();
  });
});

describe('Package version parsing and replacement', () => {
  it('extracts and replaces package.json and package-lock.json versions', () => {
    const pkg = '{\n  "name": "bumper",\n  "version": "2.3.0"\n}';
    const lock =
      '{\n  "name": "bumper",\n  "version": "2.3.0",\n  "packages": {\n    "": {\n      "name": "bumper",\n      "version": "2.3.0"\n    }\n  }\n}';

    expect(extractPackageVersion(pkg)).toBe('2.3.0');

    const { packageContent, packageLockContent } = replacePackageVersion(pkg, lock, '2.4.0');
    expect(packageContent).toContain('"version": "2.4.0"');
    expect(packageLockContent.match(/"version": "2\.4\.0"/g)).toHaveLength(2);
  });

  it('returns null when package.json has no matching version', () => {
    expect(extractPackageVersion('{"name": "bumper"}')).toBeNull();
  });
});

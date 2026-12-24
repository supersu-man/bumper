import { BumpType, FileType } from '../../electron/enums';
import { Regex } from '../constants/regex';

export interface GradleVersions {
  versionName: string;
  versionCode: string;
}

export function bumpVersion(version: string, bumpType: BumpType): string {
  const parts = version.split('.');
  if (parts.length === 3) {
    if (bumpType === BumpType.Major) return `${Number(parts[0]) + 1}.0.0`;
    if (bumpType === BumpType.Minor) return `${parts[0]}.${Number.parseInt(parts[1], 10) + 1}.0`;
    if (bumpType === BumpType.Patch) {
      return `${parts[0]}.${parts[1]}.${Number.parseInt(parts[2], 10) + 1}`;
    }
  } else if (parts.length === 2) {
    if (bumpType === BumpType.Major) return `${Number.parseInt(parts[0], 10) + 1}.0`;
    if (bumpType === BumpType.Minor || bumpType === BumpType.Patch) {
      return `${parts[0]}.${Number.parseInt(parts[1], 10) + 1}`;
    }
  }
  return '';
}

export function extractGradleVersions(
  content: string,
  fileType: FileType.Gradle | FileType.GradleKotlin
): GradleVersions | null {
  const nameRegex =
    fileType === FileType.Gradle ? Regex.VersionNameGradle : Regex.VersionNameKotlin;
  const codeRegex =
    fileType === FileType.Gradle ? Regex.VersionCodeGradle : Regex.VersionCodeKotlin;

  const versionName = nameRegex.exec(content)?.[0];
  const versionCode = codeRegex.exec(content)?.[0];

  if (!versionName || !versionCode) {
    return null;
  }

  return { versionName, versionCode };
}

export function replaceGradleVersions(
  content: string,
  fileType: FileType.Gradle | FileType.GradleKotlin,
  newVersionName: string,
  newVersionCode: string
): string {
  const nameRegex =
    fileType === FileType.Gradle ? Regex.VersionNameGradle : Regex.VersionNameKotlin;
  const codeRegex =
    fileType === FileType.Gradle ? Regex.VersionCodeGradle : Regex.VersionCodeKotlin;

  return content.replace(nameRegex, newVersionName).replace(codeRegex, newVersionCode);
}

export function extractPackageVersion(content: string): string | null {
  return Regex.VersionRegex.exec(content)?.[0] ?? null;
}

export function replacePackageVersion(
  packageContent: string,
  packageLockContent: string,
  newVersion: string
): { packageContent: string; packageLockContent: string } {
  const updatedPackage = packageContent.replace(Regex.VersionRegex, newVersion);
  const parts = packageLockContent.split('"packages"');
  const updatedLock =
    parts.length >= 2
      ? [
          parts[0].replace(Regex.VersionRegex, newVersion),
          parts[1].replace(Regex.VersionRegex, newVersion),
          ...parts.slice(2),
        ].join('"packages"')
      : packageLockContent.replace(Regex.VersionRegex, newVersion);

  return {
    packageContent: updatedPackage,
    packageLockContent: updatedLock,
  };
}

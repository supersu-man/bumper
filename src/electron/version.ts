import { BumpType, FileType } from './enums';

export const VERSION_REGEX = {
  NumericVersion: /^\d+\.\d+(\.\d+)?$/,
  VersionCodeKotlin: /(?<=versionCode\s*=\s*)[0-9]+/,
  VersionNameKotlin: /(?<=versionName\s*=\s*")[0-9]+(?:\.[0-9]+){1,2}(?=")/,
  VersionCodeGradle: /(?<=versionCode\s+)[0-9]+/,
  VersionNameGradle: /(?<=versionName\s+")[0-9]+(?:\.[0-9]+){1,2}(?=")/,
  VersionPackage: /(?<="version":\s*")[0-9]+(?:\.[0-9]+){1,2}(?=")/,
};

export interface GradleVersions {
  versionName: string;
  versionCode: string;
}

export function getVersionPartsCount(version: string): 2 | 3 | null {
  if (!VERSION_REGEX.NumericVersion.test(version)) {
    return null;
  }
  const parts = version.split('.');
  return parts.length === 2 || parts.length === 3 ? parts.length : null;
}

export function bumpVersion(version: string, bumpType: BumpType): string {
  if (!VERSION_REGEX.NumericVersion.test(version)) {
    return '';
  }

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
    fileType === FileType.Gradle
      ? VERSION_REGEX.VersionNameGradle
      : VERSION_REGEX.VersionNameKotlin;
  const codeRegex =
    fileType === FileType.Gradle
      ? VERSION_REGEX.VersionCodeGradle
      : VERSION_REGEX.VersionCodeKotlin;

  const versionName = nameRegex.exec(content)?.[0];
  const versionCode = codeRegex.exec(content)?.[0];

  if (!versionName || !versionCode || !getVersionPartsCount(versionName)) {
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
    fileType === FileType.Gradle
      ? VERSION_REGEX.VersionNameGradle
      : VERSION_REGEX.VersionNameKotlin;
  const codeRegex =
    fileType === FileType.Gradle
      ? VERSION_REGEX.VersionCodeGradle
      : VERSION_REGEX.VersionCodeKotlin;

  return content.replace(nameRegex, newVersionName).replace(codeRegex, newVersionCode);
}

export function extractPackageVersion(content: string): string | null {
  const version = VERSION_REGEX.VersionPackage.exec(content)?.[0] ?? null;
  if (!version || !getVersionPartsCount(version)) {
    return null;
  }
  return version;
}

export function replacePackageVersion(
  packageContent: string,
  newVersion: string,
  packageLockContent?: string
): { packageContent: string; packageLockContent?: string } {
  const updatedPackage = packageContent.replace(VERSION_REGEX.VersionPackage, newVersion);

  if (packageLockContent === undefined) {
    return { packageContent: updatedPackage };
  }

  const parts = packageLockContent.split('"packages"');
  const updatedLock =
    parts.length >= 2
      ? [
          parts[0].replace(VERSION_REGEX.VersionPackage, newVersion),
          parts[1].replace(VERSION_REGEX.VersionPackage, newVersion),
          ...parts.slice(2),
        ].join('"packages"')
      : packageLockContent.replace(VERSION_REGEX.VersionPackage, newVersion);

  return {
    packageContent: updatedPackage,
    packageLockContent: updatedLock,
  };
}

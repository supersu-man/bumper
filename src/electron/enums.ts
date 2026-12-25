export enum FileType {
  Gradle = 'build.gradle',
  GradleKotlin = 'build.gradle.kts',
  Package = 'package.json',
  PackageLock = 'package-lock.json',
}

export enum ProjectType {
  Gradle = 'Gradle (build.gradle)',
  GradleKotlin = 'Gradle Kotlin (build.gradle.kts)',
  Package = 'Package (package.json)',
  PackageWithLock = 'Package (package.json + package-lock.json)',
}

export enum BumpType {
  Major = 'major',
  Minor = 'minor',
  Patch = 'patch',
}

export enum IpcChannel {
  GetPaths = 'getPaths',
  AddPath = 'addPath',
  DeletePath = 'deletePath',
  GetProjectVersions = 'getProjectVersions',
  BumpProject = 'bumpProject',
  GitStatus = 'gitStatus',
  GitInfo = 'gitInfo',
  CommitTagPush = 'commitTagPush',
  RevertRelease = 'revertRelease',
  UpdateProgress = 'updateProgress',
}

import { Component, OnInit, inject, signal } from '@angular/core';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { FormsModule } from '@angular/forms';
import { SelectButtonModule } from 'primeng/selectbutton';
import { MessageService } from 'primeng/api';
import { BumpType, FileType } from '../../electron/enums';
import { FolderPath, Version, VersionFile } from '../../electron/interfaces';
import {
  bumpVersion,
  extractGradleVersions,
  extractPackageVersion,
  replaceGradleVersions,
  replacePackageVersion,
} from '../utils/version';

@Component({
  selector: 'app-home',
  imports: [AutoCompleteModule, ButtonModule, FormsModule, SelectButtonModule],
  templateUrl: './home.component.html',
  styles: ``,
})
export class HomeComponent implements OnInit {
  folderPaths = signal<FolderPath[]>([]);
  selectedFolderPath = signal<FolderPath | undefined>(undefined);
  versionFiles = signal<VersionFile[]>([]);

  versionCode = signal<Version | undefined>(undefined);
  versionName = signal<Version | undefined>(undefined);
  version = signal<Version | undefined>(undefined);

  htmlTypes = {
    FileType: FileType,
    BumpType: BumpType,
  };

  bumpOptions = [
    { label: 'Major', value: BumpType.Major },
    { label: 'Minor', value: BumpType.Minor },
    { label: 'Patch', value: BumpType.Patch },
  ];
  selectedBumpOption = signal(BumpType.Minor);

  repoStatus = signal(0);

  private readonly messageService = inject(MessageService);

  ngOnInit(): void {
    this.getProjectPaths();
  }

  getProjectPaths = async () => {
    const paths = await window.api.getPaths();
    this.folderPaths.set(paths);
  };

  deleteProjectPath = async () => {
    const selected = this.selectedFolderPath();
    if (!selected) return;
    await window.api.deletePath(selected.path);
    this.selectedFolderPath.set(undefined);
    this.versionCode.set(undefined);
    this.versionName.set(undefined);
    this.version.set(undefined);
    this.versionFiles.set([]);
    this.getProjectPaths();
  };

  openProjectDialog = async () => {
    const result = await window.api.addPath();
    if (result.error) {
      return this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: result.message,
      });
    } else {
      this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Folder added' });
    }
    await this.getProjectPaths();
    this.selectedFolderPath.set(result.folderPath);
    this.onPathChange();
  };

  onPathChange = async (checkStatus = true) => {
    const selected = this.selectedFolderPath();
    if (!selected) return;

    const versionFiles = await window.api.getVersionFiles(selected);
    if (!versionFiles || versionFiles.length === 0) {
      return this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Supported files not found in project',
      });
    }

    if (checkStatus) {
      const gitStatus = await window.api.gitStatus(selected.path);
      this.repoStatus.set(gitStatus);
    }

    this.versionFiles.set(versionFiles);

    if (
      this.versionFiles()[0].type === FileType.Gradle ||
      this.versionFiles()[0].type === FileType.GradleKotlin
    ) {
      const file = this.versionFiles()[0];
      const extracted = extractGradleVersions(
        file.content,
        file.type as FileType.Gradle | FileType.GradleKotlin
      );
      if (!extracted) {
        return this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Could not parse version from Gradle file',
        });
      }
      this.versionCode.set({
        current: extracted.versionCode,
        new: `${Number(extracted.versionCode) + 1}`,
      });
      this.versionName.set({
        current: extracted.versionName,
        new: bumpVersion(extracted.versionName, this.selectedBumpOption()),
      });
    }

    if (
      this.versionFiles()[0].type === FileType.Package &&
      this.versionFiles()[1].type === FileType.PackageLock
    ) {
      const currentVersion = extractPackageVersion(this.versionFiles()[0].content);
      if (!currentVersion) {
        return this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Could not parse version from package.json',
        });
      }
      this.version.set({
        current: currentVersion,
        new: bumpVersion(currentVersion, this.selectedBumpOption()),
      });
    }
  };

  revert = async () => {
    const selected = this.selectedFolderPath();
    if (!selected) return;
    await window.api.revertRelease(selected.path);
  };

  bumpProject = async () => {
    const selected = this.selectedFolderPath();
    if (!selected) return;

    const versionName = this.versionName();
    const versionCode = this.versionCode();
    const version = this.version();

    if (
      (this.versionFiles()[0].type === FileType.Gradle ||
        this.versionFiles()[0].type === FileType.GradleKotlin) &&
      versionName &&
      versionCode
    ) {
      const file = this.versionFiles()[0];
      const newContent = replaceGradleVersions(
        file.content,
        file.type as FileType.Gradle | FileType.GradleKotlin,
        versionName.new,
        versionCode.new
      );
      await window.api.writeFile(file.path, newContent);
      await window.api.commitTagPush(selected.path, versionName.new);
    }

    if (
      this.versionFiles()[0].type === FileType.Package &&
      this.versionFiles()[1].type === FileType.PackageLock &&
      version
    ) {
      const { packageContent, packageLockContent } = replacePackageVersion(
        this.versionFiles()[0].content,
        this.versionFiles()[1].content,
        version.new
      );

      await window.api.writeFile(this.versionFiles()[0].path, packageContent);
      await window.api.writeFile(this.versionFiles()[1].path, packageLockContent);

      await window.api.commitTagPush(selected.path, version.new);
    }

    await this.onPathChange(false);
  };
}

import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { FormsModule } from '@angular/forms';
import { SelectButtonModule } from 'primeng/selectbutton';
import { MessageService } from 'primeng/api';
import { BumpType, ProjectType } from '../../electron/enums';
import { GIT_STATUS_CODES } from '../../electron/constants';
import { FolderPath, GitInfo, ProjectVersions, Version } from '../../electron/interfaces';
import { bumpVersion } from '../../electron/version';
import { ElectronService } from '../services/electron.service';

@Component({
  selector: 'app-home',
  imports: [AutoCompleteModule, ButtonModule, FormsModule, SelectButtonModule],
  templateUrl: './home.component.html',
  styles: ``,
})
export class HomeComponent implements OnInit {
  folderPaths = signal<FolderPath[]>([]);
  selectedFolderPath = signal<FolderPath | undefined>(undefined);
  projectVersions = signal<ProjectVersions | undefined>(undefined);
  unsupportedMessage = signal<string | undefined>(undefined);

  versionCode = signal<Version | undefined>(undefined);
  versionName = signal<Version | undefined>(undefined);
  version = signal<Version | undefined>(undefined);

  htmlTypes = {
    ProjectType: ProjectType,
    BumpType: BumpType,
    GitStatus: GIT_STATUS_CODES,
  };

  bumpOptions = computed(() => {
    const baseOptions = [
      { label: 'Major', value: BumpType.Major },
      { label: 'Minor', value: BumpType.Minor },
    ];
    if (this.projectVersions()?.versionParts === 3) {
      return [...baseOptions, { label: 'Patch', value: BumpType.Patch }];
    }
    return baseOptions;
  });

  selectedBumpOption = signal(BumpType.Minor);
  repoStatus = signal(0);
  gitInfo = signal<GitInfo | undefined>(undefined);

  private readonly messageService = inject(MessageService);
  private readonly electronService = inject(ElectronService);

  ngOnInit(): void {
    this.getProjectPaths();
    this.loadGitInfo();
  }

  loadGitInfo = async (projectPath?: string) => {
    const info = await this.electronService.gitInfo(projectPath);
    this.gitInfo.set(info);
  };

  getProjectPaths = async () => {
    const paths = await this.electronService.getPaths();
    this.folderPaths.set(paths);
  };

  deleteProjectPath = async () => {
    const selected = this.selectedFolderPath();
    if (!selected) return;
    await this.electronService.deletePath(selected.path);
    this.selectedFolderPath.set(undefined);
    this.projectVersions.set(undefined);
    this.unsupportedMessage.set(undefined);
    this.versionCode.set(undefined);
    this.versionName.set(undefined);
    this.version.set(undefined);
    this.repoStatus.set(0);
    this.loadGitInfo();
    this.getProjectPaths();
  };

  openProjectDialog = async () => {
    const result = await this.electronService.addPath();
    if (result.error) {
      return this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: result.message,
      });
    }
    this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Folder added' });
    await this.getProjectPaths();
    this.selectedFolderPath.set(result.folderPath);
    this.onPathChange();
  };

  onPathChange = async (checkStatus = true) => {
    const selected = this.selectedFolderPath();
    if (!selected) return;

    const result = await this.electronService.getProjectVersions(selected.path);
    this.projectVersions.set(result);

    if (checkStatus) {
      const [gitStatus] = await Promise.all([
        this.electronService.gitStatus(selected.path),
        this.loadGitInfo(selected.path),
      ]);
      this.repoStatus.set(gitStatus);
    }

    if (!result.supported) {
      this.versionCode.set(undefined);
      this.versionName.set(undefined);
      this.version.set(undefined);
      const message = result.message ?? 'Project is not supported';
      this.unsupportedMessage.set(message);
      this.messageService.add({
        severity: 'error',
        summary: 'Unsupported Project',
        detail: message,
      });
      return;
    }

    this.unsupportedMessage.set(undefined);
    if (result.versionParts === 2 && this.selectedBumpOption() === BumpType.Patch) {
      this.selectedBumpOption.set(BumpType.Minor);
    }

    this.updatePreview();
  };

  updatePreview = () => {
    const result = this.projectVersions();
    if (!result?.supported) return;

    if (
      (result.projectType === ProjectType.Gradle ||
        result.projectType === ProjectType.GradleKotlin) &&
      result.versionCode &&
      result.versionName
    ) {
      this.version.set(undefined);
      this.versionCode.set({
        current: result.versionCode,
        new: `${Number(result.versionCode) + 1}`,
      });
      this.versionName.set({
        current: result.versionName,
        new: bumpVersion(result.versionName, this.selectedBumpOption()),
      });
      return;
    }

    if (
      (result.projectType === ProjectType.Package ||
        result.projectType === ProjectType.PackageWithLock) &&
      result.version
    ) {
      this.versionCode.set(undefined);
      this.versionName.set(undefined);
      this.version.set({
        current: result.version,
        new: bumpVersion(result.version, this.selectedBumpOption()),
      });
    }
  };

  revert = async () => {
    const selected = this.selectedFolderPath();
    if (!selected) return;
    const result = await this.electronService.revertRelease(selected.path);
    if (result.error) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: result.message,
      });
    }
  };

  bumpProject = async () => {
    const selected = this.selectedFolderPath();
    if (!selected || !this.projectVersions()?.supported) return;

    const result = await this.electronService.bumpProject(selected.path, this.selectedBumpOption());
    if (result.error) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: result.message,
      });
      return;
    }

    await this.onPathChange(false);
  };
}

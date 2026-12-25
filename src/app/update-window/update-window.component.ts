import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { ProgressBarModule } from 'primeng/progressbar';
import { ElectronService } from '../services/electron.service';

@Component({
  selector: 'app-update-window',
  imports: [ProgressBarModule],
  templateUrl: './update-window.component.html',
  styles: ``,
})
export class UpdateWindowComponent implements OnInit {
  private readonly electronService = inject(ElectronService);
  private readonly destroyRef = inject(DestroyRef);

  progress = signal(0);

  ngOnInit(): void {
    const unsubscribe = this.electronService.onUpdateProgress((progress: number) => {
      this.progress.set(parseFloat(progress.toFixed(2)));
    });
    this.destroyRef.onDestroy(unsubscribe);
  }
}

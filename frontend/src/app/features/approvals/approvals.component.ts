import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ApiService } from '../../core/services/api.service';
import { ContractSummary } from '../../core/models/api.models';

@Component({
  selector: 'app-approvals',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, MatSnackBarModule],
  template: `
    <div class="cf-page-header">
      <div>
        <h1>Centre de Validation</h1>
        <p>Examinez les contrats en attente d'approbation et prenez les décisions de validation.</p>
      </div>
    </div>

    @if (items().length === 0) {
      <div class="cf-card cf-empty">
        <span class="material-icons-round">task_alt</span>
        <div>Aucun contrat n'est actuellement en attente de validation.</div>
      </div>
    } @else {
      <div class="approval-grid">
        @for (c of items(); track c.id) {
          <div class="cf-card approval-card">
            <div class="card-top">
              <div>
                <a class="ref-link" [routerLink]="['/contracts', c.id]">{{ c.reference }}</a>
                <h3>{{ c.title }}</h3>
              </div>
              <span class="cf-badge status-PendingApproval">En attente</span>
            </div>

            <div class="meta-grid">
              <div><span>Tiers :</span> <strong>{{ c.thirdPartyName }}</strong></div>
              <div><span>Type :</span> <strong>{{ c.contractTypeName }}</strong></div>
              <div><span>Responsable :</span> <strong>{{ c.ownerName }}</strong></div>
              <div><span>Montant :</span> <strong>{{ c.amount | number:'1.2-2' }} {{ c.currency }}</strong></div>
              <div><span>Période :</span> <strong>{{ c.startDate | date:'dd/MM/yyyy' }} → {{ c.endDate | date:'dd/MM/yyyy' }}</strong></div>
            </div>

            <mat-form-field appearance="outline" style="width:100%;margin-top:12px;" subscriptSizing="dynamic">
              <mat-label>Commentaire / Motif (obligatoire en cas de rejet)</mat-label>
              <input matInput [(ngModel)]="comments[c.id]" placeholder="Votre avis de validation...">
            </mat-form-field>

            <div class="card-actions">
              <a mat-stroked-button class="cf-btn-outline" [routerLink]="['/contracts', c.id]">Examiner le dossier</a>
              <div class="cf-actions-row">
                <button mat-flat-button color="warn" (click)="reject(c.id)">Rejeter</button>
                <button mat-flat-button class="cf-btn-primary" (click)="approve(c.id)">Approuver</button>
              </div>
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: [`
    .approval-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 18px; }
    .card-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 14px; }
    .ref-link { font-size: 0.82rem; font-weight: 700; color: var(--cf-primary); text-decoration: none; }
    .card-top h3 { font-size: 1.05rem; margin-top: 2px; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 0.85rem; span { color: var(--cf-text-muted); } }
    .card-actions { display: flex; justify-content: space-between; align-items: center; margin-top: 14px; flex-wrap: wrap; gap: 10px; }
    @media (max-width: 540px) { .approval-grid { grid-template-columns: 1fr; } .meta-grid { grid-template-columns: 1fr; } }
  `]
})
export class ApprovalsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly snack = inject(MatSnackBar);

  readonly items = signal<ContractSummary[]>([]);
  comments: Record<number, string> = {};

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.getPendingApprovals().subscribe((res) => this.items.set(res));
  }

  approve(id: number) {
    this.api.approveContract(id, this.comments[id] || 'Approuvé depuis le centre de validation').subscribe({
      next: () => {
        this.snack.open('Contrat approuvé.', 'OK', { duration: 3000 });
        this.load();
      },
      error: (e) => this.snack.open(e?.error?.message ?? 'Erreur.', 'Fermer', { duration: 4000 })
    });
  }

  reject(id: number) {
    const reason = (this.comments[id] ?? '').trim();
    if (!reason) {
      this.snack.open('Veuillez saisir un motif de rejet.', 'OK', { duration: 3000 });
      return;
    }
    this.api.rejectContract(id, reason).subscribe({
      next: () => {
        this.snack.open('Contrat rejeté.', 'OK', { duration: 3000 });
        this.load();
      },
      error: (e) => this.snack.open(e?.error?.message ?? 'Erreur.', 'Fermer', { duration: 4000 })
    });
  }
}

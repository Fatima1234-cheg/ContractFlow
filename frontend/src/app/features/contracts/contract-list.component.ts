import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ApiService, statusLabel } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ContractSummary, ContractType, ThirdParty } from '../../core/models/api.models';

@Component({
  selector: 'app-contract-list',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterLink,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatMenuModule, MatPaginatorModule, MatSnackBarModule
  ],
  template: `
    <div class="cf-page-header">
      <div>
        <h1>Répertoire des Contrats</h1>
        <p>Recherchez, filtrez et suivez l'ensemble des engagements contractuels.</p>
      </div>
      <div class="cf-actions-row">
        <button mat-stroked-button class="cf-btn-outline" (click)="exportCsv()">
          <span class="material-icons-round" style="margin-right:6px;font-size:18px;">download</span>
          Export CSV
        </button>
        @if (auth.hasRole('Admin', 'Gestionnaire')) {
          <a mat-flat-button class="cf-btn-primary" routerLink="/contracts/new">
            <span class="material-icons-round" style="margin-right:6px;font-size:18px;">add</span>
            Créer un contrat
          </a>
        }
      </div>
    </div>

    <div class="cf-card filters-grid">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Rechercher (réf., titre, tiers)</mat-label>
        <input matInput [(ngModel)]="filters.search" (keyup.enter)="reload(1)" placeholder="Ex: CTR-2026">
      </mat-form-field>

      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Statut</mat-label>
        <mat-select [(ngModel)]="filters.status" (selectionChange)="reload(1)">
          <mat-option value="">Tous</mat-option>
          <mat-option value="Draft">Brouillon</mat-option>
          <mat-option value="PendingApproval">En attente</mat-option>
          <mat-option value="Approved">Approuvé</mat-option>
          <mat-option value="Rejected">Rejeté</mat-option>
          <mat-option value="Signed">Signé</mat-option>
          <mat-option value="Archived">Archivé</mat-option>
        </mat-select>
      </mat-form-field>

      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Type</mat-label>
        <mat-select [(ngModel)]="filters.contractTypeId" (selectionChange)="reload(1)">
          <mat-option value="">Tous</mat-option>
          @for (t of types(); track t.id) {
            <mat-option [value]="t.id">{{ t.name }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Tiers</mat-label>
        <mat-select [(ngModel)]="filters.thirdPartyId" (selectionChange)="reload(1)">
          <mat-option value="">Tous</mat-option>
          @for (tp of thirdParties(); track tp.id) {
            <mat-option [value]="tp.id">{{ tp.name }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <div class="quick-toggles">
        <button type="button" class="chip-btn" [class.active]="filters.expiringSoonOnly" (click)="toggleExpiringSoon()">
          Expirant bientôt
        </button>
        <button type="button" class="chip-btn" [class.active]="filters.expiredOnly" (click)="toggleExpired()">
          Expirés
        </button>
        <button mat-flat-button class="cf-btn-primary" (click)="reload(1)">Filtrer</button>
      </div>
    </div>

    <div class="cf-card" style="padding: 0; overflow: hidden;">
      @if (items().length === 0) {
        <div class="cf-empty">
          <span class="material-icons-round">search_off</span>
          <div>Aucun contrat ne correspond à vos critères.</div>
        </div>
      } @else {
        <div class="cf-table-wrapper">
          <table class="cf-table">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Intitulé & Type</th>
                <th>Tiers</th>
                <th>Responsable</th>
                <th>Échéance</th>
                <th>Montant</th>
                <th>Statut</th>
                <th style="text-align:right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (c of items(); track c.id) {
                <tr>
                  <td><a class="ref-link" [routerLink]="['/contracts', c.id]">{{ c.reference }}</a></td>
                  <td>
                    <div class="title-cell">{{ c.title }}</div>
                    <div class="meta-cell">{{ c.contractTypeName }} · v{{ c.currentVersion }}</div>
                  </td>
                  <td>{{ c.thirdPartyName }}</td>
                  <td>{{ c.ownerName }}</td>
                  <td>
                    <div>{{ c.endDate | date:'dd/MM/yyyy' }}</div>
                    @if (c.isExpired) {
                      <span class="deadline-tag expired">Expiré ({{ -c.daysRemaining }}j)</span>
                    } @else if (c.isExpiringSoon) {
                      <span class="deadline-tag soon">J-{{ c.daysRemaining }}</span>
                    }
                  </td>
                  <td><strong>{{ c.amount | number:'1.0-2' }}</strong> {{ c.currency }}</td>
                  <td><span class="cf-badge" [class]="'status-' + c.status">{{ labelStatus(c.status) }}</span></td>
                  <td style="text-align:right;">
                    <button mat-icon-button [matMenuTriggerFor]="rowMenu">
                      <span class="material-icons-round">more_vert</span>
                    </button>
                    <mat-menu #rowMenu="matMenu">
                      <a mat-menu-item [routerLink]="['/contracts', c.id]">
                        <span class="material-icons-round" style="margin-right:8px;">visibility</span>Consulter
                      </a>
                      @if (auth.hasRole('Admin', 'Gestionnaire')) {
                        @if (c.status === 'Draft' || c.status === 'Rejected' || c.status === 'Approved') {
                          <a mat-menu-item [routerLink]="['/contracts', c.id, 'edit']">
                            <span class="material-icons-round" style="margin-right:8px;">edit</span>Modifier
                          </a>
                        }
                        <button mat-menu-item (click)="duplicate(c.id)">
                          <span class="material-icons-round" style="margin-right:8px;">content_copy</span>Dupliquer
                        </button>
                        <a mat-menu-item [routerLink]="['/contracts', c.id, 'renew']">
                          <span class="material-icons-round" style="margin-right:8px;">autorenew</span>Renouveler
                        </a>
                        @if (c.status !== 'Archived' && c.status !== 'PendingApproval') {
                          <button mat-menu-item (click)="archive(c.id)">
                            <span class="material-icons-round" style="margin-right:8px;">archive</span>Archiver
                          </button>
                        }
                      }
                    </mat-menu>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <mat-paginator
          [length]="totalCount()"
          [pageSize]="filters.pageSize"
          [pageIndex]="filters.page - 1"
          [pageSizeOptions]="[10, 15, 25, 50]"
          (page)="onPage($event)">
        </mat-paginator>
      }
    </div>
  `,
  styles: [`
    .filters-grid {
      display: grid;
      grid-template-columns: 1.5fr 1fr 1fr 1fr auto;
      gap: 12px;
      align-items: center;
      margin-bottom: 20px;
      padding: 16px 20px;
    }
    .quick-toggles { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .chip-btn {
      border: 1px solid var(--cf-border);
      background: #fff;
      padding: 8px 12px;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 500;
      cursor: pointer;
      color: var(--cf-text-muted);
      &.active {
        background: #eef2ff;
        border-color: var(--cf-primary);
        color: var(--cf-primary);
        font-weight: 600;
      }
    }
    .ref-link { font-weight: 700; color: var(--cf-primary); text-decoration: none; &:hover { text-decoration: underline; } }
    .title-cell { font-weight: 600; color: var(--cf-text); }
    .meta-cell { font-size: 0.76rem; color: var(--cf-text-muted); margin-top: 2px; }
    .deadline-tag {
      display: inline-block;
      margin-top: 3px;
      font-size: 0.72rem;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 6px;
      &.expired { background: #fee2e2; color: #b91c1c; }
      &.soon { background: #ffedd5; color: #c2410c; }
    }
    @media (max-width: 1100px) {
      .filters-grid { grid-template-columns: 1fr 1fr; }
    }
    @media (max-width: 640px) {
      .filters-grid { grid-template-columns: 1fr; }
    }
  `]
})
export class ContractListComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);

  readonly items = signal<ContractSummary[]>([]);
  readonly totalCount = signal(0);
  readonly types = signal<ContractType[]>([]);
  readonly thirdParties = signal<ThirdParty[]>([]);

  filters = {
    search: '',
    status: '',
    contractTypeId: '',
    thirdPartyId: '',
    expiringSoonOnly: false,
    expiredOnly: false,
    page: 1,
    pageSize: 15
  };

  ngOnInit() {
    this.api.getContractTypes(false).subscribe((t) => this.types.set(t));
    this.api.getThirdParties().subscribe((tp) => this.thirdParties.set(tp));
    this.reload(1);
  }

  reload(page = this.filters.page) {
    this.filters.page = page;
    this.api.getContracts({
      ...this.filters,
      expiringSoonOnly: this.filters.expiringSoonOnly || undefined,
      expiredOnly: this.filters.expiredOnly || undefined
    }).subscribe((res) => {
      this.items.set(res.items);
      this.totalCount.set(res.totalCount);
    });
  }

  toggleExpiringSoon() {
    this.filters.expiringSoonOnly = !this.filters.expiringSoonOnly;
    if (this.filters.expiringSoonOnly) this.filters.expiredOnly = false;
    this.reload(1);
  }

  toggleExpired() {
    this.filters.expiredOnly = !this.filters.expiredOnly;
    if (this.filters.expiredOnly) this.filters.expiringSoonOnly = false;
    this.reload(1);
  }

  onPage(ev: PageEvent) {
    this.filters.pageSize = ev.pageSize;
    this.reload(ev.pageIndex + 1);
  }

  duplicate(id: number) {
    this.api.duplicateContract(id).subscribe((created) => {
      this.snack.open(`Contrat dupliqué (${created.reference}).`, 'Voir', { duration: 3500 })
        .onAction().subscribe(() => this.router.navigate(['/contracts', created.id]));
      this.reload();
    });
  }

  archive(id: number) {
    this.api.archiveContract(id).subscribe({
      next: () => {
        this.snack.open('Contrat archivé.', 'OK', { duration: 3000 });
        this.reload();
      },
      error: (e) => this.snack.open(e?.error?.message ?? 'Action impossible.', 'Fermer', { duration: 4000 })
    });
  }

  exportCsv() {
    this.api.exportContractsCsv(this.filters).subscribe((blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `contrats-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  labelStatus(s: string) {
    return statusLabel(s);
  }
}

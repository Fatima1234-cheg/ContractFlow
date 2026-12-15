import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { Chart, registerables } from 'chart.js';
import { ApiService, statusLabel } from '../../core/services/api.service';
import { ContractType, DashboardStatistics, ThirdParty } from '../../core/models/api.models';

Chart.register(...registerables);

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatFormFieldModule, MatSelectModule, MatInputModule, MatButtonModule],
  template: `
    <div class="cf-page-header">
      <div>
        <h1>Tableau de bord Contractuel</h1>
        <p>Vue synthétique du portefeuille, des validations et des échéances à venir.</p>
      </div>
      <div class="cf-actions-row no-print">
        <button mat-stroked-button class="cf-btn-outline" (click)="printReport()">
          <span class="material-icons-round" style="margin-right:6px;font-size:18px;">print</span>
          Exporter PDF
        </button>
      </div>
    </div>

    <!-- Filters -->
    <div class="cf-card filters-bar no-print">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Début période</mat-label>
        <input matInput type="date" [(ngModel)]="filters.fromDate" (change)="loadStats()">
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Fin période</mat-label>
        <input matInput type="date" [(ngModel)]="filters.toDate" (change)="loadStats()">
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Type de contrat</mat-label>
        <mat-select [(ngModel)]="filters.contractTypeId" (selectionChange)="loadStats()">
          <mat-option value="">Tous les types</mat-option>
          @for (t of contractTypes(); track t.id) {
            <mat-option [value]="t.id">{{ t.name }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Tiers</mat-label>
        <mat-select [(ngModel)]="filters.thirdPartyId" (selectionChange)="loadStats()">
          <mat-option value="">Tous les tiers</mat-option>
          @for (tp of thirdParties(); track tp.id) {
            <mat-option [value]="tp.id">{{ tp.name }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Statut</mat-label>
        <mat-select [(ngModel)]="filters.status" (selectionChange)="loadStats()">
          <mat-option value="">Tous les statuts</mat-option>
          <mat-option value="Draft">Brouillon</mat-option>
          <mat-option value="PendingApproval">En attente</mat-option>
          <mat-option value="Approved">Approuvé</mat-option>
          <mat-option value="Rejected">Rejeté</mat-option>
          <mat-option value="Signed">Signé</mat-option>
          <mat-option value="Archived">Archivé</mat-option>
        </mat-select>
      </mat-form-field>
      <button mat-button color="primary" (click)="resetFilters()">Réinitialiser</button>
    </div>

    @if (stats(); as s) {
      <!-- KPI Cards -->
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-icon indigo"><span class="material-icons-round">folder_copy</span></div>
          <div>
            <div class="kpi-label">Total contrats</div>
            <div class="kpi-value">{{ s.totalContracts }}</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon emerald"><span class="material-icons-round">verified</span></div>
          <div>
            <div class="kpi-label">Contrats actifs</div>
            <div class="kpi-value">{{ s.activeContracts }}</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon amber"><span class="material-icons-round">hourglass_top</span></div>
          <div>
            <div class="kpi-label">En attente</div>
            <div class="kpi-value">{{ s.pendingApprovalContracts }}</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon orange"><span class="material-icons-round">notification_important</span></div>
          <div>
            <div class="kpi-label">Expirant bientôt (30j)</div>
            <div class="kpi-value">{{ s.expiringSoonContracts }}</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon red"><span class="material-icons-round">event_busy</span></div>
          <div>
            <div class="kpi-label">Contrats expirés</div>
            <div class="kpi-value">{{ s.expiredContracts }}</div>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon slate"><span class="material-icons-round">payments</span></div>
          <div>
            <div class="kpi-label">Montant engagé</div>
            <div class="kpi-value amount">{{ s.totalPortfolioAmount | number:'1.0-0' }} <small>MAD</small></div>
          </div>
        </div>
      </div>

      <!-- Charts -->
      <div class="charts-grid">
        <div class="cf-card">
          <h3>Répartition par statut</h3>
          <div class="chart-box"><canvas #statusCanvas></canvas></div>
        </div>
        <div class="cf-card">
          <h3>Montants par catégorie (MAD)</h3>
          <div class="chart-box"><canvas #typeCanvas></canvas></div>
        </div>
        <div class="cf-card">
          <h3>Évolution mensuelle des créations</h3>
          <div class="chart-box"><canvas #evolutionCanvas></canvas></div>
        </div>
        <div class="cf-card">
          <h3>Échéances des 6 prochains mois</h3>
          <div class="chart-box"><canvas #deadlinesCanvas></canvas></div>
        </div>
      </div>

      <!-- Urgent Deadlines -->
      <div class="cf-card" style="margin-top: 20px;">
        <div class="section-head">
          <div>
            <h3>Échéances prioritaires & Contrats expirés</h3>
            <p class="sub">Contrats arrivant à échéance dans les 45 prochains jours ou déjà expirés</p>
          </div>
          <a mat-button color="primary" routerLink="/calendar">Voir le calendrier complet</a>
        </div>

        @if (s.urgentContracts.length === 0) {
          <div class="cf-empty">Aucune échéance urgente pour les critères sélectionnés.</div>
        } @else {
          <div class="cf-table-wrapper">
            <table class="cf-table">
              <thead>
                <tr>
                  <th>Référence</th>
                  <th>Intitulé</th>
                  <th>Tiers</th>
                  <th>Date fin</th>
                  <th>Délai</th>
                  <th>Montant</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                @for (item of s.urgentContracts; track item.id) {
                  <tr>
                    <td><a class="ref-link" [routerLink]="['/contracts', item.id]">{{ item.reference }}</a></td>
                    <td>{{ item.title }}</td>
                    <td>{{ item.thirdPartyName }}</td>
                    <td>{{ item.endDate | date:'dd/MM/yyyy' }}</td>
                    <td>
                      @if (item.daysRemaining < 0) {
                        <span class="cf-badge status-Expired">Expiré ({{ -item.daysRemaining }}j)</span>
                      } @else {
                        <span class="cf-badge status-Expiring">Dans {{ item.daysRemaining }}j</span>
                      }
                    </td>
                    <td><strong>{{ item.amount | number:'1.0-2' }}</strong> {{ item.currency }}</td>
                    <td><span class="cf-badge" [class]="'status-' + item.status">{{ labelStatus(item.status) }}</span></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    }
  `,
  styles: [`
    .filters-bar {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 12px;
      align-items: center;
      margin-bottom: 20px;
      padding: 16px 20px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 16px;
      margin-bottom: 20px;
    }
    .kpi-card {
      background: #fff;
      border: 1px solid var(--cf-border);
      border-radius: var(--cf-radius);
      padding: 18px 20px;
      display: flex;
      align-items: center;
      gap: 14px;
      box-shadow: var(--cf-shadow);
    }
    .kpi-icon {
      width: 46px;
      height: 46px;
      border-radius: 12px;
      display: grid;
      place-items: center;
      flex-shrink: 0;
      &.indigo { background: #eef2ff; color: #4f46e5; }
      &.emerald { background: #d1fae5; color: #059669; }
      &.amber { background: #fef3c7; color: #d97706; }
      &.orange { background: #ffedd5; color: #ea580c; }
      &.red { background: #fee2e2; color: #dc2626; }
      &.slate { background: #f1f5f9; color: #0f172a; }
    }
    .kpi-label { font-size: 0.78rem; color: var(--cf-text-muted); font-weight: 500; }
    .kpi-value { font-size: 1.55rem; font-weight: 800; color: var(--cf-text); font-family: 'Plus Jakarta Sans', sans-serif; }
    .kpi-value.amount { font-size: 1.25rem; }
    .kpi-value small { font-size: 0.75rem; font-weight: 600; color: var(--cf-text-muted); }

    .charts-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px;
    }
    .charts-grid h3 { font-size: 1rem; margin-bottom: 14px; }
    .chart-box { position: relative; height: 260px; }
    .section-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; flex-wrap: wrap; gap: 8px; }
    .section-head .sub { margin: 2px 0 0; font-size: 0.82rem; color: var(--cf-text-muted); }
    .ref-link { font-weight: 600; color: var(--cf-primary); text-decoration: none; &:hover { text-decoration: underline; } }

    @media (max-width: 960px) {
      .charts-grid { grid-template-columns: 1fr; }
    }
  `]
})
export class DashboardComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly api = inject(ApiService);

  @ViewChild('statusCanvas') statusCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('typeCanvas') typeCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('evolutionCanvas') evolutionCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('deadlinesCanvas') deadlinesCanvas?: ElementRef<HTMLCanvasElement>;

  readonly stats = signal<DashboardStatistics | null>(null);
  readonly contractTypes = signal<ContractType[]>([]);
  readonly thirdParties = signal<ThirdParty[]>([]);

  filters = {
    fromDate: '',
    toDate: '',
    contractTypeId: '',
    thirdPartyId: '',
    status: ''
  };

  private charts: Chart[] = [];
  private viewReady = false;

  ngOnInit() {
    this.api.getContractTypes(false).subscribe((t) => this.contractTypes.set(t));
    this.api.getThirdParties().subscribe((tp) => this.thirdParties.set(tp));
    this.loadStats();
  }

  ngAfterViewInit() {
    this.viewReady = true;
    if (this.stats()) this.renderCharts();
  }

  ngOnDestroy() {
    this.destroyCharts();
  }

  loadStats() {
    this.api.getDashboardStats(this.filters).subscribe((data) => {
      this.stats.set(data);
      if (this.viewReady) {
        setTimeout(() => this.renderCharts(), 0);
      }
    });
  }

  resetFilters() {
    this.filters = { fromDate: '', toDate: '', contractTypeId: '', thirdPartyId: '', status: '' };
    this.loadStats();
  }

  printReport() {
    window.print();
  }

  labelStatus(s: string) {
    return statusLabel(s);
  }

  private destroyCharts() {
    this.charts.forEach((c) => c.destroy());
    this.charts = [];
  }

  private renderCharts() {
    const s = this.stats();
    if (!s) return;
    this.destroyCharts();

    if (this.statusCanvas?.nativeElement) {
      this.charts.push(new Chart(this.statusCanvas.nativeElement, {
        type: 'doughnut',
        data: {
          labels: s.byStatus.map((x) => statusLabel(x.status)),
          datasets: [{
            data: s.byStatus.map((x) => x.count),
            backgroundColor: ['#94a3b8', '#f59e0b', '#3b82f6', '#f43f5e', '#10b981', '#64748b'],
            borderWidth: 0
          }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right' } } }
      }));
    }

    if (this.typeCanvas?.nativeElement) {
      this.charts.push(new Chart(this.typeCanvas.nativeElement, {
        type: 'bar',
        data: {
          labels: s.byType.map((x) => x.typeName),
          datasets: [{
            label: 'Montant (MAD)',
            data: s.byType.map((x) => x.totalAmount),
            backgroundColor: '#4f46e5',
            borderRadius: 6
          }]
        },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
      }));
    }

    if (this.evolutionCanvas?.nativeElement) {
      this.charts.push(new Chart(this.evolutionCanvas.nativeElement, {
        type: 'line',
        data: {
          labels: s.monthlyEvolution.map((x) => x.month),
          datasets: [{
            label: 'Contrats créés',
            data: s.monthlyEvolution.map((x) => x.count),
            borderColor: '#4f46e5',
            backgroundColor: 'rgba(79, 70, 229, 0.12)',
            fill: true,
            tension: 0.35
          }]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
      }));
    }

    if (this.deadlinesCanvas?.nativeElement) {
      this.charts.push(new Chart(this.deadlinesCanvas.nativeElement, {
        type: 'bar',
        data: {
          labels: s.upcomingDeadlinesByMonth.map((x) => x.month),
          datasets: [{
            label: 'Contrats arrivant à échéance',
            data: s.upcomingDeadlinesByMonth.map((x) => x.count),
            backgroundColor: '#f59e0b',
            borderRadius: 6
          }]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
      }));
    }
  }
}

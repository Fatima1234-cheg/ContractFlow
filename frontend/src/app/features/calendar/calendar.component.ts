import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { ApiService, statusLabel } from '../../core/services/api.service';
import { ContractSummary } from '../../core/models/api.models';

interface CalendarDay {
  date: string;
  dayNumber: number;
  inMonth: boolean;
  events: { contract: ContractSummary; kind: 'start' | 'end' }[];
}

@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [CommonModule, RouterLink, MatButtonModule],
  template: `
    <div class="cf-page-header">
      <div>
        <h1>Calendrier des Échéances</h1>
        <p>Visualisez les dates d'entrée en vigueur et d'expiration de vos contrats.</p>
      </div>
      <div class="cf-actions-row">
        <button mat-stroked-button class="cf-btn-outline" (click)="shiftMonth(-1)">← Précédent</button>
        <strong class="month-label">{{ monthLabel() }}</strong>
        <button mat-stroked-button class="cf-btn-outline" (click)="shiftMonth(1)">Suivant →</button>
      </div>
    </div>

    <div class="cf-card" style="padding: 16px;">
      <div class="cal-weekdays">
        <div>Lun</div><div>Mar</div><div>Mer</div><div>Jeu</div><div>Ven</div><div>Sam</div><div>Dim</div>
      </div>
      <div class="cal-grid">
        @for (d of days(); track d.date) {
          <div class="cal-cell" [class.muted]="!d.inMonth" [class.today]="d.date === todayStr">
            <div class="cal-num">{{ d.dayNumber }}</div>
            <div class="cal-events">
              @for (ev of d.events; track ev.contract.id + ev.kind) {
                <a class="cal-pill" [class.end]="ev.kind === 'end'" [class.expired]="ev.kind === 'end' && ev.contract.isExpired" [routerLink]="['/contracts', ev.contract.id]">
                  {{ ev.kind === 'end' ? 'Fin' : 'Début' }}: {{ ev.contract.reference }}
                </a>
              }
            </div>
          </div>
        }
      </div>
    </div>

    <div class="cf-card" style="margin-top:20px;">
      <h3 style="margin-bottom:14px;">Contrats du trimestre</h3>
      @if (contracts().length === 0) {
        <div class="cf-empty">Aucune échéance sur la période affichée.</div>
      } @else {
        <table class="cf-table">
          <thead>
            <tr><th>Référence</th><th>Intitulé</th><th>Tiers</th><th>Début</th><th>Échéance</th><th>Délai</th><th>Statut</th></tr>
          </thead>
          <tbody>
            @for (c of contracts(); track c.id) {
              <tr>
                <td><a class="ref-link" [routerLink]="['/contracts', c.id]">{{ c.reference }}</a></td>
                <td>{{ c.title }}</td>
                <td>{{ c.thirdPartyName }}</td>
                <td>{{ c.startDate | date:'dd/MM/yyyy' }}</td>
                <td><strong>{{ c.endDate | date:'dd/MM/yyyy' }}</strong></td>
                <td>
                  @if (c.isExpired) {
                    <span class="cf-badge status-Expired">Expiré ({{ -c.daysRemaining }}j)</span>
                  } @else if (c.isExpiringSoon) {
                    <span class="cf-badge status-Expiring">Dans {{ c.daysRemaining }}j</span>
                  } @else {
                    <span>{{ c.daysRemaining }}j restants</span>
                  }
                </td>
                <td><span class="cf-badge" [class]="'status-' + c.status">{{ labelStatus(c.status) }}</span></td>
              </tr>
            }
          </tbody>
        </table>
      }
    </div>
  `,
  styles: [`
    .month-label { min-width: 160px; text-align: center; text-transform: capitalize; font-size: 1rem; }
    .cal-weekdays { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; font-size: 0.78rem; font-weight: 600; color: var(--cf-text-muted); padding-bottom: 10px; }
    .cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); border-top: 1px solid var(--cf-border); border-left: 1px solid var(--cf-border); }
    .cal-cell {
      min-height: 98px;
      padding: 6px;
      border-right: 1px solid var(--cf-border);
      border-bottom: 1px solid var(--cf-border);
      background: #fff;
      &.muted { background: #f8fafc; color: #94a3b8; }
      &.today { background: #eef2ff; }
    }
    .cal-num { font-size: 0.78rem; font-weight: 700; margin-bottom: 4px; }
    .cal-events { display: flex; flex-direction: column; gap: 3px; }
    .cal-pill {
      display: block;
      font-size: 0.7rem;
      padding: 2px 6px;
      border-radius: 5px;
      text-decoration: none;
      font-weight: 600;
      background: #dbeafe;
      color: #1d4ed8;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      &.end { background: #fef3c7; color: #b45309; }
      &.expired { background: #fee2e2; color: #b91c1c; }
    }
    .ref-link { font-weight: 700; color: var(--cf-primary); text-decoration: none; }
  `]
})
export class CalendarComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly currentMonth = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  readonly contracts = signal<ContractSummary[]>([]);
  readonly todayStr = new Date().toISOString().slice(0, 10);

  readonly monthLabel = computed(() =>
    this.currentMonth().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  );

  readonly days = computed<CalendarDay[]>(() => {
    const first = this.currentMonth();
    const year = first.getFullYear();
    const month = first.getMonth();
    const startWeekday = (first.getDay() + 6) % 7; // Monday = 0
    const gridStart = new Date(year, month, 1 - startWeekday);

    const list: CalendarDay[] = [];
    const all = this.contracts();

    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const events: CalendarDay['events'] = [];
      for (const c of all) {
        if (c.startDate === iso) events.push({ contract: c, kind: 'start' });
        if (c.endDate === iso) events.push({ contract: c, kind: 'end' });
      }
      list.push({ date: iso, dayNumber: d.getDate(), inMonth: d.getMonth() === month, events });
    }
    return list;
  });

  ngOnInit() {
    this.loadMonth();
  }

  shiftMonth(delta: number) {
    const cur = this.currentMonth();
    this.currentMonth.set(new Date(cur.getFullYear(), cur.getMonth() + delta, 1));
    this.loadMonth();
  }

  loadMonth() {
    const cur = this.currentMonth();
    const from = new Date(cur.getFullYear(), cur.getMonth() - 1, 1).toISOString().slice(0, 10);
    const to = new Date(cur.getFullYear(), cur.getMonth() + 2, 0).toISOString().slice(0, 10);
    this.api.getCalendarDeadlines(from, to).subscribe((res) => this.contracts.set(res));
  }

  labelStatus(s: string) { return statusLabel(s); }
}

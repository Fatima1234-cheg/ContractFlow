import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ApiService, statusLabel, thirdPartyTypeLabel } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ContractSummary, ThirdParty, ThirdPartyType } from '../../core/models/api.models';

@Component({
  selector: 'app-third-parties',
  standalone: true,
  imports: [
    CommonModule, FormsModule, ReactiveFormsModule, RouterLink,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatSnackBarModule
  ],
  template: `
    <div class="cf-page-header">
      <div>
        <h1>Tiers Contractuels</h1>
        <p>Annuaire des clients, fournisseurs et partenaires avec historique des contrats.</p>
      </div>
      @if (auth.hasRole('Admin', 'Gestionnaire')) {
        <button mat-flat-button class="cf-btn-primary" (click)="openCreate()">
          <span class="material-icons-round" style="margin-right:6px;font-size:18px;">add</span>
          Nouveau tiers
        </button>
      }
    </div>

    <div class="cf-card search-bar">
      <mat-form-field appearance="outline" subscriptSizing="dynamic" style="flex:2;">
        <mat-label>Rechercher (nom, ICE, contact, email)</mat-label>
        <input matInput [(ngModel)]="search" (keyup.enter)="load()">
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic" style="flex:1;">
        <mat-label>Catégorie</mat-label>
        <mat-select [(ngModel)]="typeFilter" (selectionChange)="load()">
          <mat-option value="">Tous</mat-option>
          <mat-option value="Client">Client</mat-option>
          <mat-option value="Supplier">Fournisseur</mat-option>
          <mat-option value="Partner">Partenaire</mat-option>
        </mat-select>
      </mat-form-field>
      <button mat-flat-button class="cf-btn-primary" (click)="load()">Rechercher</button>
    </div>

    @if (showForm()) {
      <div class="cf-card" style="margin-bottom:20px;">
        <h3 style="margin-bottom:14px;">{{ editingId() ? 'Modifier le tiers' : 'Ajouter un tiers' }}</h3>
        <form [formGroup]="form" (ngSubmit)="save()" class="tp-form-grid">
          <mat-form-field appearance="outline"><mat-label>Raison sociale *</mat-label><input matInput formControlName="name"></mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Type *</mat-label>
            <mat-select formControlName="type">
              <mat-option value="Client">Client</mat-option>
              <mat-option value="Supplier">Fournisseur</mat-option>
              <mat-option value="Partner">Partenaire</mat-option>
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline"><mat-label>ICE *</mat-label><input matInput formControlName="ice"></mat-form-field>
          <mat-form-field appearance="outline"><mat-label>Email *</mat-label><input matInput type="email" formControlName="email"></mat-form-field>
          <mat-form-field appearance="outline"><mat-label>Téléphone</mat-label><input matInput formControlName="phone"></mat-form-field>
          <mat-form-field appearance="outline"><mat-label>Contact principal</mat-label><input matInput formControlName="primaryContact"></mat-form-field>
          <mat-form-field appearance="outline" class="span-2"><mat-label>Adresse</mat-label><input matInput formControlName="address"></mat-form-field>

          <div class="cf-actions-row span-2">
            <button mat-flat-button class="cf-btn-primary" type="submit" [disabled]="form.invalid">Enregistrer</button>
            <button mat-button type="button" (click)="showForm.set(false)">Annuler</button>
          </div>
        </form>
      </div>
    }

    <div class="tp-layout" [class.with-panel]="selectedParty()">
      <div class="cf-card" style="padding:0; overflow:hidden;">
        <div class="cf-table-wrapper">
          <table class="cf-table">
            <thead>
              <tr><th>Nom</th><th>Type</th><th>ICE</th><th>Contact</th><th>Contrats</th><th>Statut</th><th style="text-align:right;">Actions</th></tr>
            </thead>
            <tbody>
              @for (tp of items(); track tp.id) {
                <tr>
                  <td>
                    <div style="font-weight:600;">{{ tp.name }}</div>
                    <div style="font-size:0.78rem;color:var(--cf-text-muted);">{{ tp.email }}</div>
                  </td>
                  <td>{{ labelType(tp.type) }}</td>
                  <td><code>{{ tp.ice }}</code></td>
                  <td>{{ tp.primaryContact || '—' }}</td>
                  <td><button mat-button color="primary" (click)="viewContracts(tp)">{{ tp.contractCount }} contrat(s)</button></td>
                  <td>
                    <span class="cf-badge" [class]="tp.isActive ? 'status-Signed' : 'status-Archived'">
                      {{ tp.isActive ? 'Actif' : 'Désactivé' }}
                    </span>
                  </td>
                  <td style="text-align:right;">
                    @if (auth.hasRole('Admin', 'Gestionnaire')) {
                      <button mat-button (click)="edit(tp)">Modifier</button>
                      @if (tp.isActive) {
                        <button mat-button color="warn" (click)="deactivate(tp)">Désactiver</button>
                      }
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (selectedParty(); as sp) {
        <div class="cf-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <h3>Contrats : {{ sp.name }}</h3>
            <button mat-button (click)="selectedParty.set(null)">Fermer</button>
          </div>
          @if (partyContracts().length === 0) {
            <div class="cf-empty">Aucun contrat associé à ce tiers.</div>
          } @else {
            <div class="linked-list">
              @for (c of partyContracts(); track c.id) {
                <a class="linked-item" [routerLink]="['/contracts', c.id]">
                  <div><strong>{{ c.reference }}</strong> · {{ c.title }}</div>
                  <div class="linked-meta">
                    <span>{{ c.amount | number:'1.0-0' }} {{ c.currency }} · Fin {{ c.endDate | date:'dd/MM/yyyy' }}</span>
                    <span class="cf-badge" [class]="'status-' + c.status">{{ labelStatus(c.status) }}</span>
                  </div>
                </a>
              }
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .search-bar { display: flex; gap: 12px; align-items: center; margin-bottom: 20px; padding: 14px 20px; flex-wrap: wrap; }
    .tp-form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px 16px; }
    .span-2 { grid-column: span 2; }
    .tp-layout { display: grid; grid-template-columns: 1fr; gap: 20px; &.with-panel { grid-template-columns: 1.5fr 1fr; } }
    .linked-list { display: flex; flex-direction: column; gap: 10px; }
    .linked-item { display: block; padding: 12px; border: 1px solid var(--cf-border); border-radius: 10px; text-decoration: none; color: var(--cf-text); &:hover { border-color: var(--cf-primary); background: #f8fafc; } }
    .linked-meta { display: flex; justify-content: space-between; align-items: center; margin-top: 6px; font-size: 0.78rem; color: var(--cf-text-muted); }
    @media (max-width: 960px) { .tp-layout.with-panel, .tp-form-grid { grid-template-columns: 1fr; } .span-2 { grid-column: span 1; } }
  `]
})
export class ThirdPartiesComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);
  private readonly snack = inject(MatSnackBar);

  readonly items = signal<ThirdParty[]>([]);
  readonly showForm = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly selectedParty = signal<ThirdParty | null>(null);
  readonly partyContracts = signal<ContractSummary[]>([]);

  search = '';
  typeFilter: ThirdPartyType | '' = '';

  readonly form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    type: ['Supplier' as ThirdPartyType, Validators.required],
    ice: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    primaryContact: [''],
    address: ['']
  });

  ngOnInit() {
    this.load();
  }

  load() {
    this.api.getThirdParties(this.search, this.typeFilter).subscribe((res) => this.items.set(res));
  }

  openCreate() {
    this.editingId.set(null);
    this.form.reset({ type: 'Supplier' });
    this.showForm.set(true);
  }

  edit(tp: ThirdParty) {
    this.editingId.set(tp.id);
    this.form.patchValue({
      name: tp.name,
      type: tp.type,
      ice: tp.ice,
      email: tp.email,
      phone: tp.phone ?? '',
      primaryContact: tp.primaryContact ?? '',
      address: tp.address ?? ''
    });
    this.showForm.set(true);
  }

  save() {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    if (this.editingId()) {
      this.api.updateThirdParty(this.editingId()!, { ...v, isActive: true }).subscribe({
        next: () => {
          this.showForm.set(false);
          this.snack.open('Tiers mis à jour.', 'OK', { duration: 3000 });
          this.load();
        },
        error: (e) => this.snack.open(e?.error?.message ?? 'Erreur.', 'Fermer', { duration: 4000 })
      });
    } else {
      this.api.createThirdParty(v).subscribe({
        next: () => {
          this.showForm.set(false);
          this.snack.open('Tiers créé.', 'OK', { duration: 3000 });
          this.load();
        },
        error: (e) => this.snack.open(e?.error?.message ?? 'Erreur.', 'Fermer', { duration: 4000 })
      });
    }
  }

  deactivate(tp: ThirdParty) {
    this.api.deactivateThirdParty(tp.id).subscribe(() => {
      this.snack.open(`${tp.name} désactivé (historique conservé).`, 'OK', { duration: 3000 });
      this.load();
    });
  }

  viewContracts(tp: ThirdParty) {
    this.selectedParty.set(tp);
    this.api.getThirdPartyContracts(tp.id).subscribe((res) => this.partyContracts.set(res));
  }

  labelType(t: string) { return thirdPartyTypeLabel(t); }
  labelStatus(s: string) { return statusLabel(s); }
}

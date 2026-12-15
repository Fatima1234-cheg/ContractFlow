import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ApiService } from '../../core/services/api.service';
import { ContractType, ThirdParty, User } from '../../core/models/api.models';

function dateRangeValidator(group: AbstractControl): ValidationErrors | null {
  const start = group.get('startDate')?.value;
  const end = group.get('endDate')?.value;
  if (start && end && end <= start) {
    return { invalidDateRange: true };
  }
  return null;
}

@Component({
  selector: 'app-contract-form',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, RouterLink,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatSnackBarModule
  ],
  template: `
    <div class="cf-page-header">
      <div>
        <h1>{{ pageTitle() }}</h1>
        <p>{{ pageSubtitle() }}</p>
      </div>
      <a mat-stroked-button class="cf-btn-outline" routerLink="/contracts">Retour à la liste</a>
    </div>

    <div class="cf-card form-card">
      @if (error()) {
        <div class="error-banner">{{ error() }}</div>
      }

      <form [formGroup]="form" (ngSubmit)="submit()" class="form-grid">
        @if (mode() !== 'edit') {
          <mat-form-field appearance="outline">
            <mat-label>Référence (laisser vide pour génération auto)</mat-label>
            <input matInput formControlName="reference" placeholder="Ex: CTR-2027-001">
          </mat-form-field>
        }

        <mat-form-field appearance="outline" [class.span-2]="mode() === 'edit'">
          <mat-label>Intitulé du contrat *</mat-label>
          <input matInput formControlName="title" placeholder="Ex: Contrat de maintenance informatique">
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Type de contrat *</mat-label>
          <mat-select formControlName="contractTypeId">
            @for (t of types(); track t.id) {
              <mat-option [value]="t.id">{{ t.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Tiers contractuel *</mat-label>
          <mat-select formControlName="thirdPartyId">
            @for (tp of thirdParties(); track tp.id) {
              <mat-option [value]="tp.id">{{ tp.name }} ({{ tp.ice }})</mat-option>
            }
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Responsable désigné</mat-label>
          <mat-select formControlName="ownerId">
            @for (u of owners(); track u.id) {
              <mat-option [value]="u.id">{{ u.fullName }} — {{ u.role }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        <div class="money-row">
          <mat-form-field appearance="outline" style="flex:2;">
            <mat-label>Montant *</mat-label>
            <input matInput type="number" min="0" step="0.01" formControlName="amount">
          </mat-form-field>
          <mat-form-field appearance="outline" style="flex:1;">
            <mat-label>Devise</mat-label>
            <mat-select formControlName="currency">
              <mat-option value="MAD">MAD</mat-option>
              <mat-option value="EUR">EUR</mat-option>
              <mat-option value="USD">USD</mat-option>
            </mat-select>
          </mat-form-field>
        </div>

        <mat-form-field appearance="outline">
          <mat-label>Date de début *</mat-label>
          <input matInput type="date" formControlName="startDate">
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Date de fin *</mat-label>
          <input matInput type="date" formControlName="endDate">
        </mat-form-field>

        @if (form.errors?.['invalidDateRange'] && (form.get('endDate')?.touched || form.get('startDate')?.touched)) {
          <div class="date-err span-2">La date de fin doit être strictement postérieure à la date de début.</div>
        }

        <mat-form-field appearance="outline" class="span-2">
          <mat-label>Description / Objet du contrat</mat-label>
          <textarea matInput rows="4" formControlName="description"></textarea>
        </mat-form-field>

        @if (mode() === 'edit') {
          <mat-form-field appearance="outline" class="span-2">
            <mat-label>Résumé des modifications (versioning)</mat-label>
            <input matInput formControlName="changeSummary" placeholder="Ex: Ajustement du montant et prolongation de 3 mois">
          </mat-form-field>
        }

        @if (mode() === 'create') {
          <div class="upload-box span-2">
            <label>Document principal (PDF/DOCX optionnel à la création) :</label>
            <input type="file" accept=".pdf,.doc,.docx,.png,.jpg" (change)="onFileSelected($event)">
            @if (selectedFile()) {
              <span class="file-chip">{{ selectedFile()!.name }} ({{ (selectedFile()!.size / 1024) | number:'1.0-0' }} Ko)</span>
            }
          </div>
        }

        <div class="form-footer span-2">
          <a mat-stroked-button class="cf-btn-outline" routerLink="/contracts">Annuler</a>
          <button mat-flat-button class="cf-btn-primary" type="submit" [disabled]="form.invalid || saving()">
            {{ saving() ? 'Enregistrement...' : (mode() === 'renew' ? 'Créer le renouvellement' : 'Enregistrer le contrat') }}
          </button>
        </div>
      </form>
    </div>
  `,
  styles: [`
    .form-card { max-width: 920px; }
    .form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 18px; }
    .span-2 { grid-column: span 2; }
    .money-row { display: flex; gap: 12px; }
    .date-err { color: #dc2626; font-size: 0.85rem; font-weight: 500; margin-top: -6px; }
    .error-banner { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; border-radius: 8px; padding: 10px 14px; margin-bottom: 16px; }
    .upload-box {
      border: 1px dashed #cbd5e1;
      border-radius: 10px;
      padding: 16px;
      background: #f8fafc;
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      font-size: 0.88rem;
    }
    .file-chip { background: #eef2ff; color: var(--cf-primary); padding: 4px 10px; border-radius: 999px; font-weight: 600; font-size: 0.8rem; }
    .form-footer { display: flex; justify-content: flex-end; gap: 12px; margin-top: 8px; }
    @media (max-width: 720px) {
      .form-grid { grid-template-columns: 1fr; }
      .span-2 { grid-column: span 1; }
    }
  `]
})
export class ContractFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);

  readonly mode = signal<'create' | 'edit' | 'renew'>('create');
  readonly contractId = signal<number | null>(null);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly selectedFile = signal<File | null>(null);

  readonly types = signal<ContractType[]>([]);
  readonly thirdParties = signal<ThirdParty[]>([]);
  readonly owners = signal<User[]>([]);

  readonly form = this.fb.nonNullable.group({
    reference: [''],
    title: ['', Validators.required],
    contractTypeId: [0, [Validators.required, Validators.min(1)]],
    thirdPartyId: [0, [Validators.required, Validators.min(1)]],
    ownerId: [0],
    startDate: ['', Validators.required],
    endDate: ['', Validators.required],
    amount: [0, [Validators.required, Validators.min(0)]],
    currency: ['MAD', Validators.required],
    description: [''],
    changeSummary: ['']
  }, { validators: dateRangeValidator });

  ngOnInit() {
    this.api.getContractTypes(false).subscribe((t) => this.types.set(t));
    this.api.getThirdParties('', '').subscribe((tp) => this.thirdParties.set(tp.filter((x) => x.isActive)));
    this.api.getActiveOwners().subscribe((u) => this.owners.set(u));

    const idParam = this.route.snapshot.paramMap.get('id');
    const url = this.route.snapshot.url.map((s) => s.path).join('/');

    if (idParam) {
      const id = Number(idParam);
      this.contractId.set(id);
      this.mode.set(url.includes('renew') ? 'renew' : 'edit');

      this.api.getContract(id).subscribe((c) => {
        if (this.mode() === 'renew') {
          const nextStart = new Date(c.endDate);
          nextStart.setDate(nextStart.getDate() + 1);
          const nextEnd = new Date(nextStart);
          nextEnd.setFullYear(nextEnd.getFullYear() + 1);

          this.form.patchValue({
            reference: '',
            title: c.title,
            contractTypeId: c.contractTypeId,
            thirdPartyId: c.thirdPartyId,
            ownerId: c.ownerId,
            startDate: nextStart.toISOString().slice(0, 10),
            endDate: nextEnd.toISOString().slice(0, 10),
            amount: c.amount,
            currency: c.currency,
            description: `Renouvellement de ${c.reference}. ${c.description ?? ''}`
          });
          this.form.controls.title.disable();
          this.form.controls.contractTypeId.disable();
          this.form.controls.thirdPartyId.disable();
        } else {
          this.form.patchValue({
            title: c.title,
            contractTypeId: c.contractTypeId,
            thirdPartyId: c.thirdPartyId,
            ownerId: c.ownerId,
            startDate: c.startDate,
            endDate: c.endDate,
            amount: c.amount,
            currency: c.currency,
            description: c.description ?? ''
          });
        }
      });
    }
  }

  pageTitle() {
    if (this.mode() === 'edit') return 'Modifier le contrat';
    if (this.mode() === 'renew') return 'Renouveler le contrat';
    return 'Nouveau contrat';
  }

  pageSubtitle() {
    if (this.mode() === 'renew') return 'Préremplissage automatique depuis le contrat existant avec lien de filiation.';
    if (this.mode() === 'edit') return 'Une nouvelle version sera automatiquement archivée dans l’historique.';
    return 'Renseignez les informations contractuelles et joignez les pièces justificatives.';
  }

  onFileSelected(ev: Event) {
    const input = ev.target as HTMLInputElement;
    this.selectedFile.set(input.files?.[0] ?? null);
  }

  submit() {
    if (this.form.invalid) return;
    this.saving.set(true);
    this.error.set(null);
    const v = this.form.getRawValue();

    if (this.mode() === 'edit' && this.contractId()) {
      this.api.updateContract(this.contractId()!, {
        title: v.title,
        contractTypeId: v.contractTypeId,
        thirdPartyId: v.thirdPartyId,
        ownerId: v.ownerId || null,
        startDate: v.startDate,
        endDate: v.endDate,
        amount: v.amount,
        currency: v.currency,
        description: v.description,
        changeSummary: v.changeSummary
      }).subscribe({
        next: (c) => {
          this.saving.set(false);
          this.snack.open('Contrat mis à jour.', 'OK', { duration: 3000 });
          this.router.navigate(['/contracts', c.id]);
        },
        error: (e) => {
          this.saving.set(false);
          this.error.set(e?.error?.message ?? 'Erreur lors de la mise à jour.');
        }
      });
      return;
    }

    if (this.mode() === 'renew' && this.contractId()) {
      this.api.renewContract(this.contractId()!, {
        newReference: v.reference || null,
        newStartDate: v.startDate,
        newEndDate: v.endDate,
        newAmount: v.amount,
        description: v.description
      }).subscribe({
        next: (c) => {
          this.saving.set(false);
          this.snack.open(`Renouvellement ${c.reference} créé.`, 'OK', { duration: 3000 });
          this.router.navigate(['/contracts', c.id]);
        },
        error: (e) => {
          this.saving.set(false);
          this.error.set(e?.error?.message ?? 'Erreur lors du renouvellement.');
        }
      });
      return;
    }

    this.api.createContract({
      reference: v.reference || null,
      title: v.title,
      contractTypeId: v.contractTypeId,
      thirdPartyId: v.thirdPartyId,
      ownerId: v.ownerId || null,
      startDate: v.startDate,
      endDate: v.endDate,
      amount: v.amount,
      currency: v.currency,
      description: v.description
    }).subscribe({
      next: (created) => {
        const file = this.selectedFile();
        if (file) {
          this.api.uploadDocument(created.id, file, 'ContractPdf').subscribe({
            next: () => this.finishCreate(created.id),
            error: () => this.finishCreate(created.id)
          });
        } else {
          this.finishCreate(created.id);
        }
      },
      error: (e) => {
        this.saving.set(false);
        this.error.set(e?.error?.message ?? 'Erreur lors de la création.');
      }
    });
  }

  private finishCreate(id: number) {
    this.saving.set(false);
    this.snack.open('Contrat créé avec succès.', 'OK', { duration: 3000 });
    this.router.navigate(['/contracts', id]);
  }
}

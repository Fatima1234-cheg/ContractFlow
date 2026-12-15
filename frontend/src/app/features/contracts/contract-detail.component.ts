import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { MatButtonModule } from '@angular/material/button';
import { MatTabsModule } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ApiService, documentTypeLabel, statusLabel } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ContractDetail, ContractVersion, DocumentType } from '../../core/models/api.models';

@Component({
  selector: 'app-contract-detail',
  standalone: true,
  imports: [
    CommonModule, FormsModule, RouterLink,
    MatButtonModule, MatTabsModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatSnackBarModule
  ],
  template: `
    @if (contract(); as c) {
      <div class="cf-page-header">
        <div>
          <div class="breadcrumb-row">
            <a routerLink="/contracts">Contrats</a> / <span>{{ c.reference }}</span>
            @if (c.parentContractReference) {
              <span class="renew-pill">Renouvellement de {{ c.parentContractReference }}</span>
            }
          </div>
          <div class="title-row">
            <h1>{{ c.title }}</h1>
            <span class="cf-badge" [class]="'status-' + c.status">{{ labelStatus(c.status) }}</span>
            @if (c.isExpired) {
              <span class="cf-badge status-Expired">Expiré ({{ -c.daysRemaining }}j)</span>
            } @else if (c.isExpiringSoon) {
              <span class="cf-badge status-Expiring">Expire dans {{ c.daysRemaining }}j</span>
            }
          </div>
        </div>

        <div class="cf-actions-row">
          @if (auth.hasRole('Admin', 'Gestionnaire') && (c.status === 'Draft' || c.status === 'Rejected' || c.status === 'Approved')) {
            <a mat-stroked-button class="cf-btn-outline" [routerLink]="['/contracts', c.id, 'edit']">Modifier</a>
          }
          @if (auth.hasRole('Admin', 'Gestionnaire') && (c.status === 'Draft' || c.status === 'Rejected')) {
            <button mat-flat-button class="cf-btn-primary" (click)="submitForApproval()">Soumettre en validation</button>
          }
          @if (auth.hasRole('Admin', 'Manager') && c.status === 'PendingApproval') {
            <button mat-flat-button color="primary" (click)="approve()">Approuver</button>
            <button mat-flat-button color="warn" (click)="showRejectBox.set(true)">Rejeter</button>
          }
          @if (auth.hasRole('Admin', 'Gestionnaire') && c.status === 'Approved') {
            <button mat-flat-button class="cf-btn-primary" (click)="markSigned()">Marquer comme signé</button>
          }
          @if (auth.hasRole('Admin', 'Gestionnaire')) {
            <a mat-stroked-button class="cf-btn-outline" [routerLink]="['/contracts', c.id, 'renew']">Renouveler</a>
          }
          @if (auth.hasRole('Admin', 'Gestionnaire') && c.status !== 'Archived' && c.status !== 'PendingApproval') {
            <button mat-stroked-button class="cf-btn-outline" (click)="archive()">Archiver</button>
          }
        </div>
      </div>

      <!-- Lifecycle Stepper -->
      <div class="cf-card stepper-card">
        @for (step of lifecycleSteps; track step.key; let i = $index) {
          <div class="step-item" [class.done]="stepIndex(c.status) > i" [class.current]="c.status === step.key" [class.rejected]="c.status === 'Rejected' && step.key === 'PendingApproval'">
            <div class="step-dot">{{ i + 1 }}</div>
            <div class="step-label">{{ step.label }}</div>
          </div>
        }
      </div>

      @if (showRejectBox()) {
        <div class="cf-card reject-box">
          <h4>Motif de rejet obligatoire</h4>
          <mat-form-field appearance="outline" style="width:100%;">
            <mat-label>Expliquez les corrections attendues</mat-label>
            <textarea matInput rows="2" [(ngModel)]="rejectReason"></textarea>
          </mat-form-field>
          <div class="cf-actions-row">
            <button mat-flat-button color="warn" (click)="confirmReject()">Confirmer le rejet</button>
            <button mat-button (click)="showRejectBox.set(false)">Annuler</button>
          </div>
        </div>
      }

      <!-- Summary Grid -->
      <div class="overview-grid">
        <div class="cf-card">
          <h3>Informations contractuelles</h3>
          <div class="info-grid">
            <div><span class="lbl">Référence</span><strong>{{ c.reference }}</strong></div>
            <div><span class="lbl">Type</span><strong>{{ c.contractTypeName }}</strong></div>
            <div><span class="lbl">Montant</span><strong>{{ c.amount | number:'1.2-2' }} {{ c.currency }}</strong></div>
            <div><span class="lbl">Version actuelle</span><strong>v{{ c.currentVersion }}</strong></div>
            <div><span class="lbl">Date de début</span><strong>{{ c.startDate | date:'dd/MM/yyyy' }}</strong></div>
            <div><span class="lbl">Date de fin</span><strong>{{ c.endDate | date:'dd/MM/yyyy' }}</strong></div>
            <div><span class="lbl">Responsable</span><strong>{{ c.ownerName }}</strong></div>
            <div><span class="lbl">Dernière MAJ</span><strong>{{ c.updatedAt | date:'dd/MM/yyyy HH:mm' }}</strong></div>
          </div>
          @if (c.description) {
            <div class="desc-block">{{ c.description }}</div>
          }
        </div>

        <div class="cf-card">
          <h3>Tiers contractuel</h3>
          <div class="tp-name">{{ c.thirdPartyName }}</div>
          <div class="tp-row"><span class="lbl">ICE :</span> {{ c.thirdPartyICE }}</div>
          <div class="tp-row"><span class="lbl">Email :</span> {{ c.thirdPartyEmail }}</div>
          <a mat-button color="primary" routerLink="/third-parties" style="margin-top:10px;padding-left:0;">Voir l'annuaire des tiers →</a>
        </div>
      </div>

      <!-- Tabs -->
      <div class="cf-card" style="margin-top:20px; padding: 12px 20px;">
        <mat-tab-group>
          <!-- Documents -->
          <mat-tab [label]="'Documents (' + c.documents.length + ')'">
            <div class="tab-body">
              @if (auth.hasRole('Admin', 'Gestionnaire') && c.status !== 'Archived') {
                <div class="upload-bar">
                  <mat-form-field appearance="outline" subscriptSizing="dynamic" style="width:220px;">
                    <mat-label>Type de document</mat-label>
                    <mat-select [(ngModel)]="uploadDocType">
                      <mat-option value="ContractPdf">Contrat (PDF/DOC)</mat-option>
                      @if (c.status === 'Approved' || c.status === 'Signed') {
                        <mat-option value="SignedContract">Version signée</mat-option>
                      }
                      <mat-option value="Annex">Annexe</mat-option>
                      <mat-option value="Specification">Cahier des charges</mat-option>
                      <mat-option value="Amendment">Avenant</mat-option>
                      <mat-option value="Supporting">Pièce justificative</mat-option>
                    </mat-select>
                  </mat-form-field>
                  <input #fileInput type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" (change)="uploadFile($event)">
                </div>
              }

              @if (c.documents.length === 0) {
                <div class="cf-empty">Aucun document attaché à ce contrat.</div>
              } @else {
                <table class="cf-table">
                  <thead>
                    <tr>
                      <th>Nom du fichier</th>
                      <th>Type</th>
                      <th>Version</th>
                      <th>Taille</th>
                      <th>Ajouté par</th>
                      <th>Date</th>
                      <th style="text-align:right;">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (doc of c.documents; track doc.id) {
                      <tr>
                        <td><strong>{{ doc.fileName }}</strong></td>
                        <td>{{ docLabel(doc.documentType) }}</td>
                        <td>v{{ doc.versionNumber }}</td>
                        <td>{{ (doc.sizeBytes / 1024) | number:'1.0-1' }} Ko</td>
                        <td>{{ doc.uploadedByName }}</td>
                        <td>{{ doc.uploadedAt | date:'dd/MM/yyyy HH:mm' }}</td>
                        <td style="text-align:right;">
                          @if (doc.mimeType.includes('pdf')) {
                            <button mat-button color="primary" (click)="previewPdf(doc.id, doc.fileName)">Aperçu PDF</button>
                          }
                          <button mat-button (click)="downloadDoc(doc.id, doc.fileName)">Télécharger</button>
                          @if (auth.hasRole('Admin', 'Gestionnaire') && c.status !== 'Signed' && c.status !== 'Archived') {
                            <button mat-button color="warn" (click)="deleteDoc(doc.id)">Supprimer</button>
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              }

              @if (pdfPreviewUrl()) {
                <div class="pdf-preview-box">
                  <div class="pdf-header">
                    <strong>Aperçu : {{ pdfPreviewName() }}</strong>
                    <button mat-button (click)="closePdfPreview()">Fermer l'aperçu</button>
                  </div>
                  <iframe [src]="pdfPreviewUrl()!" title="Aperçu PDF"></iframe>
                </div>
              }
            </div>
          </mat-tab>

          <!-- Validation & Comments -->
          <mat-tab [label]="'Validations & Discussion (' + (c.approvalHistories.length + c.comments.length) + ')'">
            <div class="tab-body two-col">
              <div>
                <h4>Historique du workflow</h4>
                @if (c.approvalHistories.length === 0) {
                  <p class="muted">Aucune étape de validation enregistrée.</p>
                } @else {
                  <div class="timeline">
                    @for (h of c.approvalHistories; track h.id) {
                      <div class="tl-item">
                        <div class="tl-head">
                          <strong>{{ h.decision }}</strong> — {{ h.userName }} ({{ h.userRole }})
                          <span>{{ h.createdAt | date:'dd/MM/yyyy HH:mm' }}</span>
                        </div>
                        @if (h.comment) {
                          <div class="tl-body">{{ h.comment }}</div>
                        }
                      </div>
                    }
                  </div>
                }
              </div>

              <div>
                <h4>Commentaires internes</h4>
                <div class="comments-list">
                  @for (cm of c.comments; track cm.id) {
                    <div class="comment-card">
                      <div class="cm-meta"><strong>{{ cm.userName }}</strong> · {{ cm.userRole }} · {{ cm.createdAt | date:'dd/MM HH:mm' }}</div>
                      <div>{{ cm.content }}</div>
                    </div>
                  }
                </div>
                @if (auth.hasRole('Admin', 'Manager', 'Gestionnaire')) {
                  <div class="comment-form">
                    <mat-form-field appearance="outline" style="width:100%;">
                      <mat-label>Ajouter un commentaire</mat-label>
                      <textarea matInput rows="2" [(ngModel)]="newComment"></textarea>
                    </mat-form-field>
                    <button mat-flat-button class="cf-btn-primary" (click)="postComment()">Publier</button>
                  </div>
                }
              </div>
            </div>
          </mat-tab>

          <!-- Versions & Comparaison -->
          <mat-tab [label]="'Versions (' + c.versions.length + ')'">
            <div class="tab-body">
              @if (c.versions.length >= 2) {
                <div class="compare-bar">
                  <strong>Comparer deux versions :</strong>
                  <select [(ngModel)]="compareV1">
                    @for (v of c.versions; track v.id) { <option [ngValue]="v.versionNumber">v{{ v.versionNumber }}</option> }
                  </select>
                  <span>vs</span>
                  <select [(ngModel)]="compareV2">
                    @for (v of c.versions; track v.id) { <option [ngValue]="v.versionNumber">v{{ v.versionNumber }}</option> }
                  </select>
                </div>
                @if (comparedPair(); as pair) {
                  <div class="diff-grid">
                    <div class="diff-col">
                      <div class="diff-title">Version v{{ pair.a.versionNumber }}</div>
                      <div>Intitulé : {{ pair.a.title }}</div>
                      <div>Montant : {{ pair.a.amount | number:'1.2-2' }}</div>
                      <div>Période : {{ pair.a.startDate }} → {{ pair.a.endDate }}</div>
                    </div>
                    <div class="diff-col">
                      <div class="diff-title">Version v{{ pair.b.versionNumber }}</div>
                      <div [class.changed]="pair.a.title !== pair.b.title">Intitulé : {{ pair.b.title }}</div>
                      <div [class.changed]="pair.a.amount !== pair.b.amount">Montant : {{ pair.b.amount | number:'1.2-2' }}</div>
                      <div [class.changed]="pair.a.startDate !== pair.b.startDate || pair.a.endDate !== pair.b.endDate">Période : {{ pair.b.startDate }} → {{ pair.b.endDate }}</div>
                    </div>
                  </div>
                }
              }

              <table class="cf-table" style="margin-top:16px;">
                <thead>
                  <tr><th>Version</th><th>Intitulé</th><th>Montant</th><th>Période</th><th>Résumé</th><th>Par</th><th>Date</th></tr>
                </thead>
                <tbody>
                  @for (v of c.versions; track v.id) {
                    <tr>
                      <td><strong>v{{ v.versionNumber }}</strong></td>
                      <td>{{ v.title }}</td>
                      <td>{{ v.amount | number:'1.2-2' }}</td>
                      <td>{{ v.startDate }} → {{ v.endDate }}</td>
                      <td>{{ v.changeSummary || '—' }}</td>
                      <td>{{ v.createdByName }}</td>
                      <td>{{ v.createdAt | date:'dd/MM/yyyy HH:mm' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </mat-tab>

          <!-- Amendments -->
          <mat-tab [label]="'Avenants (' + c.amendments.length + ')'">
            <div class="tab-body">
              @if (auth.hasRole('Admin', 'Gestionnaire') && c.status === 'Signed') {
                <div class="amendment-form">
                  <h4>Enregistrer un avenant sur ce contrat signé</h4>
                  <div class="am-grid">
                    <mat-form-field appearance="outline" subscriptSizing="dynamic">
                      <mat-label>Intitulé de l'avenant *</mat-label>
                      <input matInput [(ngModel)]="amendment.title">
                    </mat-form-field>
                    <mat-form-field appearance="outline" subscriptSizing="dynamic">
                      <mat-label>Nouveau montant (optionnel)</mat-label>
                      <input matInput type="number" [(ngModel)]="amendment.newAmount">
                    </mat-form-field>
                    <mat-form-field appearance="outline" subscriptSizing="dynamic">
                      <mat-label>Nouvelle date de fin (optionnel)</mat-label>
                      <input matInput type="date" [(ngModel)]="amendment.newEndDate">
                    </mat-form-field>
                  </div>
                  <mat-form-field appearance="outline" style="width:100%;margin-top:10px;">
                    <mat-label>Description de l'avenant *</mat-label>
                    <textarea matInput rows="2" [(ngModel)]="amendment.description"></textarea>
                  </mat-form-field>
                  <button mat-flat-button class="cf-btn-primary" (click)="addAmendment()">Ajouter l'avenant</button>
                </div>
              }

              @if (c.amendments.length === 0) {
                <div class="cf-empty">Aucun avenant enregistré.</div>
              } @else {
                <table class="cf-table">
                  <thead><tr><th>Réf.</th><th>Intitulé</th><th>Description</th><th>Nouveau montant</th><th>Nouvelle fin</th><th>Par</th></tr></thead>
                  <tbody>
                    @for (a of c.amendments; track a.id) {
                      <tr>
                        <td><strong>{{ a.reference }}</strong></td>
                        <td>{{ a.title }}</td>
                        <td>{{ a.description }}</td>
                        <td>{{ a.newAmount ? (a.newAmount | number:'1.2-2') : '—' }}</td>
                        <td>{{ a.newEndDate ? (a.newEndDate | date:'dd/MM/yyyy') : '—' }}</td>
                        <td>{{ a.createdByName }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              }
            </div>
          </mat-tab>
        </mat-tab-group>
      </div>
    }
  `,
  styles: [`
    .breadcrumb-row { font-size: 0.85rem; color: var(--cf-text-muted); margin-bottom: 6px; display: flex; align-items: center; gap: 8px; }
    .breadcrumb-row a { color: var(--cf-primary); text-decoration: none; font-weight: 600; }
    .renew-pill { background: #eef2ff; color: var(--cf-primary); padding: 2px 8px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; }
    .title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .stepper-card { display: flex; justify-content: space-between; gap: 10px; margin-bottom: 20px; overflow-x: auto; }
    .step-item { display: flex; align-items: center; gap: 8px; color: #94a3b8; font-size: 0.85rem; font-weight: 500; }
    .step-dot { width: 26px; height: 26px; border-radius: 50%; background: #e2e8f0; color: #475569; display: grid; place-items: center; font-weight: 700; font-size: 0.78rem; }
    .step-item.done { color: #047857; .step-dot { background: #d1fae5; color: #047857; } }
    .step-item.current { color: var(--cf-primary); font-weight: 700; .step-dot { background: var(--cf-primary); color: #fff; } }
    .step-item.rejected { color: #be123c; .step-dot { background: #ffe4e6; color: #be123c; } }
    .reject-box { border-color: #fecaca; background: #fff5f5; margin-bottom: 20px; }
    .overview-grid { display: grid; grid-template-columns: 1.6fr 1fr; gap: 20px; }
    .overview-grid h3 { font-size: 1rem; margin-bottom: 14px; }
    .info-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; font-size: 0.88rem; }
    .lbl { display: block; font-size: 0.75rem; color: var(--cf-text-muted); }
    .desc-block { margin-top: 16px; padding-top: 14px; border-top: 1px solid #f1f5f9; font-size: 0.88rem; color: #334155; white-space: pre-line; }
    .tp-name { font-size: 1.1rem; font-weight: 700; margin-bottom: 10px; }
    .tp-row { font-size: 0.88rem; margin-bottom: 6px; .lbl { display: inline; font-weight: 600; } }
    .tab-body { padding: 20px 6px; }
    .upload-bar { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; padding: 14px; background: #f8fafc; border-radius: 10px; margin-bottom: 16px; }
    .pdf-preview-box { margin-top: 20px; border: 1px solid var(--cf-border); border-radius: 10px; overflow: hidden; }
    .pdf-header { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; background: #f1f5f9; }
    .pdf-preview-box iframe { width: 100%; height: 520px; border: 0; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
    .timeline { display: flex; flex-direction: column; gap: 12px; }
    .tl-item { padding: 12px; border-left: 3px solid var(--cf-primary); background: #f8fafc; border-radius: 0 8px 8px 0; }
    .tl-head { font-size: 0.84rem; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px; span { color: var(--cf-text-muted); font-size: 0.76rem; } }
    .tl-body { margin-top: 6px; font-size: 0.85rem; color: #334155; }
    .comments-list { display: flex; flex-direction: column; gap: 10px; margin-bottom: 14px; }
    .comment-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 14px; font-size: 0.86rem; }
    .cm-meta { font-size: 0.75rem; color: var(--cf-text-muted); margin-bottom: 4px; }
    .compare-bar { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; select { padding: 6px 10px; border-radius: 6px; border: 1px solid var(--cf-border); } }
    .diff-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; background: #f8fafc; padding: 14px; border-radius: 10px; font-size: 0.88rem; }
    .diff-title { font-weight: 700; margin-bottom: 6px; }
    .changed { background: #fef3c7; padding: 2px 6px; border-radius: 4px; font-weight: 600; }
    .amendment-form { background: #f8fafc; padding: 16px; border-radius: 10px; margin-bottom: 16px; }
    .am-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
    @media (max-width: 900px) { .overview-grid, .two-col, .diff-grid { grid-template-columns: 1fr; } }
  `]
})
export class ContractDetailComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);
  private readonly sanitizer = inject(DomSanitizer);

  readonly contract = signal<ContractDetail | null>(null);
  readonly showRejectBox = signal(false);
  readonly pdfPreviewUrl = signal<SafeResourceUrl | null>(null);
  readonly pdfPreviewName = signal('');
  private rawPdfBlobUrl: string | null = null;

  rejectReason = '';
  newComment = '';
  uploadDocType: DocumentType = 'ContractPdf';
  compareV1 = 1;
  compareV2 = 2;
  amendment = { title: '', description: '', newAmount: null as number | null, newEndDate: '' };

  readonly lifecycleSteps = [
    { key: 'Draft', label: 'Brouillon' },
    { key: 'PendingApproval', label: 'En validation' },
    { key: 'Approved', label: 'Approuvé' },
    { key: 'Signed', label: 'Signé' },
    { key: 'Archived', label: 'Archivé' }
  ];

  readonly comparedPair = computed(() => {
    const versions = this.contract()?.versions ?? [];
    const a = versions.find((v) => v.versionNumber === this.compareV1);
    const b = versions.find((v) => v.versionNumber === this.compareV2);
    return a && b ? { a, b } : null;
  });

  ngOnInit() {
    this.route.paramMap.subscribe((p) => {
      const id = Number(p.get('id'));
      if (id) this.load(id);
    });
  }

  load(id = this.contract()?.id!) {
    this.api.getContract(id).subscribe((c) => {
      this.contract.set(c);
      if (c.versions.length >= 2) {
        this.compareV2 = c.versions[0].versionNumber;
        this.compareV1 = c.versions[1].versionNumber;
      }
    });
  }

  stepIndex(status: string): number {
    if (status === 'Rejected') return 1;
    return this.lifecycleSteps.findIndex((s) => s.key === status);
  }

  submitForApproval() {
    this.api.submitContract(this.contract()!.id).subscribe({
      next: (c) => { this.contract.set(c); this.snack.open('Contrat soumis pour validation.', 'OK', { duration: 3000 }); },
      error: (e) => this.snack.open(e?.error?.message ?? 'Erreur.', 'Fermer', { duration: 4000 })
    });
  }

  approve() {
    this.api.approveContract(this.contract()!.id, 'Approuvé').subscribe({
      next: (c) => { this.contract.set(c); this.snack.open('Contrat approuvé.', 'OK', { duration: 3000 }); },
      error: (e) => this.snack.open(e?.error?.message ?? 'Erreur.', 'Fermer', { duration: 4000 })
    });
  }

  confirmReject() {
    if (!this.rejectReason.trim()) {
      this.snack.open('Le motif de rejet est obligatoire.', 'OK', { duration: 3000 });
      return;
    }
    this.api.rejectContract(this.contract()!.id, this.rejectReason).subscribe({
      next: (c) => {
        this.contract.set(c);
        this.showRejectBox.set(false);
        this.rejectReason = '';
        this.snack.open('Contrat rejeté et renvoyé au gestionnaire.', 'OK', { duration: 3000 });
      },
      error: (e) => this.snack.open(e?.error?.message ?? 'Erreur.', 'Fermer', { duration: 4000 })
    });
  }

  markSigned() {
    this.api.signContract(this.contract()!.id).subscribe({
      next: (c) => { this.contract.set(c); this.snack.open('Contrat marqué comme signé.', 'OK', { duration: 3000 }); },
      error: (e) => this.snack.open(e?.error?.message ?? 'Erreur.', 'Fermer', { duration: 4000 })
    });
  }

  archive() {
    this.api.archiveContract(this.contract()!.id).subscribe({
      next: (c) => { this.contract.set(c); this.snack.open('Contrat archivé.', 'OK', { duration: 3000 }); },
      error: (e) => this.snack.open(e?.error?.message ?? 'Erreur.', 'Fermer', { duration: 4000 })
    });
  }

  uploadFile(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.api.uploadDocument(this.contract()!.id, file, this.uploadDocType).subscribe({
      next: () => {
        input.value = '';
        this.snack.open('Document téléversé avec succès.', 'OK', { duration: 3000 });
        this.load();
      },
      error: (e) => this.snack.open(e?.error?.message ?? 'Échec de l’upload.', 'Fermer', { duration: 4000 })
    });
  }

  downloadDoc(docId: number, fileName: string) {
    this.api.downloadDocument(this.contract()!.id, docId, false).subscribe((blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  previewPdf(docId: number, fileName: string) {
    this.closePdfPreview();
    this.api.downloadDocument(this.contract()!.id, docId, true).subscribe((blob) => {
      this.rawPdfBlobUrl = URL.createObjectURL(blob);
      this.pdfPreviewName.set(fileName);
      this.pdfPreviewUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.rawPdfBlobUrl));
    });
  }

  closePdfPreview() {
    if (this.rawPdfBlobUrl) {
      URL.revokeObjectURL(this.rawPdfBlobUrl);
      this.rawPdfBlobUrl = null;
    }
    this.pdfPreviewUrl.set(null);
  }

  deleteDoc(docId: number) {
    this.api.deleteDocument(this.contract()!.id, docId).subscribe({
      next: () => { this.snack.open('Document supprimé.', 'OK', { duration: 2500 }); this.load(); },
      error: (e) => this.snack.open(e?.error?.message ?? 'Erreur.', 'Fermer', { duration: 4000 })
    });
  }

  postComment() {
    if (!this.newComment.trim()) return;
    this.api.addComment(this.contract()!.id, this.newComment).subscribe(() => {
      this.newComment = '';
      this.load();
    });
  }

  addAmendment() {
    if (!this.amendment.title.trim() || !this.amendment.description.trim()) {
      this.snack.open('Intitulé et description requis.', 'OK', { duration: 3000 });
      return;
    }
    this.api.addAmendment(this.contract()!.id, {
      title: this.amendment.title,
      description: this.amendment.description,
      newAmount: this.amendment.newAmount || null,
      newEndDate: this.amendment.newEndDate || null
    }).subscribe({
      next: () => {
        this.amendment = { title: '', description: '', newAmount: null, newEndDate: '' };
        this.snack.open('Avenant enregistré.', 'OK', { duration: 3000 });
        this.load();
      },
      error: (e) => this.snack.open(e?.error?.message ?? 'Erreur.', 'Fermer', { duration: 4000 })
    });
  }

  labelStatus(s: string) { return statusLabel(s); }
  docLabel(t: string) { return documentTypeLabel(t); }
}

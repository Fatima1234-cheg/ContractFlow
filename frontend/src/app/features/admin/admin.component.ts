import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatTabsModule } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { AlertSetting, AuditLogItem, ContractType, Role, User } from '../../core/models/api.models';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [
    CommonModule, FormsModule, ReactiveFormsModule,
    MatTabsModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatSlideToggleModule, MatSnackBarModule
  ],
  template: `
    <div class="cf-page-header">
      <div>
        <h1>Administration & Traçabilité</h1>
        <p>Journal d'audit global, gestion des utilisateurs, rôles et paramètres des alertes.</p>
      </div>
      @if (auth.hasRole('Admin')) {
        <button mat-stroked-button class="cf-btn-outline" (click)="triggerAlerts()">
          <span class="material-icons-round" style="margin-right:6px;font-size:18px;">notifications_active</span>
          Exécuter le contrôle d'échéances
        </button>
      }
    </div>

    <div class="cf-card" style="padding:12px 20px;">
      <mat-tab-group>
        <!-- Audit Trail -->
        <mat-tab label="Journal d'audit">
          <div class="tab-pad">
            <div class="cf-table-wrapper">
              <table class="cf-table">
                <thead>
                  <tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Entité</th><th>Ancienne valeur</th><th>Nouvelle valeur</th><th>Commentaire</th></tr>
                </thead>
                <tbody>
                  @for (log of auditLogs(); track log.id) {
                    <tr>
                      <td>{{ log.createdAt | date:'dd/MM/yyyy HH:mm' }}</td>
                      <td><strong>{{ log.userName }}</strong></td>
                      <td><code>{{ log.action }}</code></td>
                      <td>{{ log.entityName }} #{{ log.entityId }}</td>
                      <td>{{ log.oldValue || '—' }}</td>
                      <td>{{ log.newValue || '—' }}</td>
                      <td>{{ log.comment || '—' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </mat-tab>

        @if (auth.hasRole('Admin')) {
          <!-- Users -->
          <mat-tab label="Utilisateurs & Rôles">
            <div class="tab-pad">
              <form [formGroup]="userForm" (ngSubmit)="createUser()" class="inline-form">
                <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>Nom complet</mat-label><input matInput formControlName="fullName"></mat-form-field>
                <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>Email</mat-label><input matInput type="email" formControlName="email"></mat-form-field>
                <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>Mot de passe</mat-label><input matInput type="password" formControlName="password"></mat-form-field>
                <mat-form-field appearance="outline" subscriptSizing="dynamic">
                  <mat-label>Rôle</mat-label>
                  <mat-select formControlName="roleId">
                    @for (r of roles(); track r.id) { <mat-option [value]="r.id">{{ r.name }}</mat-option> }
                  </mat-select>
                </mat-form-field>
                <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>Département</mat-label><input matInput formControlName="department"></mat-form-field>
                <button mat-flat-button class="cf-btn-primary" type="submit" [disabled]="userForm.invalid">Créer compte</button>
              </form>

              <table class="cf-table" style="margin-top:16px;">
                <thead><tr><th>Nom</th><th>Email</th><th>Rôle</th><th>Département</th><th>Statut</th><th style="text-align:right;">Action</th></tr></thead>
                <tbody>
                  @for (u of users(); track u.id) {
                    <tr>
                      <td><strong>{{ u.fullName }}</strong></td>
                      <td>{{ u.email }}</td>
                      <td>{{ u.role }}</td>
                      <td>{{ u.department || '—' }}</td>
                      <td><span class="cf-badge" [class]="u.isActive ? 'status-Signed' : 'status-Archived'">{{ u.isActive ? 'Actif' : 'Désactivé' }}</span></td>
                      <td style="text-align:right;">
                        <button mat-button (click)="toggleUser(u)">{{ u.isActive ? 'Désactiver' : 'Activer' }}</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </mat-tab>

          <!-- Contract Types -->
          <mat-tab label="Types de contrats">
            <div class="tab-pad">
              <div class="inline-form">
                <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>Nouveau type</mat-label><input matInput [(ngModel)]="newType.name"></mat-form-field>
                <mat-form-field appearance="outline" subscriptSizing="dynamic"><mat-label>Description</mat-label><input matInput [(ngModel)]="newType.description"></mat-form-field>
                <button mat-flat-button class="cf-btn-primary" (click)="addContractType()">Ajouter</button>
              </div>
              <table class="cf-table" style="margin-top:16px;">
                <thead><tr><th>Nom</th><th>Description</th><th>Statut</th></tr></thead>
                <tbody>
                  @for (t of contractTypes(); track t.id) {
                    <tr>
                      <td><strong>{{ t.name }}</strong></td>
                      <td>{{ t.description || '—' }}</td>
                      <td><span class="cf-badge" [class]="t.isActive ? 'status-Signed' : 'status-Archived'">{{ t.isActive ? 'Actif' : 'Inactif' }}</span></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </mat-tab>

          <!-- Alert Settings -->
          <mat-tab label="Seuils d'alertes échéances">
            <div class="tab-pad">
              <table class="cf-table">
                <thead><tr><th>Seuil</th><th>Libellé</th><th>Activé</th><th>Notifier Responsable</th><th>Notifier Managers</th><th></th></tr></thead>
                <tbody>
                  @for (a of alertSettings(); track a.id) {
                    <tr>
                      <td><strong>J-{{ a.daysBeforeExpiration }}</strong></td>
                      <td><input class="inline-input" [(ngModel)]="a.label"></td>
                      <td><mat-slide-toggle [(ngModel)]="a.isEnabled"></mat-slide-toggle></td>
                      <td><mat-slide-toggle [(ngModel)]="a.notifyOwner"></mat-slide-toggle></td>
                      <td><mat-slide-toggle [(ngModel)]="a.notifyManagers"></mat-slide-toggle></td>
                      <td><button mat-button color="primary" (click)="saveAlert(a)">Sauvegarder</button></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </mat-tab>
        }
      </mat-tab-group>
    </div>
  `,
  styles: [`
    .tab-pad { padding: 18px 4px; }
    .inline-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 10px; align-items: center; background: #f8fafc; padding: 14px; border-radius: 10px; }
    .inline-input { padding: 6px 10px; border: 1px solid var(--cf-border); border-radius: 6px; width: 220px; }
  `]
})
export class AdminComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);
  private readonly snack = inject(MatSnackBar);

  readonly auditLogs = signal<AuditLogItem[]>([]);
  readonly users = signal<User[]>([]);
  readonly roles = signal<Role[]>([]);
  readonly contractTypes = signal<ContractType[]>([]);
  readonly alertSettings = signal<AlertSetting[]>([]);

  newType = { name: '', description: '' };

  readonly userForm = this.fb.nonNullable.group({
    fullName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    roleId: [3, Validators.required],
    department: ['']
  });

  ngOnInit() {
    this.api.getAuditLogs(1, 50).subscribe((res) => this.auditLogs.set(res.items));
    if (this.auth.hasRole('Admin')) {
      this.loadAdminData();
    }
  }

  loadAdminData() {
    this.api.getUsers().subscribe((u) => this.users.set(u));
    this.api.getRoles().subscribe((r) => this.roles.set(r));
    this.api.getContractTypes(true).subscribe((t) => this.contractTypes.set(t));
    this.api.getAlertSettings().subscribe((a) => this.alertSettings.set(a));
  }

  createUser() {
    if (this.userForm.invalid) return;
    this.api.createUser(this.userForm.getRawValue()).subscribe({
      next: () => {
        this.userForm.reset({ roleId: 3 });
        this.snack.open('Compte utilisateur créé.', 'OK', { duration: 3000 });
        this.loadAdminData();
      },
      error: (e) => this.snack.open(e?.error?.message ?? 'Erreur.', 'Fermer', { duration: 4000 })
    });
  }

  toggleUser(u: User) {
    this.api.toggleUserActive(u.id).subscribe({
      next: () => { this.snack.open('Statut mis à jour.', 'OK', { duration: 2500 }); this.loadAdminData(); },
      error: (e) => this.snack.open(e?.error?.message ?? 'Erreur.', 'Fermer', { duration: 4000 })
    });
  }

  addContractType() {
    if (!this.newType.name.trim()) return;
    this.api.createContractType({ ...this.newType, isActive: true }).subscribe({
      next: () => { this.newType = { name: '', description: '' }; this.loadAdminData(); },
      error: (e) => this.snack.open(e?.error?.message ?? 'Erreur.', 'Fermer', { duration: 4000 })
    });
  }

  saveAlert(a: AlertSetting) {
    this.api.updateAlertSetting(a.id, {
      label: a.label, isEnabled: a.isEnabled, notifyOwner: a.notifyOwner, notifyManagers: a.notifyManagers
    }).subscribe(() => this.snack.open('Paramètre enregistré.', 'OK', { duration: 2500 }));
  }

  triggerAlerts() {
    this.api.runExpirationCheck().subscribe((res) => {
      this.snack.open(res.message, 'OK', { duration: 3500 });
    });
  }
}

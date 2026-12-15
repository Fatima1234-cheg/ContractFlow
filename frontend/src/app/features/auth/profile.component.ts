import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatSnackBarModule],
  template: `
    <div class="cf-page-header">
      <div>
        <h1>Mon Profil & Sécurité</h1>
        <p>Gérez vos informations personnelles et votre mot de passe d'accès.</p>
      </div>
    </div>

    <div class="profile-grid">
      <div class="cf-card">
        <h3>Informations générales</h3>
        <p class="sub">Email : <strong>{{ auth.user()?.email }}</strong> · Rôle : <strong>{{ auth.user()?.role }}</strong></p>

        <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="form-col">
          <mat-form-field appearance="outline">
            <mat-label>Nom complet</mat-label>
            <input matInput formControlName="fullName">
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Département / Service</mat-label>
            <input matInput formControlName="department">
          </mat-form-field>
          <button mat-flat-button class="cf-btn-primary" type="submit" [disabled]="profileForm.invalid || savingProfile()">
            Enregistrer les modifications
          </button>
        </form>
      </div>

      <div class="cf-card">
        <h3>Modifier le mot de passe</h3>
        <p class="sub">Utilisez un mot de passe d'au moins 6 caractères.</p>

        <form [formGroup]="pwdForm" (ngSubmit)="changePassword()" class="form-col">
          <mat-form-field appearance="outline">
            <mat-label>Mot de passe actuel</mat-label>
            <input matInput type="password" formControlName="currentPassword">
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Nouveau mot de passe</mat-label>
            <input matInput type="password" formControlName="newPassword">
          </mat-form-field>
          <button mat-flat-button class="cf-btn-primary" type="submit" [disabled]="pwdForm.invalid || savingPwd()">
            Mettre à jour le mot de passe
          </button>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .profile-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 20px; }
    h3 { font-size: 1.05rem; margin-bottom: 6px; }
    .sub { font-size: 0.85rem; color: var(--cf-text-muted); margin-bottom: 20px; }
    .form-col { display: flex; flex-direction: column; gap: 10px; }
  `]
})
export class ProfileComponent {
  readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly snack = inject(MatSnackBar);

  readonly savingProfile = signal(false);
  readonly savingPwd = signal(false);

  readonly profileForm = this.fb.nonNullable.group({
    fullName: [this.auth.user()?.fullName ?? '', Validators.required],
    department: [this.auth.user()?.department ?? '']
  });

  readonly pwdForm = this.fb.nonNullable.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, Validators.minLength(6)]]
  });

  saveProfile() {
    if (this.profileForm.invalid) return;
    this.savingProfile.set(true);
    const { fullName, department } = this.profileForm.getRawValue();
    this.auth.updateProfile(fullName, department).subscribe({
      next: () => {
        this.savingProfile.set(false);
        this.snack.open('Profil mis à jour avec succès.', 'OK', { duration: 3000 });
      },
      error: (e) => {
        this.savingProfile.set(false);
        this.snack.open(e?.error?.message ?? 'Erreur lors de la mise à jour.', 'Fermer', { duration: 4000 });
      }
    });
  }

  changePassword() {
    if (this.pwdForm.invalid) return;
    this.savingPwd.set(true);
    const { currentPassword, newPassword } = this.pwdForm.getRawValue();
    this.auth.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.savingPwd.set(false);
        this.pwdForm.reset();
        this.snack.open('Mot de passe modifié avec succès.', 'OK', { duration: 3000 });
      },
      error: (e) => {
        this.savingPwd.set(false);
        this.snack.open(e?.error?.message ?? 'Erreur lors du changement.', 'Fermer', { duration: 4000 });
      }
    });
  }
}

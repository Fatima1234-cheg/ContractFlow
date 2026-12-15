import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatProgressSpinnerModule],
  template: `
    <div class="login-page">
      <div class="login-hero">
        <div class="hero-content">
          <div class="hero-badge">Contract Lifecycle Management</div>
          <h1>ContractFlow</h1>
          <p>Centralisez vos contrats, automatisez les validations, maîtrisez vos échéances et pilotez vos engagements en toute sérénité.</p>
          <div class="hero-features">
            <div><span class="material-icons-round">verified_user</span> Workflow d'approbation & traçabilité complète</div>
            <div><span class="material-icons-round">notifications_active</span> Alertes automatiques d'expiration (30/15/7j)</div>
            <div><span class="material-icons-round">analytics</span> Tableaux de bord décisionnels en temps réel</div>
          </div>
        </div>
      </div>

      <div class="login-form-pane">
        <div class="login-card">
          <div class="login-logo">
            <span class="material-icons-round">description</span>
            <span>ContractFlow</span>
          </div>
          <h2>Connexion à votre espace</h2>
          <p class="subtitle">Entrez vos identifiants professionnels pour accéder à la plateforme.</p>

          @if (error()) {
            <div class="error-banner">{{ error() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" class="form-stack">
            <mat-form-field appearance="outline">
              <mat-label>Adresse email</mat-label>
              <input matInput type="email" formControlName="email" placeholder="nom@entreprise.ma">
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Mot de passe</mat-label>
              <input matInput [type]="hidePwd() ? 'password' : 'text'" formControlName="password">
              <button type="button" mat-icon-button matSuffix (click)="hidePwd.set(!hidePwd())">
                <span class="material-icons-round">{{ hidePwd() ? 'visibility_off' : 'visibility' }}</span>
              </button>
            </mat-form-field>

            <button mat-flat-button class="cf-btn-primary submit-btn" type="submit" [disabled]="loading() || form.invalid">
              @if (loading()) {
                <mat-spinner diameter="20"></mat-spinner>
              } @else {
                <span>Se connecter</span>
              }
            </button>
          </form>

          <div class="demo-box">
            <div class="demo-title">Comptes de démonstration (mot de passe : <code>ContractFlow&#64;2026</code>)</div>
            <div class="demo-chips">
              <button type="button" (click)="fillDemo('admin@contractflow.ma')">Admin</button>
              <button type="button" (click)="fillDemo('manager@contractflow.ma')">Manager</button>
              <button type="button" (click)="fillDemo('fatima@contractflow.ma')">Gestionnaire</button>
              <button type="button" (click)="fillDemo('lecteur@contractflow.ma')">Lecteur</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .login-page {
      display: grid;
      grid-template-columns: 1.05fr 1fr;
      min-height: 100vh;
    }
    .login-hero {
      background: linear-gradient(145deg, #0f172a 0%, #1e1b4b 60%, #312e81 100%);
      color: #fff;
      padding: 60px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .hero-content { max-width: 480px; }
    .hero-badge {
      display: inline-block;
      padding: 6px 14px;
      border-radius: 999px;
      background: rgba(99, 102, 241, 0.25);
      border: 1px solid rgba(165, 180, 252, 0.3);
      color: #c7d2fe;
      font-size: 0.78rem;
      font-weight: 600;
      margin-bottom: 20px;
    }
    .hero-content h1 { font-size: 2.75rem; font-weight: 800; margin-bottom: 16px; }
    .hero-content p { color: #cbd5e1; font-size: 1.05rem; line-height: 1.6; margin-bottom: 32px; }
    .hero-features {
      display: flex;
      flex-direction: column;
      gap: 14px;
      div {
        display: flex;
        align-items: center;
        gap: 12px;
        color: #e2e8f0;
        font-size: 0.92rem;
        .material-icons-round { color: #818cf8; }
      }
    }
    .login-form-pane {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 40px 24px;
      background: #f8fafc;
    }
    .login-card {
      width: 100%;
      max-width: 430px;
      background: #fff;
      border: 1px solid var(--cf-border);
      border-radius: 16px;
      padding: 36px;
      box-shadow: 0 10px 25px rgba(15, 23, 42, 0.05);
    }
    .login-logo {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--cf-primary);
      font-weight: 800;
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 1.15rem;
      margin-bottom: 20px;
    }
    h2 { font-size: 1.45rem; font-weight: 700; margin-bottom: 6px; }
    .subtitle { color: var(--cf-text-muted); font-size: 0.88rem; margin-bottom: 24px; }
    .form-stack { display: flex; flex-direction: column; gap: 8px; }
    .submit-btn { height: 46px; font-size: 0.95rem; margin-top: 6px; }
    .error-banner {
      background: #fef2f2;
      color: #b91c1c;
      border: 1px solid #fecaca;
      border-radius: 8px;
      padding: 10px 14px;
      font-size: 0.85rem;
      margin-bottom: 16px;
    }
    .demo-box {
      margin-top: 24px;
      padding-top: 18px;
      border-top: 1px solid var(--cf-border);
    }
    .demo-title { font-size: 0.78rem; color: var(--cf-text-muted); margin-bottom: 10px; }
    .demo-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      button {
        border: 1px solid var(--cf-border);
        background: #f8fafc;
        border-radius: 8px;
        padding: 6px 12px;
        font-size: 0.78rem;
        font-weight: 600;
        color: var(--cf-text);
        cursor: pointer;
        &:hover { border-color: var(--cf-primary); color: var(--cf-primary); background: #eef2ff; }
      }
    }
    @media (max-width: 900px) {
      .login-page { grid-template-columns: 1fr; }
      .login-hero { display: none; }
    }
  `]
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly hidePwd = signal(true);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  fillDemo(email: string) {
    this.form.patchValue({ email, password: 'ContractFlow@2026' });
  }

  submit() {
    if (this.form.invalid) return;
    this.loading.set(true);
    this.error.set(null);
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.error?.message ?? 'Connexion impossible. Vérifiez vos identifiants.');
      }
    });
  }
}

import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatBadgeModule } from '@angular/material/badge';
import { MatDividerModule } from '@angular/material/divider';
import { AuthService } from '../core/services/auth.service';
import { ApiService } from '../core/services/api.service';
import { NotificationItem } from '../core/models/api.models';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    MatMenuModule,
    MatBadgeModule,
    MatDividerModule
  ],
  template: `
    <div class="cf-shell">
      <!-- Sidebar -->
      <aside class="cf-sidebar no-print" [class.open]="mobileNavOpen()">
        <div class="cf-brand">
          <div class="cf-logo">
            <span class="material-icons-round">description</span>
          </div>
          <div>
            <div class="cf-brand-title">ContractFlow</div>
            <div class="cf-brand-sub">CLM Platform</div>
          </div>
        </div>

        <nav class="cf-nav">
          <div class="cf-nav-label">Pilotage</div>
          <a routerLink="/dashboard" routerLinkActive="active" (click)="mobileNavOpen.set(false)">
            <span class="material-icons-round">space_dashboard</span>
            <span>Dashboard</span>
          </a>
          <a routerLink="/contracts" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: false }" (click)="mobileNavOpen.set(false)">
            <span class="material-icons-round">folder_copy</span>
            <span>Contrats</span>
          </a>
          @if (auth.hasRole('Admin', 'Manager')) {
            <a routerLink="/approvals" routerLinkActive="active" (click)="mobileNavOpen.set(false)">
              <span class="material-icons-round">fact_check</span>
              <span>Centre de validation</span>
            </a>
          }
          <a routerLink="/calendar" routerLinkActive="active" (click)="mobileNavOpen.set(false)">
            <span class="material-icons-round">calendar_month</span>
            <span>Calendrier & Échéances</span>
          </a>

          <div class="cf-nav-label">Référentiel & Gouvernance</div>
          <a routerLink="/third-parties" routerLinkActive="active" (click)="mobileNavOpen.set(false)">
            <span class="material-icons-round">business</span>
            <span>Tiers contractuels</span>
          </a>
          @if (auth.hasRole('Admin', 'Manager')) {
            <a routerLink="/admin" routerLinkActive="active" (click)="mobileNavOpen.set(false)">
              <span class="material-icons-round">admin_panel_settings</span>
              <span>{{ auth.hasRole('Admin') ? 'Administration & Audit' : 'Journal d’audit' }}</span>
            </a>
          }
        </nav>

        <div class="cf-sidebar-footer">
          <div class="cf-user-chip">
            <div class="cf-avatar">{{ initials() }}</div>
            <div class="cf-user-meta">
              <div class="name">{{ auth.user()?.fullName }}</div>
              <div class="role">{{ auth.user()?.role }}</div>
            </div>
          </div>
        </div>
      </aside>

      @if (mobileNavOpen()) {
        <div class="cf-backdrop" (click)="mobileNavOpen.set(false)"></div>
      }

      <!-- Main Area -->
      <div class="cf-main">
        <header class="cf-topbar no-print">
          <div class="cf-topbar-left">
            <button mat-icon-button class="mobile-menu-btn" (click)="mobileNavOpen.set(!mobileNavOpen())">
              <span class="material-icons-round">menu</span>
            </button>
            <span class="cf-breadcrumb">Gestion centralisée du cycle de vie contractuel</span>
          </div>

          <div class="cf-topbar-right">
            @if (auth.hasRole('Admin', 'Gestionnaire')) {
              <a mat-flat-button class="cf-btn-primary" routerLink="/contracts/new">
                <span class="material-icons-round" style="margin-right:6px;font-size:18px;">add</span>
                Nouveau contrat
              </a>
            }

            <!-- Notifications -->
            <button mat-icon-button [matMenuTriggerFor]="notifMenu" (click)="loadNotifications()" aria-label="Notifications">
              <span class="material-icons-round" [matBadge]="unreadCount() > 0 ? unreadCount() : null" matBadgeColor="warn" matBadgeSize="small">
                notifications
              </span>
            </button>
            <mat-menu #notifMenu="matMenu" class="cf-notif-menu">
              <div class="notif-header" (click)="$event.stopPropagation()">
                <span>Notifications ({{ unreadCount() }})</span>
                @if (unreadCount() > 0) {
                  <button mat-button color="primary" (click)="markAllRead()">Tout marquer lu</button>
                }
              </div>
              <mat-divider />
              @if (notifications().length === 0) {
                <div class="notif-empty">Aucune notification récente</div>
              } @else {
                <div class="notif-list">
                  @for (n of notifications().slice(0, 8); track n.id) {
                    <div class="notif-item" [class.unread]="!n.isRead" (click)="openNotification(n)">
                      <div class="notif-title">{{ n.title }}</div>
                      <div class="notif-msg">{{ n.message }}</div>
                      <div class="notif-date">{{ n.createdAt | date:'dd/MM/yyyy HH:mm' }}</div>
                    </div>
                  }
                </div>
              }
            </mat-menu>

            <!-- User Menu -->
            <button mat-button [matMenuTriggerFor]="userMenu" class="cf-profile-btn">
              <span class="cf-avatar sm">{{ initials() }}</span>
              <span class="cf-profile-name">{{ auth.user()?.fullName }}</span>
              <span class="material-icons-round">expand_more</span>
            </button>
            <mat-menu #userMenu="matMenu">
              <a mat-menu-item routerLink="/profile">
                <span class="material-icons-round" style="margin-right:8px;vertical-align:middle;">person</span>
                Mon profil & mot de passe
              </a>
              <mat-divider />
              <button mat-menu-item (click)="auth.logout()">
                <span class="material-icons-round" style="margin-right:8px;vertical-align:middle;color:#dc2626;">logout</span>
                Déconnexion
              </button>
            </mat-menu>
          </div>
        </header>

        <main class="cf-shell-content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: [`
    .cf-shell {
      display: flex;
      min-height: 100vh;
    }
    .cf-sidebar {
      width: 264px;
      background: var(--cf-sidebar-bg);
      color: var(--cf-sidebar-text);
      display: flex;
      flex-direction: column;
      padding: 20px 14px;
      position: sticky;
      top: 0;
      height: 100vh;
      z-index: 40;
      flex-shrink: 0;
    }
    .cf-brand {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 4px 10px 24px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      margin-bottom: 18px;
    }
    .cf-logo {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: linear-gradient(135deg, #4f46e5, #6366f1);
      color: #fff;
      display: grid;
      place-items: center;
    }
    .cf-brand-title {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-weight: 700;
      font-size: 1.1rem;
      color: #fff;
    }
    .cf-brand-sub {
      font-size: 0.72rem;
      color: #94a3b8;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .cf-nav {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 4px;
      overflow-y: auto;
    }
    .cf-nav-label {
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #64748b;
      font-weight: 600;
      padding: 14px 12px 6px;
    }
    .cf-nav a {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border-radius: 10px;
      color: #cbd5e1;
      text-decoration: none;
      font-size: 0.88rem;
      font-weight: 500;
      transition: all 0.15s ease;

      &:hover {
        background: rgba(255, 255, 255, 0.06);
        color: #fff;
      }

      &.active {
        background: var(--cf-primary);
        color: #fff;
        font-weight: 600;
        box-shadow: 0 4px 12px rgba(79, 70, 229, 0.35);
      }
    }
    .cf-sidebar-footer {
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      padding-top: 14px;
    }
    .cf-user-chip {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 8px;
    }
    .cf-avatar {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: #312e81;
      color: #e0e7ff;
      display: grid;
      place-items: center;
      font-weight: 700;
      font-size: 0.85rem;
      flex-shrink: 0;
      &.sm { width: 30px; height: 30px; font-size: 0.75rem; }
    }
    .cf-user-meta .name {
      color: #fff;
      font-size: 0.85rem;
      font-weight: 600;
    }
    .cf-user-meta .role {
      color: #94a3b8;
      font-size: 0.75rem;
    }
    .cf-main {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .cf-topbar {
      height: 64px;
      background: #fff;
      border-bottom: 1px solid var(--cf-border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 28px;
      position: sticky;
      top: 0;
      z-index: 30;
    }
    .cf-topbar-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .cf-breadcrumb {
      font-size: 0.85rem;
      color: var(--cf-text-muted);
      font-weight: 500;
    }
    .cf-topbar-right {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .cf-profile-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      border-radius: 999px;
    }
    .cf-profile-name {
      font-weight: 500;
      color: var(--cf-text);
      margin: 0 4px;
    }
    .cf-shell-content {
      padding: 28px;
      max-width: 1440px;
      width: 100%;
      margin: 0 auto;
    }
    .mobile-menu-btn { display: none; }
    .cf-backdrop { display: none; }

    .notif-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 16px;
      font-weight: 600;
      font-size: 0.85rem;
      min-width: 320px;
    }
    .notif-list { max-height: 360px; overflow-y: auto; }
    .notif-item {
      padding: 10px 16px;
      border-bottom: 1px solid #f1f5f9;
      cursor: pointer;
      &:hover { background: #f8fafc; }
      &.unread { background: #eef2ff; }
    }
    .notif-title { font-weight: 600; font-size: 0.82rem; color: var(--cf-text); }
    .notif-msg { font-size: 0.78rem; color: var(--cf-text-muted); margin-top: 2px; }
    .notif-date { font-size: 0.7rem; color: #94a3b8; margin-top: 4px; }
    .notif-empty { padding: 24px 16px; text-align: center; color: var(--cf-text-muted); font-size: 0.85rem; }

    @media (max-width: 960px) {
      .cf-sidebar {
        position: fixed;
        left: -280px;
        transition: left 0.2s ease;
        &.open { left: 0; }
      }
      .cf-backdrop {
        display: block;
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.45);
        z-index: 35;
      }
      .mobile-menu-btn { display: inline-flex; }
      .cf-breadcrumb, .cf-profile-name { display: none; }
      .cf-shell-content { padding: 16px; }
    }
  `]
})
export class ShellComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  readonly mobileNavOpen = signal(false);
  readonly notifications = signal<NotificationItem[]>([]);
  readonly unreadCount = computed(() => this.notifications().filter((n) => !n.isRead).length);
  readonly initials = computed(() => {
    const name = this.auth.user()?.fullName ?? 'CF';
    return name.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  });

  private pollTimer?: ReturnType<typeof setInterval>;

  ngOnInit() {
    this.loadNotifications();
    this.pollTimer = setInterval(() => this.loadNotifications(), 45000);
  }

  ngOnDestroy() {
    if (this.pollTimer) clearInterval(this.pollTimer);
  }

  loadNotifications() {
    this.api.getNotifications().subscribe({
      next: (list) => this.notifications.set(list),
      error: () => {}
    });
  }

  markAllRead() {
    this.api.markAllNotificationsRead().subscribe(() => {
      this.notifications.update((list) => list.map((n) => ({ ...n, isRead: true })));
    });
  }

  openNotification(n: NotificationItem) {
    if (!n.isRead) {
      this.api.markNotificationRead(n.id).subscribe(() => {
        this.notifications.update((list) => list.map((item) => item.id === n.id ? { ...item, isRead: true } : item));
      });
    }
    if (n.contractId) {
      this.router.navigate(['/contracts', n.contractId]);
    }
  }
}

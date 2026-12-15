import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards/auth.guard';
import { ShellComponent } from './layout/shell.component';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent)
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent)
      },
      {
        path: 'contracts',
        loadComponent: () => import('./features/contracts/contract-list.component').then((m) => m.ContractListComponent)
      },
      {
        path: 'contracts/new',
        canActivate: [roleGuard('Admin', 'Gestionnaire')],
        loadComponent: () => import('./features/contracts/contract-form.component').then((m) => m.ContractFormComponent)
      },
      {
        path: 'contracts/:id/edit',
        canActivate: [roleGuard('Admin', 'Gestionnaire')],
        loadComponent: () => import('./features/contracts/contract-form.component').then((m) => m.ContractFormComponent)
      },
      {
        path: 'contracts/:id/renew',
        canActivate: [roleGuard('Admin', 'Gestionnaire')],
        loadComponent: () => import('./features/contracts/contract-form.component').then((m) => m.ContractFormComponent)
      },
      {
        path: 'contracts/:id',
        loadComponent: () => import('./features/contracts/contract-detail.component').then((m) => m.ContractDetailComponent)
      },
      {
        path: 'approvals',
        canActivate: [roleGuard('Admin', 'Manager')],
        loadComponent: () => import('./features/approvals/approvals.component').then((m) => m.ApprovalsComponent)
      },
      {
        path: 'calendar',
        loadComponent: () => import('./features/calendar/calendar.component').then((m) => m.CalendarComponent)
      },
      {
        path: 'third-parties',
        loadComponent: () => import('./features/third-parties/third-parties.component').then((m) => m.ThirdPartiesComponent)
      },
      {
        path: 'admin',
        canActivate: [roleGuard('Admin', 'Manager')],
        loadComponent: () => import('./features/admin/admin.component').then((m) => m.AdminComponent)
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/auth/profile.component').then((m) => m.ProfileComponent)
      }
    ]
  },
  { path: '**', redirectTo: 'dashboard' }
];

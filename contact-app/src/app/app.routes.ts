import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: 'auth', loadComponent: () => import('./features/auth/auth-page.component').then(m => m.AuthPageComponent) },
  { path: 'signup-success', canActivate: [authGuard], loadComponent: () => import('./features/auth/signup-success.component').then(m => m.SignupSuccessComponent) },
  { path: 'home', canActivate: [authGuard], loadComponent: () => import('./features/home/home.component').then(m => m.HomeComponent) },
  { path: 'contacts', canActivate: [authGuard], loadComponent: () => import('./features/contacts/contacts.component').then(m => m.ContactsComponent) },
  { path: '', redirectTo: 'auth', pathMatch: 'full' },
  { path: '**', redirectTo: 'auth' }
];

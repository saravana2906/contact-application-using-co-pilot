import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../core/auth/auth.service';
import { ContactsApiService } from '../../core/services/contacts-api.service';

@Component({
  standalone: true,
  imports: [MatProgressSpinnerModule],
  template: `
    <section class="auth-page">
      <div class="auth-card">
        <h1>Contact Application</h1>
        <p>Securely manage your personal contacts</p>
        @if (loading) {
          <mat-spinner diameter="36" aria-label="Signing in"></mat-spinner>
        } @else {
          @if (error) { <div class="error" role="alert">{{ error }}</div> }
          <div class="auth-actions">
            <button class="primary" type="button" (click)="signIn()">Sign In</button>
            <button class="secondary" type="button" (click)="signIn()">Sign Up</button>
          </div>
          @if (error) { <button type="button" class="secondary" (click)="completeSignup()">Retry</button> }
        }
      </div>
    </section>
  `,
  styles: [`
    .auth-page{min-height:100vh;display:grid;place-items:center;padding:24px}
    .auth-card{width:min(420px,100%);text-align:center;padding:48px 32px;border-radius:16px;background:white;box-shadow:0 12px 32px rgba(27,39,79,.12)}
    h1{margin:0 0 12px;color:#1f2a44}.auth-card p{color:#667085;margin-bottom:28px}
    .auth-actions{display:flex;gap:12px;justify-content:center}.auth-actions button{min-width:120px}
  `]
})
export class AuthPageComponent {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ContactsApiService);
  private readonly router = inject(Router);
  loading = false;
  error = '';

  async ngOnInit(): Promise<void> {
    await this.auth.initialize();
    if (this.auth.hasValidAccessToken()) {
      await this.completeSignup();
    }
  }

  signIn(): void {
    this.loading = true;
    this.auth.login();
  }

  async completeSignup(): Promise<void> {
    if (!this.auth.hasValidAccessToken()) return;
    if (sessionStorage.getItem('signup-in-progress') === '1') return;
    sessionStorage.setItem('signup-in-progress', '1');
    this.loading = true;
    this.error = '';
    this.api.signup().subscribe({
      next: async () => {
        sessionStorage.removeItem('signup-in-progress');
        await this.router.navigate(['/signup-success']);
      },
      error: async err => {
        sessionStorage.removeItem('signup-in-progress');
        this.loading = false;
        if (err.status === 409) await this.router.navigate(['/home']);
        else if (err.status === 401) {
          this.auth.clear();
          this.error = 'Your session is no longer valid. Please sign in again.';
        } else {
          this.error = err.error?.error || 'Unable to complete signup. Please try again.';
        }
      }
    });
  }
}

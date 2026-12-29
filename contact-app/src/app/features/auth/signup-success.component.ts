import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page narrow">
      <div class="success-card">
        <div class="success-icon" aria-hidden="true">✓</div>
        <h1>Your account has been created successfully</h1>
        <a class="button primary" routerLink="/home">Continue to Home</a>
      </div>
    </section>
  `,
  styles: [`
    .success-card{text-align:center;padding:48px 24px}.success-icon{width:64px;height:64px;margin:0 auto 20px;border-radius:50%;display:grid;place-items:center;background:#dff5e6;color:#147a35;font-size:32px}
  `]
})
export class SignupSuccessComponent {}

import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="page">
      <div class="card home-card">
        <h1>Welcome, {{ givenName }} {{ familyName }}</h1>
        <dl>
          <div><dt>First name</dt><dd>{{ givenName || '-' }}</dd></div>
          <div><dt>Last name</dt><dd>{{ familyName || '-' }}</dd></div>
          <div><dt>Email</dt><dd>{{ email || '-' }}</dd></div>
          <div><dt>Phone number</dt><dd>{{ phone || '-' }}</dd></div>
          <div><dt>Roles</dt><dd>{{ roles.join(', ') || '-' }}</dd></div>
        </dl>
        <a class="button primary" routerLink="/contacts">Go to Contacts</a>
      </div>
    </section>
  `,
  styles: [`
    .home-card{max-width:720px;margin:auto}.home-card dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:24px 0}
    .home-card dl div{padding:16px;border:1px solid #e8ebf1;border-radius:10px}.home-card dt{font-size:.78rem;color:#667085;margin-bottom:6px}.home-card dd{margin:0;font-weight:600;word-break:break-word}
    @media(max-width:767px){.home-card dl{grid-template-columns:1fr}}
  `]
})
export class HomeComponent {
  private readonly auth = inject(AuthService);
  readonly claims = this.auth.getIdentityClaims();
  readonly givenName = String(this.claims['given_name'] || '');
  readonly familyName = String(this.claims['family_name'] || '');
  readonly email = String(this.claims['email'] || '');
  readonly phone = String(this.claims['phone_number'] || '');
  readonly roles = this.auth.getRoles();
}

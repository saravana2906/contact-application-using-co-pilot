import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { OAuthService, provideOAuthClient } from 'angular-oauth2-oidc';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly oauth = inject(OAuthService);
  private readonly router = inject(Router);
  private initialized = false;

  constructor() {
    this.oauth.configure({
      issuer: environment.issuer,
      clientId: environment.clientId,
      redirectUri: environment.redirectUri,
      responseType: 'code',
      scope: 'openid profile email',
      disablePKCE: false,
      clearHashAfterLogin: true,
      requireHttps: false,
      showDebugInformation: false
    });
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    await this.oauth.loadDiscoveryDocumentAndTryLogin();
    this.initialized = true;
  }

  login(): void {
    this.oauth.initCodeFlow();
  }

  logout(): void {
    this.oauth.revokeTokenAndLogout(
      { client_id: environment.clientId, post_logout_redirect_uri: environment.redirectUri },
      false
    );
  }

  hasValidAccessToken(): boolean {
    return this.oauth.hasValidAccessToken();
  }

  getAccessToken(): string | null {
    return this.oauth.getAccessToken();
  }

  getIdentityClaims(): Record<string, unknown> {
    return (this.oauth.getIdentityClaims() as Record<string, unknown>) || {};
  }

  getRoles(): string[] {
    const claims = this.oauth.getAccessToken() ? this.oauth.getAccessToken() : '';
    const payload = claims ? this.oauth.getAccessToken() : '';
    if (!payload) return [];
    const parts = payload.split('.');
    if (parts.length !== 3) return [];
    try {
      const decoded = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      const roles = decoded.resource_access?.[environment.clientId]?.roles;
      return Array.isArray(roles) ? roles : [];
    } catch {
      return [];
    }
  }

  clear(): void {
    this.oauth.logOut(false);
  }

  async routeAfterLogin(): Promise<void> {
    await this.router.navigate(['/auth']);
  }
}

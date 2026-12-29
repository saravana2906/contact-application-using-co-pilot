import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { environment } from '../../../environments/environment';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const snackBar = inject(MatSnackBar);
  const token = auth.getAccessToken();
  let outgoing = request;

  if (token && request.url.startsWith(environment.apiUrl)) {
    outgoing = request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }

  return next(outgoing).pipe(
    catchError(error => {
      if (error.status === 401) {
        auth.clear();
        router.navigate(['/auth']);
        snackBar.open('Your session is no longer valid. Please sign in again.', 'Close', { duration: 5000 });
      } else if (error.status === 403) {
        snackBar.open('You do not have permission to perform this action.', 'Close', { duration: 5000 });
      }
      return throwError(() => error);
    })
  );
};

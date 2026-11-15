import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { LAYOUT_SESSION } from '@core/auth/layout-session';
import { PreviewSession } from './preview';
import { PreviewRootComponent, previewRoutes } from './preview';

bootstrapApplication(PreviewRootComponent, { providers: [
  provideRouter(previewRoutes),
  { provide: LAYOUT_SESSION, useExisting: PreviewSession },
] })
  .catch((error: unknown) => { console.error('UI fixture bootstrap failed', error); });

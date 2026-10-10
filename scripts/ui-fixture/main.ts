import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { PreviewRootComponent, previewRoutes } from './preview';

bootstrapApplication(PreviewRootComponent, { providers: [provideRouter(previewRoutes)] })
  .catch((error: unknown) => { console.error('UI fixture bootstrap failed', error); });

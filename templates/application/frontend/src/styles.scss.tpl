@use '@angular/material' as mat;

@font-face {
  font-family: Roboto;
  font-style: normal;
  font-weight: 300;
  font-display: swap;
  src: url('../public/assets/fonts/Roboto-Light.ttf') format('truetype');
}
@font-face {
  font-family: Roboto;
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url('../public/assets/fonts/Roboto-Regular.ttf') format('truetype');
}
@font-face {
  font-family: Roboto;
  font-style: normal;
  font-weight: 500;
  font-display: swap;
  src: url('../public/assets/fonts/Roboto-Medium.ttf') format('truetype');
}
@font-face {
  font-family: Roboto;
  font-style: normal;
  font-weight: 700;
  font-display: swap;
  src: url('../public/assets/fonts/Roboto-Bold.ttf') format('truetype');
}
@font-face {
  font-family: 'Material Icons';
  font-style: normal;
  font-weight: 400;
  font-display: block;
  src: url('../public/assets/fonts/MaterialIcons-Regular.ttf') format('truetype');
}

:root {
  --app-primary: @@PRIMARY@@;
  --app-secondary: @@SECONDARY@@;
  --app-background: #f8fbff;
  --app-background-end: #f3f6fb;
  --app-text: #0f172a;
  --app-muted: #64748b;
  --app-border: #e2e8f0;
  --app-surface: #ffffff;
  --mat-sys-primary: var(--app-primary);
  --mat-sys-on-primary: #ffffff;
  @include mat.toolbar-overrides((
    container-background-color: var(--app-primary),
    container-text-color: #ffffff
  ));
  @include mat.list-overrides((
    list-item-focus-state-layer-color: var(--app-primary)
  ));
  @include mat.button-overrides((
    filled-container-shape: 999px,
    outlined-container-shape: 999px,
    protected-container-shape: 999px,
    text-container-shape: 999px
  ));
}

html, body { height: 100%; }
body {
  margin: 0;
  font-family: Roboto, "Helvetica Neue", sans-serif;
  color: var(--app-text);
  background: var(--app-background);
}
* { box-sizing: border-box; }
.material-icons {
  font-family: 'Material Icons';
  font-weight: normal;
  font-style: normal;
  font-size: 24px;
  line-height: 1;
  letter-spacing: normal;
  text-transform: none;
  display: inline-block;
  white-space: nowrap;
  word-wrap: normal;
  direction: ltr;
  font-feature-settings: 'liga';
  -webkit-font-smoothing: antialiased;
}
a { color: var(--app-primary); }
button:focus-visible, a:focus-visible {
  outline: 3px solid var(--app-secondary);
  outline-offset: 3px;
}
.page-card {
  margin: 16px;
  border-radius: 16px !important;
  box-shadow: 0 10px 30px rgb(15 23 42 / 6%) !important;
  overflow: hidden;
}
.page-card mat-card-header { padding-bottom: 16px; }
.page-card mat-card-content { padding: 0 20px 20px; }
.page-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 20px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 20px;
}
.detail-grid {
  display: grid;
  grid-template-columns: 1.05fr .95fr;
  gap: 20px;
}
.detail-section {
  padding: 16px;
  border: 1px solid var(--app-border);
  border-radius: 14px;
  background: linear-gradient(180deg, var(--app-background), var(--app-background-end));
}
.section-title { color: var(--app-primary); font-size: .95rem; font-weight: 700; }
.detail-summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 32px;
  margin: 0;
}
.detail-summary .summary-wide { grid-column: 1 / -1; }
.detail-summary dt { margin-bottom: 4px; color: var(--app-muted); font-size: .75rem; }
.detail-summary dd { margin: 0; font-size: .875rem; font-weight: 700; overflow-wrap: anywhere; }
.card-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 0 20px 20px; }
.card-actions:empty { display: none; }
mat-form-field { width: 100%; }
.access-description { grid-column: 1 / -1; margin: -4px 0 8px; color: var(--app-muted); font-size: .8125rem; }
.form-actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; padding: 8px 0; }
.status { padding: 16px; color: var(--app-muted); }
.form-error { color: #b91c1c; padding: 8px 0; }
.table-scroll { overflow-x: auto; }
.table-scroll table { width: 100%; }
.app-snackbar-success { @include mat.snack-bar-overrides((container-color: #166534, supporting-text-color: #fff, button-color: #fff)); }
.mat-mdc-snack-bar-container.app-snackbar-error {
  @include mat.snack-bar-overrides((container-color: #fef2f2, container-shape: 12px, supporting-text-color: #991b1b, button-color: #b91c1c));
  .mdc-snackbar__surface {
    border: 1px solid #fecaca;
    border-radius: 12px;
    box-shadow: 0 10px 25px -5px rgb(153 27 27 / 8%);
  }
}
@media (max-width: 1100px) { .detail-grid { grid-template-columns: 1fr; } }
@media (max-width: 600px) {
  .form-grid { grid-template-columns: 1fr; }
  .detail-summary { grid-template-columns: minmax(0, 1fr); }
  .card-actions { padding: 0 12px 12px; }
  .page-card { margin: 4px; }
  .page-card mat-card-content { padding: 0 12px 12px; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition: none !important; animation: none !important; }
}

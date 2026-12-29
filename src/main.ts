import { bootstrapApplication } from '@angular/platform-browser';
import { report, reportBlocked, reportOf } from '@core/errors/error-reports';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// Before the app starts, so that what its first page asks for is seen too.
document.addEventListener('securitypolicyviolation', (e) => {
  const blocked = reportBlocked(e);
  if (blocked) report(blocked);
});

bootstrapApplication(App, appConfig).catch((err) => {
  console.error(err);
  const found = reportOf(err);
  if (found) report(found);
});

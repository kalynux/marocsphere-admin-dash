import { ErrorHandler, Injectable } from '@angular/core';
import { report, reportOf } from './error-reports';

/** The app's last resort: what no page caught (promises included) goes to the console and to the team. */
@Injectable()
export class ReportingErrorHandler extends ErrorHandler {
  override handleError(error: unknown): void {
    super.handleError(error);
    const found = navigator.onLine ? reportOf(error) : null;
    if (found) report(found);
  }
}

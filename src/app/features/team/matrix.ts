import { PermissionRow } from '@core/models/admin';

/**
 * The request that gives a member exactly the `wanted` permissions: a grant for each one their
 * level lacks by default, a revocation for each default they should not have.
 */
export function matrixChanges(rows: PermissionRow[], wanted: ReadonlySet<string>): { grants: string[]; revocations: string[] } {
  const grants: string[] = [];
  const revocations: string[] = [];
  for (const row of rows) {
    const on = wanted.has(row.code);
    if (on && !row.byDefault) grants.push(row.code);
    if (!on && row.byDefault) revocations.push(row.code);
  }
  return { grants, revocations };
}

/** Whether a row's box may be switched: a default can always be taken away, a grant only up to its ceiling. */
export function switchable(row: PermissionRow): boolean {
  return row.byDefault || row.grantable || row.granted;
}

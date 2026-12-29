import { Directive, ElementRef, inject } from '@angular/core';

const ROLES: Record<string, string> = { TABLE: 'table', THEAD: 'rowgroup', TBODY: 'rowgroup', TR: 'row', TH: 'columnheader', TD: 'cell' };

/**
 * Says again what each part of a table is. On a phone the rows of a list are stacked items (the
 * class `table-stack`), and a browser that lays a table out as anything else stops announcing it as one.
 */
@Directive({ selector: 'table, thead, tbody, tr, th, td', host: { '[attr.role]': 'role' } })
export class TableRoles {
  protected readonly role = ROLES[inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName];
}

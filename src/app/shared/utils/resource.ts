/**
 * A resource's value, or `undefined` while it has none. Reading `value()` of a resource in its
 * error state THROWS (Angular's ResourceValueError): in an effect that stops everything after
 * it (the 404 status, for one), and in a template it breaks the render.
 */
export function valueOf<T>(resource: { hasValue(): boolean; value(): T }): T | undefined {
  return resource.hasValue() ? resource.value() : undefined;
}

/** Replaces exports of a module for a test and returns a function that puts them back. Works because src calls them as `module_1.fn()` at call time. */
export function stubExports<T extends object>(mod: T, overrides: Partial<Record<keyof T, unknown>>): () => void {
  const target = mod as Record<string, unknown>;
  const originals = Object.keys(overrides).map((k) => [k, target[k]] as const);
  Object.assign(target, overrides);
  return () => originals.forEach(([k, v]) => {
    target[k] = v;
  });
}

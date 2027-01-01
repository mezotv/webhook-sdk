export const matchesEvent = (
  patterns: ReadonlyArray<string>,
  type: string,
): boolean =>
  patterns.some(
    (pattern) =>
      pattern === "*" ||
      pattern === type ||
      (pattern.endsWith(".*") && type.startsWith(pattern.slice(0, -1))),
  );

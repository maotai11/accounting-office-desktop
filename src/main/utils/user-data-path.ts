import path from 'node:path';

export interface ResolveAppDataPathOptions {
  envDir?: string;
  fallbackDir: string;
}

export function resolveAppDataPath(
  relativePath: string,
  options: ResolveAppDataPathOptions
): string {
  const baseDir = options.envDir?.trim() || options.fallbackDir;
  return path.join(baseDir, relativePath);
}

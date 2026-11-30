/**
 * tsx loader shim: resolves extensionless relative imports the way tsx
 * does, then lets native strip-types handle the TypeScript. Fixes
 * ERR_MODULE_NOT_FOUND for './config' style imports under
 * node --experimental-strip-types.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

export async function resolve(specifier, context, next) {
  if (specifier.startsWith('./') || specifier.startsWith('../')) {
    try {
      return await next(specifier, context);
    } catch {
      const parentPath = fileURLToPath(context.parentURL);
      const base = new URL(specifier, pathToFileURL(parentPath)).pathname;
      for (const ext of ['.ts', '.mts', '/index.ts']) {
        if (existsSync(base + ext)) {
          return { url: pathToFileURL(base + ext).href, shortCircuit: true };
        }
      }
      throw new Error(`Cannot resolve ${specifier} from ${context.parentURL}`);
    }
  }
  return next(specifier, context);
}

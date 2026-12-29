import { readdir } from 'node:fs/promises';
import path, { join } from 'node:path';

/**
 * Options for directory scanning
 */
export interface ScanDirectoryOptions {
  /** File extensions to consider, including the leading dot. Defaults to `.js` and `.ts`. */
  extensions?: string[];
  /** Ignore patterns matched against local paths. Replaces the default test/spec/declaration patterns when provided. */
  ignorePatterns?: RegExp[];
  /** Logging verbosity level. Defaults to `info`. */
  logLevel?: 'info' | 'debug';
  /** Prefix for log messages */
  logPrefix?: string;
}

/**
 * Check the entry itself at every depth, before applying optional path filters.
 * @ensures result === name.startsWith('.')
 * @ensures !result || name.length > 0
 */
function isHiddenEntry(name: string): boolean {
  return name.startsWith('.');
}

/**
 * Default ignore patterns for directory scanning (optional, can be overridden).
 * These patterns match common files that should not be treated as command files.
 * System ignore patterns are always applied in addition to these defaults.
 */
export const DEFAULT_IGNORE_PATTERNS: readonly RegExp[] = [
  /\.(?:test|spec)\.[jt]s$/, // Test files
  /__(?:test|spec)__/, // Preserve legacy substring matches.
  /(?:^|[/\\])__(?:tests|specs)__(?:[/\\]|$)/, // Plural test directory names.
  /\.d\.ts$/, // TypeScript declaration files
];

/**
 * Recursively scans a directory for command files
 * @async
 * @param {string} dirPath - The directory path to scan
 * @param {ScanDirectoryOptions} options - Scanning configuration options
 * @returns {Promise<string[]>} Array of full paths to command files
 *
 * @description
 * Performs a recursive directory scan, filtering files based on:
 * - Ignore patterns (skips matching files/directories)
 * - File extensions (only includes matching files)
 * The scan is performed in parallel for better performance.
 */
export const scanDirectory = async (
  dirPath: string,
  commandDir: string,
  options: ScanDirectoryOptions = {},
): Promise<string[]> => {
  const {
    ignorePatterns = DEFAULT_IGNORE_PATTERNS,
    extensions = ['.js', '.ts'],
    logLevel = 'info',
    logPrefix = '',
  } = options;

  try {
    const entries = await readdir(dirPath, { withFileTypes: true });

    // First, filter out entries that match ignore patterns
    const entriesToProcess = entries.filter((entry) => {
      const fullPath = join(dirPath, entry.name);
      const localPath = fullPath.replace(commandDir, '');

      if (isHiddenEntry(entry.name)) {
        if (logLevel === 'debug') {
          console.debug(`${logPrefix}${localPath} - ignoring because it matches system ignore pattern`);
        }
        return false;
      }

      // search starts at zero and preserves lastIndex, including for global and sticky patterns.
      const matchingPattern = ignorePatterns.find((pattern) => localPath.search(pattern) !== -1);
      if (matchingPattern) {
        if (logLevel === 'debug') {
          console.debug(
            `${logPrefix}${localPath} - ignoring because it matches ignorePattern: ${matchingPattern.toString()}`,
          );
        }
        return false;
      }
      return true;
    });

    // Process all entries in parallel
    const entryResults = await Promise.all(
      entriesToProcess.map(async (entry) => {
        const fullPath = join(dirPath, entry.name);
        const localPath = fullPath.replace(commandDir, '');

        if (entry.isDirectory()) {
          if (logLevel === 'debug') {
            console.debug(`${logPrefix}${localPath} - directory, scanning for commands:`);
          }
          return scanDirectory(fullPath, commandDir, {
            ...options,
            logPrefix: `${logPrefix}  `,
          });
        }

        const extension = path.extname(fullPath);
        if (!extensions.includes(extension)) {
          if (logLevel === 'debug') {
            console.debug(
              `${logPrefix}${localPath} - ignoring as its extension, ${extension}, doesn't match required extension: ${extensions.join(
                ', ',
              )}`,
            );
          }
          return [];
        }

        if (logLevel === 'debug') {
          console.debug(`${logPrefix}${localPath} - possible command file`);
        }

        return [fullPath];
      }),
    );

    // Flatten the results
    return entryResults.flat();
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    throw new Error(
      `${logPrefix}Failed to scan directory ${dirPath}: ${errorMessage}. Ensure the directory exists and is accessible.`,
      { cause: error },
    );
  }
};

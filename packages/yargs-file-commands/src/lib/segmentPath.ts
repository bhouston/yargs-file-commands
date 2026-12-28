// Top-level regex patterns for performance
const LEADING_SLASHES_REGEX = /^[/\\\\]+/;
const PATH_SEPARATOR_REGEX = /[/\\\\]/;

/**
 * Converts a file path into an array of command segments
 * @param {string} fullPath - The path to segment. Callers strip any file extension first.
 * @param {string} baseDir - The base directory to make the path relative to
 * @returns {string[]} Array of segments representing the command hierarchy
 *
 * @ensures result.every(s => s.length > 0 && s !== 'command' && !s.includes('.'))
 * @description
 * This function processes a file path into command segments by:
 * 1. Making the path relative to the base directory
 * 2. Splitting on directory separators
 * 3. Splitting dotted command names
 * 4. Filtering out empty segments and 'command' keyword
 *
 * @example
 * segmentPath('/base/dir/hello/world.command', '/base/dir')
 * // Returns: ['hello', 'world']
 */
export const segmentPath = (fullPath: string, baseDir: string): string[] => {
  // Remove base directory and normalize slashes
  const relativePath = fullPath.replace(baseDir, '').replace(LEADING_SLASHES_REGEX, '');

  // Split into path segments and filename
  const allSegments = relativePath.split(PATH_SEPARATOR_REGEX);

  return allSegments
    .flatMap((segment) => segment.split('.'))
    .filter((segment) => segment !== '' && segment !== 'command');
};

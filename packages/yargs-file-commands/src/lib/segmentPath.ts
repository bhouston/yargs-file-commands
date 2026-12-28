/**
 * @ensures !result || segment.length > 0
 * @ensures !result || segment !== 'command'
 * @ensures result || segment === '' || segment === 'command'
 */
function isCommandSegment(segment: string): boolean {
  return segment !== '' && segment !== 'command';
}

// Top-level regex patterns for performance
const LEADING_SLASHES_REGEX = /^[/\\\\]+/;
const PATH_SEPARATOR_REGEX = /[/\\\\]/;

/**
 * Converts a file path into an array of command segments
 * @param {string} fullPath - The complete file system path to the command file
 * @param {string} baseDir - The base directory to make the path relative to
 * @returns {string[]} Array of segments representing the command hierarchy
 *
 * @description
 * This function processes a file path into command segments by:
 * 1. Making the path relative to the base directory
 * 2. Splitting on directory separators
 * 3. Splitting on dots, retaining the extension for the caller to remove
 * 4. Filtering out empty segments and 'command' keyword
 *
 * @example
 * segmentPath('/base/dir/hello/world.command.ts', '/base/dir')
 * // Returns: ['hello', 'world', 'ts']
 */
export const segmentPath = (fullPath: string, baseDir: string): string[] => {
  // Remove base directory and normalize slashes
  const relativePath = fullPath.replace(baseDir, '').replace(LEADING_SLASHES_REGEX, '');

  // Split into path segments and filename
  const allSegments = relativePath.split(PATH_SEPARATOR_REGEX);

  // Process all segments including filename
  // Split segments containing periods (this will split the extension from the filename)
  const processedSegments = allSegments
    .flatMap((segment) => segment.split('.'))
    // Filter out empty segments and 'command'
    .filter(isCommandSegment);

  return processedSegments;
};

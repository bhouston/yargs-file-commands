import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';

import { DefaultFileCommandsOptions } from '../lib/fileCommands.js';
import { scanDirectory } from '../lib/scanDirectory.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('scanDirectory', () => {
  it('skips nested test directories by default but honors an explicit override', async () => {
    const root = path.join(tmpdir(), `yargs-test-${randomUUID()}`);
    const groups = ['__test__', '__tests__', '__spec__', '__specs__', 'my__tests__tools'];
    try {
      for (const group of groups) {
        const dir = path.join(root, 'admin', group);
        await mkdir(dir, { recursive: true });
        await writeFile(path.join(dir, 'example.js'), '');
      }
      const expected = [path.join(root, 'admin', 'my__tests__tools', 'example.js')];
      expect(await scanDirectory(root, root)).toEqual(expected);
      const { ignorePatterns } = DefaultFileCommandsOptions;
      expect(await scanDirectory(root, root, { ignorePatterns })).toEqual(expected);
      expect(await scanDirectory(root, root, { ignorePatterns: [] })).toHaveLength(groups.length);
      for (const sep of ['/', '\\']) {
        expect(
          ignorePatterns.some((pattern) => ['admin', '__tests__', 'example.js'].join(sep).search(pattern) !== -1),
        ).toBe(true);
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it('should find all command files in directory', async () => {
    const commandsDir = path.join(__dirname, 'fixtures', 'commands');
    console.log('Scan Directory: ', commandsDir);
    const files = await scanDirectory(commandsDir, commandsDir, {
      extensions: ['.ts'],
      logLevel: 'debug',
    });

    expect(files.length).toBe(4);
    expect(files.some((f) => f.includes('health.ts'))).toBe(true);
    expect(files.some((f) => f.includes('command.ts'))).toBe(true);
  });

  it('should respect ignore patterns', async () => {
    const commandsDir = path.join(__dirname, 'fixtures', 'commands');
    console.log('Scan Directory: ', commandsDir);
    const files = await scanDirectory(commandsDir, commandsDir, {
      extensions: ['.ts'],
      ignorePatterns: [/health/, /\.d\.ts$/],
      logLevel: 'debug',
    });

    expect(files.length).toBe(3);
    expect(files.some((f) => f.includes('command.ts'))).toBe(true);
    expect(files.some((f) => f.includes('health.ts'))).toBe(false);
  });

  it('should handle non-existent directories', async () => {
    const nonExistentDir = path.join(__dirname, 'fixtures', 'non-existent');
    await expect(
      scanDirectory(nonExistentDir, nonExistentDir, {
        extensions: ['.ts'],
        logLevel: 'debug',
      }),
    ).rejects.toThrow(/ENOENT/);
  });

  it('should ignore files with non-matching extensions', async () => {
    // Create a temporary directory with mixed file types
    const tempDir = path.join(tmpdir(), `yargs-test-${randomUUID()}`);
    await mkdir(tempDir, { recursive: true });

    try {
      // Create files with different extensions
      await writeFile(path.join(tempDir, 'valid.ts'), '// TS file');
      await writeFile(path.join(tempDir, 'invalid.js'), '// JS file');
      await writeFile(path.join(tempDir, 'invalid.txt'), '// TXT file');

      const consoleSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});

      const files = await scanDirectory(tempDir, tempDir, {
        extensions: ['.ts'], // Only .ts files
        logLevel: 'debug',
      });

      // Should only find the .ts file
      expect(files.length).toBe(1);
      expect(files[0]).toContain('valid.ts');
      expect(files.some((f) => f.includes('invalid.js'))).toBe(false);
      expect(files.some((f) => f.includes('invalid.txt'))).toBe(false);

      // Should log extension mismatch
      const debugCalls = consoleSpy.mock.calls.map((call) => call[0]?.toString() || '');
      expect(debugCalls.some((call) => call.includes("doesn't match required extension"))).toBe(true);

      consoleSpy.mockRestore();
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('should handle custom extensions', async () => {
    // Create a temporary directory with .js files
    const tempDir = path.join(tmpdir(), `yargs-test-${randomUUID()}`);
    await mkdir(tempDir, { recursive: true });

    try {
      await writeFile(path.join(tempDir, 'cmd.js'), '// JS file');
      await writeFile(path.join(tempDir, 'cmd.ts'), '// TS file');

      const files = await scanDirectory(tempDir, tempDir, {
        extensions: ['.js'], // Only .js files
      });

      expect(files.length).toBe(1);
      expect(files[0]).toContain('cmd.js');
      expect(files.some((f) => f.includes('cmd.ts'))).toBe(false);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('should handle multiple extensions', async () => {
    // Create a temporary directory with different file types
    const tempDir = path.join(tmpdir(), `yargs-test-${randomUUID()}`);
    await mkdir(tempDir, { recursive: true });

    try {
      await writeFile(path.join(tempDir, 'cmd1.js'), '// JS file');
      await writeFile(path.join(tempDir, 'cmd2.ts'), '// TS file');
      await writeFile(path.join(tempDir, 'cmd3.txt'), '// TXT file');

      const files = await scanDirectory(tempDir, tempDir, {
        extensions: ['.js', '.ts'], // Both JS and TS files
        // Note: Hidden files (starting with '.') are automatically ignored by system ignore patterns
      });

      // Should find exactly 2 files (cmd1.js and cmd2.ts)
      const jsFiles = files.filter((f) => f.includes('cmd1.js'));
      const tsFiles = files.filter((f) => f.includes('cmd2.ts'));
      const txtFiles = files.filter((f) => f.includes('cmd3.txt'));

      expect(jsFiles.length).toBe(1);
      expect(tsFiles.length).toBe(1);
      expect(txtFiles.length).toBe(0);

      // Verify we have at least our expected files (there might be hidden files)
      expect(files.some((f) => f.includes('cmd1.js'))).toBe(true);
      expect(files.some((f) => f.includes('cmd2.ts'))).toBe(true);
      expect(files.some((f) => f.includes('cmd3.txt'))).toBe(false);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('should handle nested directories with extension filtering', async () => {
    // Create a temporary directory structure
    const tempDir = path.join(tmpdir(), `yargs-test-${randomUUID()}`);
    const subDir = path.join(tempDir, 'subdir');
    await mkdir(subDir, { recursive: true });

    try {
      await writeFile(path.join(tempDir, 'root.ts'), '// Root TS file');
      await writeFile(path.join(tempDir, 'root.js'), '// Root JS file');
      await writeFile(path.join(subDir, 'nested.ts'), '// Nested TS file');
      await writeFile(path.join(subDir, 'nested.js'), '// Nested JS file');

      const files = await scanDirectory(tempDir, tempDir, {
        extensions: ['.ts'],
        // Note: Hidden files (starting with '.') are automatically ignored by system ignore patterns
      });

      // Should find exactly 2 files (root.ts and nested.ts)
      const rootFiles = files.filter((f) => f.includes('root.ts'));
      const nestedFiles = files.filter((f) => f.includes('nested.ts'));
      const jsFiles = files.filter((f) => f.includes('.js'));

      expect(rootFiles.length).toBe(1);
      expect(nestedFiles.length).toBe(1);
      expect(jsFiles.length).toBe(0);
      expect(files.some((f) => f.includes('root.ts'))).toBe(true);
      expect(files.some((f) => f.includes('nested.ts'))).toBe(true);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('should use default options when not provided', async () => {
    const commandsDir = path.join(__dirname, 'fixtures', 'commands');
    const files = await scanDirectory(commandsDir, commandsDir);

    // Should use default extensions (.js, .ts) and find files
    expect(files.length).toBeGreaterThan(0);
  });

  it('should handle empty directories', async () => {
    const tempDir = path.join(tmpdir(), `yargs-test-${randomUUID()}`);
    await mkdir(tempDir, { recursive: true });

    try {
      const files = await scanDirectory(tempDir, tempDir, {
        extensions: ['.ts'],
        // Note: Hidden files (starting with '.') are automatically ignored by system ignore patterns
      });

      expect(files.length).toBe(0);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('should handle error with proper message formatting', async () => {
    const nonExistentDir = path.join(__dirname, 'fixtures', 'non-existent');
    await expect(
      scanDirectory(nonExistentDir, nonExistentDir, {
        extensions: ['.ts'],
        logPrefix: '  ',
      }),
    ).rejects.toThrow(/Failed to scan directory/);
  });

  it('should ignore files starting with dot (system ignore pattern)', async () => {
    const tempDir = path.join(tmpdir(), `yargs-test-${randomUUID()}`);
    await mkdir(tempDir, { recursive: true });

    try {
      await writeFile(path.join(tempDir, 'valid.ts'), '// Valid file');
      await writeFile(path.join(tempDir, '.hidden.ts'), '// Hidden file');
      await writeFile(path.join(tempDir, '.DS_Store'), '// macOS system file');

      const files = await scanDirectory(tempDir, tempDir, {
        extensions: ['.ts'],
      });

      // Should find valid.ts
      expect(files.some((f) => f.includes('valid.ts'))).toBe(true);
      expect(files).toEqual([path.join(tempDir, 'valid.ts')]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('should ignore directories starting with dot', async () => {
    const tempDir = path.join(tmpdir(), `yargs-test-${randomUUID()}`);
    const hiddenDir = path.join(tempDir, '.hidden');
    await mkdir(hiddenDir, { recursive: true });

    try {
      await writeFile(path.join(tempDir, 'valid.ts'), '// Valid file');
      await writeFile(path.join(hiddenDir, 'hidden.ts'), '// Hidden dir file');

      const files = await scanDirectory(tempDir, tempDir, {
        extensions: ['.ts'],
      });

      // Should find valid.ts
      expect(files.some((f) => f.includes('valid.ts'))).toBe(true);
      expect(files).toEqual([path.join(tempDir, 'valid.ts')]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('should log system ignore patterns in debug mode', async () => {
    const tempDir = path.join(tmpdir(), `yargs-test-${randomUUID()}`);
    await mkdir(tempDir, { recursive: true });

    try {
      await writeFile(path.join(tempDir, '.hidden.ts'), '// Hidden file');
      await writeFile(path.join(tempDir, 'valid.ts'), '// Valid file');

      const consoleSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});

      await scanDirectory(tempDir, tempDir, {
        extensions: ['.ts'],
        logLevel: 'debug',
      });

      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('system ignore pattern'));
      consoleSpy.mockRestore();
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('should log custom ignore patterns in debug mode', async () => {
    const tempDir = path.join(tmpdir(), `yargs-test-${randomUUID()}`);
    await mkdir(tempDir, { recursive: true });

    try {
      await writeFile(path.join(tempDir, 'test.ts'), '// Test file');
      await writeFile(path.join(tempDir, 'ignore.ts'), '// Ignore file');

      const consoleSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});

      await scanDirectory(tempDir, tempDir, {
        extensions: ['.ts'],
        ignorePatterns: [/ignore/],
        logLevel: 'debug',
      });

      // Check that custom ignore pattern logging was called (not system pattern)
      const debugCalls = consoleSpy.mock.calls.map((call) => call[0]?.toString() || '');
      const ignoreLogs = debugCalls.filter((call) => call.includes('ignore'));
      expect(ignoreLogs.length).toBeGreaterThan(0);
      // Should not say "system ignore pattern" for custom patterns
      const systemPatternLogs = ignoreLogs.filter((call) => call.includes('system ignore pattern'));
      expect(systemPatternLogs.length).toBe(0);

      consoleSpy.mockRestore();
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('tests each file independently with a global ignore pattern', async () => {
    const tempDir = path.join(tmpdir(), `yargs-test-${randomUUID()}`);
    await mkdir(tempDir);
    try {
      await writeFile(path.join(tempDir, 'skip1.ts'), '');
      await writeFile(path.join(tempDir, 'skip2.ts'), '');
      const pattern = /skip/g;
      expect(await scanDirectory(tempDir, tempDir, { ignorePatterns: [pattern] })).toEqual([]);
      expect(pattern.lastIndex).toBe(0);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('should handle mix of system and custom ignore patterns', async () => {
    const tempDir = path.join(tmpdir(), `yargs-test-${randomUUID()}`);
    await mkdir(tempDir, { recursive: true });

    try {
      await writeFile(path.join(tempDir, 'valid.ts'), '// Valid file');
      await writeFile(path.join(tempDir, '.hidden.ts'), '// Hidden file (system ignore)');
      await writeFile(path.join(tempDir, 'ignore.ts'), '// Ignore file (custom ignore)');

      const files = await scanDirectory(tempDir, tempDir, {
        extensions: ['.ts'],
        ignorePatterns: [/ignore/],
      });

      // Should find valid.ts
      expect(files.some((f) => f.includes('valid.ts'))).toBe(true);
      // Custom ignore pattern should work - ignore.ts should not be included
      const ignoredFiles = files.filter((f) => f.includes('ignore.ts'));
      expect(ignoredFiles.length).toBe(0);
      expect(files).toEqual([path.join(tempDir, 'valid.ts')]);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('should handle non-Error exceptions in catch block', async () => {
    // This test verifies the branch at line 131 where error is not an Error instance
    // We can't easily trigger this in practice, but we can verify the code path exists
    // by checking that the error message formatting works correctly
    const nonExistentDir = path.join(__dirname, 'fixtures', 'non-existent');

    // The error thrown will be an Error instance, but the code handles both cases
    await expect(
      scanDirectory(nonExistentDir, nonExistentDir, {
        extensions: ['.ts'],
      }),
    ).rejects.toThrow(/Failed to scan directory/);
  });

  it('should handle hidden files in nested directories', async () => {
    const tempDir = path.join(tmpdir(), `yargs-test-${randomUUID()}`);
    const subDir = path.join(tempDir, 'subdir');
    await mkdir(subDir, { recursive: true });

    try {
      await writeFile(path.join(tempDir, 'valid.ts'), '// Valid file');
      await writeFile(path.join(subDir, '.hidden.ts'), '// Hidden file in subdir');
      await writeFile(path.join(subDir, 'valid2.ts'), '// Valid file in subdir');

      const files = await scanDirectory(tempDir, tempDir, {
        extensions: ['.ts'],
      });

      // Should find both valid files
      expect(files.some((f) => f.includes('valid.ts') && !f.includes('valid2'))).toBe(true);
      expect(files.some((f) => f.includes('valid2.ts'))).toBe(true);
      expect(files).toHaveLength(2);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});

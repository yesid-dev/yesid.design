import { describe, expect, it } from 'vitest';
import { generateSurfaceTs } from '../generators/surface-ts.ts';
import type { TokenTree } from '../types.ts';

describe('generateSurfaceTs', () => {
  it('emits DARK_BACKGROUND from color.dark.background', () => {
    const tree: TokenTree = {
      color: {
        dark: {
          background: { $type: 'color', $value: '#141414' },
        },
      },
    };
    expect(generateSurfaceTs(tree)).toBe(
      "// GENERATED FROM packages/tokens/tokens.json - DO NOT EDIT BY HAND\nexport const DARK_BACKGROUND = '#141414' as const;\n",
    );
  });

  it('throws when color.dark.background is missing', () => {
    expect(() => generateSurfaceTs({ color: { dark: {} } })).toThrow(/color\.dark\.background/);
  });
});

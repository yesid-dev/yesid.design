import type { TokenTree } from '../types.ts';
import { isPrimitive } from '../parse.ts';

const HEADER = '// GENERATED FROM packages/tokens/tokens.json - DO NOT EDIT BY HAND\n';

export function generateSurfaceTs(tree: TokenTree): string {
  const color = tree.color as TokenTree | undefined;
  const dark = color?.dark as TokenTree | undefined;
  const background = dark?.background;
  if (!isPrimitive(background) || typeof background.$value !== 'string') {
    throw new Error('generateSurfaceTs: tokens.json must define color.dark.background');
  }
  return `${HEADER}export const DARK_BACKGROUND = '${background.$value}' as const;\n`;
}

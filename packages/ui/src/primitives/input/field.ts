export type FieldTextSize = 'small' | 'body';

export type AriaInvalidValue = boolean | 'true' | 'false' | 'grammar' | 'spelling' | null | undefined;

export function isFieldInvalid(invalid: boolean | undefined, ariaInvalid: AriaInvalidValue): boolean {
	return Boolean(invalid) || ariaInvalid === true || ariaInvalid === 'true';
}

export const FIELD_BASE_CLASSES =
	'w-full min-w-0 rounded-lg border border-[var(--input)] bg-[var(--card)] text-[var(--foreground)] transition-colors disabled:cursor-not-allowed disabled:opacity-50';

export const FIELD_INVALID_CLASS = 'border-[var(--destructive)]';

export function fieldTextClass(textSize: FieldTextSize): string {
	return textSize === 'body' ? 'font-sans text-body' : 'font-mono text-small';
}

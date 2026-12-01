/// <reference path="./inline-assets.d.ts" />
import interBlack from '../fonts/Inter-Black.ttf?inline';
import interMedium from '../fonts/Inter-Medium.ttf?inline';
import monoMedium from '../fonts/JetBrainsMono-Medium.ttf?inline';
import type { OgFont } from './og.js';

function decodeBase64(dataUrl: string): ArrayBuffer {
	const payload = dataUrl.slice(dataUrl.indexOf(',') + 1);
	if (typeof Buffer !== 'undefined') {
		const buffer = Buffer.from(payload, 'base64');
		return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
	}
	const binary = atob(payload);
	const out = new Uint8Array(binary.length);
	for (let index = 0; index < binary.length; index += 1) {
		out[index] = binary.charCodeAt(index);
	}
	return out.buffer;
}

function lazyFont(name: OgFont['name'], dataUrl: string, weight: OgFont['weight']): OgFont {
	let cached: ArrayBuffer | null = null;
	return {
		name,
		weight,
		style: 'normal',
		get data(): ArrayBuffer {
			if (!cached) cached = decodeBase64(dataUrl);
			return cached;
		},
	};
}

/**
 * The card fonts, inlined by Vite so request-time rendering needs no file lookup: bundlers don't
 * copy binary assets next to server code. Each font decodes lazily on first `data` access and is
 * cached for subsequent reads.
 */
export const ogFonts: readonly OgFont[] = [
	lazyFont('Inter', interMedium, 500),
	lazyFont('Inter', interBlack, 900),
	lazyFont('JetBrains Mono', monoMedium, 500),
];

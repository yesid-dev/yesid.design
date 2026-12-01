import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';

let splitTextRegistered = false;

/** Register SplitText synchronously, for actions that split text at mount. Idempotent. */
export function ensureSplitTextRegistered(): void {
	if (splitTextRegistered) return;
	gsap.registerPlugin(SplitText);
	splitTextRegistered = true;
}

export { gsap, SplitText };

/**
 * Experimental. Scroll and size observation shared by every scroll-driven effect on a page: one
 * listener per scroller, one animation frame for all of them, and every layout read before any write.
 */
export { cancelFrame, requestFrame, scrollFrame, type FrameTask, type ScrollSource } from './frame.js';
export { observeScrollReveal, type ScrollRevealOptions } from './reveal.js';
export { observeSize } from './size.js';

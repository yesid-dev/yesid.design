import type { SheetDetent } from './index.js';

export type { SheetDetent };

export interface SheetResizeStop<Id extends string = string> {
	readonly id: Id;
	readonly size: SheetDetent['size'];
	readonly label?: string;
}

export interface SheetResizeBounds {
	/** CSS length for the minimum sheet height. */
	readonly min: string;
	/** CSS length for the maximum sheet height. */
	readonly max: string;
}

export interface SheetResizeOptions<Id extends string = string> {
	readonly stops: () => readonly SheetResizeStop<Id>[];
	readonly detent: () => Id | undefined;
	readonly handleLabel: () => string;
	/** Whether resizing and height state are active. Defaults to true. */
	readonly enabled?: () => boolean;
	/** Whether a slow pointer release holds its exact height instead of snapping. */
	readonly freeHeight?: boolean;
	/** Stop id that leaves explicit height unset until the user resizes or changes stops. */
	readonly hugStop?: Id;
	/** Optional CSS min/max height bounds measured and cached outside pointer moves. */
	readonly bounds?: SheetResizeBounds;
	/** Fired when the user changes the active stop via drag, keyboard or handle tap. */
	readonly onChange: (id: Id) => void;
}

export interface SheetResizePanelOptions {
	/** Whether pointer drags and bounds observation are currently active. Defaults to true. */
	readonly active?: boolean;
	/** Host element whose size changes affect CSS height bounds. */
	readonly host?: Element | null;
	/** Dependency token whose changes invalidate cached CSS bounds. */
	readonly boundsKey?: unknown;
}

export interface SheetResizeHandleAttributes {
	readonly 'data-sheet-handle': '';
	readonly role: 'slider';
	readonly tabindex: 0;
	readonly 'aria-label': string;
	readonly 'aria-orientation': 'vertical';
	readonly 'aria-valuemin': number;
	readonly 'aria-valuemax': number;
	readonly 'aria-valuenow': number;
	readonly 'aria-valuetext': string | undefined;
	readonly onkeydown: (event: KeyboardEvent) => void;
	readonly onclick: () => void;
}

export declare class SheetResize<Id extends string = string> {
	constructor(options: SheetResizeOptions<Id>);
	readonly active: SheetResizeStop<Id> | undefined;
	readonly dragging: boolean;
	readonly hasCustomHeight: boolean;
	readonly height: string | undefined;
	readonly maxHeight: string | undefined;
	readonly handle: SheetResizeHandleAttributes;
	readonly panel: (
		node: HTMLElement,
		options?: SheetResizePanelOptions,
	) => {
		update(options?: SheetResizePanelOptions): void;
		destroy(): void;
	};
	/** Validates the configured stops and returns the resolved active stop id. */
	validateStop(): Id;
	/** Ends any live pointer drag and clears any custom free height. */
	reset(): void;
}

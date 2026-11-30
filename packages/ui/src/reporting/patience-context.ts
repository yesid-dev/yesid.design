import { getContext, setContext } from 'svelte';

export interface ReportPatienceController {
	registerPending(busy: boolean): (succeeded?: boolean) => void;
	registerRetry(retry: () => void): () => void;
}

const REPORT_PATIENCE_CONTEXT_KEY = Symbol('yesid.ui.reporting.patience');

export function setReportPatienceContext(controller: ReportPatienceController): void {
	setContext(REPORT_PATIENCE_CONTEXT_KEY, controller);
}

export function getReportPatienceContext(): ReportPatienceController | undefined {
	return getContext<ReportPatienceController | undefined>(REPORT_PATIENCE_CONTEXT_KEY);
}

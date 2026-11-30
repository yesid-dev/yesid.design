export { default as FactList } from './FactList.svelte';
export type { FactListProps } from './FactList.svelte';

export { default as FactRow } from './FactRow.svelte';
export type { FactRowFont, FactRowProps } from './FactRow.svelte';

export { default as CiteBlock, splitCitationParts } from './CiteBlock.svelte';
export type { CitationPart, CiteBlockProps } from './CiteBlock.svelte';

export { default as MethodCard } from './MethodCard.svelte';
export type {
	MethodCardField,
	MethodCardNote,
	MethodCardProps,
} from './MethodCard.svelte';

export { default as ReportAnswer } from './ReportAnswer.svelte';
export type {
	ReportAnswerEvidence,
	ReportAnswerProps,
} from './ReportAnswer.svelte';

export { default as ReportCard } from './ReportCard.svelte';
export type {
	ReportCardDisclosure,
	ReportCardEdge,
	ReportCardProps,
} from './ReportCard.svelte';

export { default as ReportActionGroup } from './ReportActionGroup.svelte';
export type {
	ReportActionGroupLabels,
	ReportActionGroupProps,
	ReportDownloadFile,
} from './ReportActionGroup.svelte';

export { default as ReportPending } from './ReportPending.svelte';
export type {
	ReportPendingLabels,
	ReportPendingProps,
} from './ReportPending.svelte';

export { default as ReportPatience } from './ReportPatience.svelte';
export type {
	ReportPatienceLabels,
	ReportPatienceProps,
	ReportPatienceStage,
} from './ReportPatience.svelte';

export { default as ReportSkeleton } from './ReportSkeleton.svelte';
export type {
	ReportSkeletonPreset,
	ReportSkeletonProps,
} from './ReportSkeleton.svelte';

export { default as AboutFigures } from './AboutFigures.svelte';
export type {
	AboutFiguresField,
	AboutFiguresLayout,
	AboutFiguresLink,
	AboutFiguresProps,
} from './AboutFigures.svelte';

export {
	ActionBar,
	ActionButton,
	AnswerLead,
	CopyButton,
	MetricDisplay,
	type ActionBarLayout,
	type ActionBarProps,
	type ActionButtonProps,
	type ActionButtonSize,
	type ActionButtonTone,
	type AnswerLeadProps,
	type CopyButtonProps,
	type CopyButtonResult,
	type MetricDisplayProps,
	type StampProps,
} from '../brand/index.js';

export {
	DataTable,
	ShowMore,
	type DataTableAlign,
	type DataTableColumn,
	type DataTableProps,
	type DataTableResponsive,
	type ShowMoreLabels,
	type ShowMoreProps,
} from '../table/index.js';

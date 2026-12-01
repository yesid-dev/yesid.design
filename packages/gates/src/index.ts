// @yesid/gates: brand quality gates as pure, parameterized engines.

export {
	walk,
	walkFiltered,
	collectTextFiles,
	type FileSnapshot,
	type CollectTextFilesOptions,
} from './engines/walk.js';
export { blankComments, numbered } from './engines/comments.js';
export {
	styleRegressionViolations,
	uiConsolidationViolations,
	LEGACY_CHEVRON_PATH_PATTERN,
	ADHOC_DIALOG_ROLE_PATTERN,
	UI_CONSOLIDATION_FORBIDDEN,
	type ConsolidationCheckConfig,
	type ForbiddenPattern,
	type StyleRegressionConfig,
	type UiConsolidationConfig,
	type ForbiddenHit,
} from './engines/styleRegressions.js';
export {
	brandHexViolations,
	buildBrandHexPattern,
	type BrandHexConfig,
	type BrandHexResult,
} from './engines/brandHex.js';
export {
	datavizViolations,
	buildFillPatterns,
	DEFAULT_AFFORDANCE_TOKENS,
	DEFAULT_ALLOW_MARKERS,
	type DatavizDoctrineConfig,
} from './engines/datavizDoctrine.js';
export {
	leaf,
	makeHexAccessor,
	luminance,
	ratio,
	runContrastPairs,
	runIdentities,
	type Mode,
	type ContrastPair,
	type PairResult,
	type TokenIdentity,
} from './engines/contrastPairs.js';
export {
	tvOnlyInUiViolations,
	type TvOnlyInUiConfig,
	type TvGateResult,
} from './engines/tvOnlyInUi.js';
export {
	sitemapCoverage,
	ogCoverage,
	type CoverageDiffInput,
	type CoverageDiff,
	type OgCoverageInput,
	type OgCoverage,
} from './engines/seoCoverage.js';

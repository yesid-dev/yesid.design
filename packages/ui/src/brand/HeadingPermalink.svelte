<!--
  A heading's permalink: a "#" that shows when its heading is hovered or the link is focused.
  Its name is "{label}: {heading text}": aria-labelledby reads the label span, then the target. The
  span is `hidden`, so only the direct reference reads it, and the label never repeats when the link
  sits inside its target.
-->
<script lang="ts" module>
	export interface HeadingPermalinkProps {
		/** The id of the heading it links to. That element's text completes the accessible name. */
		target: string;
		/** The localized start of the accessible name, such as "Link to this section". */
		label: string;
	}
</script>

<script lang="ts">
	let { target, label }: HeadingPermalinkProps = $props();
	const uid = $props.id();
	const labelId = `${uid}-label`;
</script>

<a class="heading-anchor" data-slot="heading-permalink" href="#{target}" aria-labelledby="{labelId} {target}"
	><span aria-hidden="true">#</span><span id={labelId} hidden>{label}:</span></a
>

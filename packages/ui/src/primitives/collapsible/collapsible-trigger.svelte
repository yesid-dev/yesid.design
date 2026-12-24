<script lang="ts">
	import { Collapsible as CollapsiblePrimitive } from 'bits-ui';

	let { ref = $bindable(null), ...restProps }: CollapsiblePrimitive.TriggerProps = $props();
</script>

<!-- A `child` keeps its own data-slot, so its component's styles still apply; `data-collapsible-trigger`
     (from bits-ui) marks the trigger either way. -->
<CollapsiblePrimitive.Trigger
	bind:ref
	{...restProps.child ? {} : { 'data-slot': 'collapsible-trigger' }}
	{...restProps}
/>

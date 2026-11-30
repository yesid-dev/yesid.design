<script lang="ts">
	import { Popover } from '../index.js';
</script>

<Popover label="Metric breakdown">
	{#snippet trigger({ props })}
		<button {...props} type="button">Inspect metric</button>
	{/snippet}
	<p>Measured over 14 complete days.</p>
</Popover>

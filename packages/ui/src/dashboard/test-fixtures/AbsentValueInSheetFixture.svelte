<script lang="ts">
	import * as Sheet from '../../primitives/sheet/index.js';
	import AbsentValue from '../AbsentValue.svelte';

	let { modal = true }: { modal?: boolean } = $props();
	let open = $state(true);
</script>

<Sheet.Root bind:open>
	<Sheet.Content {modal} closeLabel="Close sheet">
		<Sheet.Header>
			<Sheet.Title>Metric detail</Sheet.Title>
			<Sheet.Description>Inspect missing reading details.</Sheet.Description>
		</Sheet.Header>
		<Sheet.Body>
			<AbsentValue
				label="LBL_NONE"
				explanation="LBL_REASON"
				variant="compact"
				disclosure={true}
			/>
		</Sheet.Body>
	</Sheet.Content>
</Sheet.Root>

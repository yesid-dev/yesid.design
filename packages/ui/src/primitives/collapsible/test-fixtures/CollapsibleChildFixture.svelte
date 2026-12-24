<script lang="ts">
	import { Button } from '../../button/index.js';
	import * as Collapsible from '../index.js';
</script>

<Collapsible.Root>
	<Collapsible.Trigger>
		{#snippet child({ props })}<Button {...props}>Details</Button>{/snippet}
	</Collapsible.Trigger>
	<Collapsible.Content>Body</Collapsible.Content>
</Collapsible.Root>

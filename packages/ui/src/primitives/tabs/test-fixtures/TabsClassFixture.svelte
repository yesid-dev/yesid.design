<script lang="ts">
	import { Tabs, TabsList, TabsTrigger, type TabsListVariant } from '../index.js';

	let { variant = 'default' }: { variant?: TabsListVariant } = $props();
</script>

<Tabs value="summary">
	<TabsList {variant}><TabsTrigger value="summary">Summary</TabsTrigger></TabsList>
</Tabs>

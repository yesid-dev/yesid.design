import Root from './tabs.svelte';
import Content from './tabs-content.svelte';
import List, { type TabsListProps, type TabsListVariant } from './tabs-list.svelte';
import Trigger from './tabs-trigger.svelte';

export {
	Root,
	Content,
	List,
	Trigger,
	type TabsListProps,
	type TabsListVariant,
	//
	Root as Tabs,
	Content as TabsContent,
	List as TabsList,
	Trigger as TabsTrigger,
};

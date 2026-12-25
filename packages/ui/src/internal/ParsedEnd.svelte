<!--
  The last child of a component that must not show itself partly parsed. The parser can stop anywhere
  while the HTML streams, and what arrives later would move what is already painted.

  The parent's `data-until-parsed` names what stays invisible until this marker is parsed:
  - "self": the parent;
  - "parts": the elements inside it with `data-until-parsed-part`;
  - "rest": its children after the one with `data-until-parsed-part`.

  Nothing waits longer than 3s, so a response cut inside the component still shows what arrived.
-->
<script lang="ts"></script>

<span data-parsed-end hidden></span>

<style>
	/* step-end, because an interpolated `visibility` counts as visible at any progress above 0. */
	@media screen {
		:global([data-until-parsed='self']:not(:has(> [data-parsed-end]))),
		:global([data-until-parsed='parts']:not(:has(> [data-parsed-end])) [data-until-parsed-part]),
		:global([data-until-parsed='rest']:not(:has(> [data-parsed-end])) > [data-until-parsed-part] ~ *) {
			animation: until-parsed 3s step-end;
		}
	}
	@keyframes -global-until-parsed {
		from { visibility: hidden; }
	}
</style>

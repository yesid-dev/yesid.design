<!-- Original four yesid.dev construction artworks (4ac6a931). Caller owns the ground. -->
<script lang="ts" module>
 export interface ConstructionPropsProps {
  /** Original warm spotlight treatment; plain artwork by default. */
  lighting?: boolean;
  /** Spread the group along the caller-owned ground. */
  layout?: 'original' | 'spread' | 'around-fixture';
  /** Bind to unfold a caller-owned background from a stable, pre-ground anchor. */
  progress?: number;
  /** Include an unlit fixture in the moving group. */
  floodlight?: boolean;
  /** Footer-top marker. Reveal immediately after it enters 5% of the viewport. */
  revealAt?: Element;
  /** Active scroll viewport; omit for the window. */
  revealRoot?: Element;
 }
</script>
<script lang="ts">
 import { untrack } from 'svelte';
 import { observeScrollReveal } from '@yesid/motion/utils/scroll';
 import ConstructionFloodlight from './ConstructionFloodlight.svelte';
 let { lighting = false, layout = 'original', progress = $bindable(1), floodlight = false, revealAt, revealRoot }: ConstructionPropsProps = $props();
 const uid = $props.id();
 let enhanced = $state(false);
 $effect(() => {
  const marker = revealAt;
  const root = revealRoot;
  if (!marker) { enhanced = false; progress = 1; return; }
  enhanced = true;
  return untrack(() => observeScrollReveal({
   target: marker,
   root,
   onUpdate(reducedMotion) {
    const height = root?.clientHeight ?? document.documentElement.clientHeight;
    if (height <= 0) { progress = 0; return; }
    const top = root?.getBoundingClientRect().top ?? 0;
    const edge = marker.getBoundingClientRect().top - top;
    const value = Math.max(0, Math.min(1, (height * .95 - edge) / (height * .25)));
    const next = reducedMotion ? (value > 0 ? 1 : 0) : value;
    if (next === 0 || next === 1 || Math.abs(next - progress) > 0.001) progress = next;
   },
  }));
 });
</script>

{#snippet light(name: string, width: number, height: number)}
 <!-- The warm spotlight from below the ground: the artwork, masked to its own shape, multiplied by an
      accent tone that falls off away from the bottom centre. No lighting filter to rasterize. -->
 {#if lighting}
  <defs>
   <radialGradient id={uid + '-' + name + '-light'} cx={width / 2} cy={height} r={Math.hypot(width / 2, height)} gradientUnits="userSpaceOnUse">
    <stop offset="0" style="stop-color: color-mix(in srgb, var(--accent) 55%, rgb(199 199 199))" />
    <stop offset="0.9" style="stop-color: color-mix(in srgb, var(--accent) 45%, rgb(172 172 172))" />
    <stop offset="1" style="stop-color: color-mix(in srgb, var(--accent) 40%, rgb(149 149 149))" />
   </radialGradient>
   <mask id={uid + '-' + name + '-light-mask'} maskUnits="userSpaceOnUse" x="0" y="0" {width} {height} style="mask-type: alpha">
    <use href={'#' + uid + '-' + name + '-art'} />
   </mask>
  </defs>
  <rect data-construction-light {width} {height} fill={'url(#' + uid + '-' + name + '-light)'} mask={'url(#' + uid + '-' + name + '-light-mask)'} style="mix-blend-mode: multiply" />
 {/if}
{/snippet}

<div class="construction-props" class:spread={layout === 'spread'} class:around={layout === 'around-fixture'} style="--construction-progress:{progress}" data-progress={progress} data-state={enhanced ? (progress >= 1 ? 'visible' : progress <= 0 ? 'hidden' : 'revealing') : 'static'} data-slot="construction-props" aria-hidden="true">
 <div class="floor">
  <div class="prop balise" data-construction-prop="balise">
   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 96" fill="none" focusable="false">
    <g id={lighting ? uid + '-balise-art' : undefined}>
  <!-- Montreal TRV-7 balise conique: 5 stacked cylinders, each only slightly
       narrower than the one below (near-columnar, subtle step), a white reflective
       stripe at the top of each, on a black weighted rubber foot. -->
  <!-- Flat cap -->
  <path d="M19 11 Q19 8.5 21.5 8.5 L42.5 8.5 Q45 8.5 45 11 Z" fill="#E07800"/>
  <!-- Stacked cylinder segments (bottom widest, ~0.5u narrower each step up) -->
  <rect x="19" y="11" width="26" height="14" fill="#E07800"/>
  <rect x="18.5" y="25" width="27" height="14" fill="#E07800"/>
  <rect x="18" y="39" width="28" height="14" fill="#E07800"/>
  <rect x="17.5" y="53" width="29" height="14" fill="#E07800"/>
  <rect x="17" y="67" width="30" height="14" fill="#E07800"/>
  <!-- Straight base skirt -->
  <rect x="17" y="81" width="30" height="8" fill="#E07800"/>
  <!-- White reflective stripe at the top of each segment -->
  <rect x="19" y="11" width="26" height="5" fill="#f4f4f4"/>
  <rect x="19" y="15" width="26" height="1" fill="#cfcfcf"/>
  <rect x="18.5" y="25" width="27" height="5" fill="#f4f4f4"/>
  <rect x="18.5" y="29" width="27" height="1" fill="#cfcfcf"/>
  <rect x="18" y="39" width="28" height="5" fill="#f4f4f4"/>
  <rect x="18" y="43" width="28" height="1" fill="#cfcfcf"/>
  <rect x="17.5" y="53" width="29" height="5" fill="#f4f4f4"/>
  <rect x="17.5" y="57" width="29" height="1" fill="#cfcfcf"/>
  <rect x="17" y="67" width="30" height="5" fill="#f4f4f4"/>
  <rect x="17" y="71" width="30" height="1" fill="#cfcfcf"/>
  <!-- Right-side shading for cylinder roundness -->
  <path d="M32 11 L45 11 L45 25 L45.5 25 L45.5 39 L46 39 L46 53 L46.5 53 L46.5 67 L47 67 L47 89 L32 89 Z" fill="#000000" opacity="0.09"/>
  <!-- Black weighted rubber foot: flat, wide pad -->
  <rect x="9" y="89" width="46" height="7" rx="1.5" fill="#222222"/>
  <rect x="10" y="89.5" width="44" height="2" rx="1" fill="#333333"/>
</g>
    {@render light('balise', 64, 96)}
   </svg>
  </div>
  <div class="prop helmet" data-construction-prop="helmet">
   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 65 44" fill="none" focusable="false">
    <g id={lighting ? uid + '-helmet-art' : undefined}>
  <!-- Construction Helmet -->
  <path d="M5,42 Q5,10 32,6 Q60,10 60,42 Z" fill="#FFB627"/>
  <path d="M15,38 Q15,18 32,14 Q42,16 45,30" fill="none" stroke="#FFD060" stroke-width="1.5" opacity="0.5"/>
  <path d="M0,40 Q0,42 3,44 L62,44 Q65,42 65,40 L60,38 L5,38 Z" fill="#E6A020"/>
  <path d="M8,42 L57,42 L55,44 L10,44 Z" fill="#CC8800" opacity="0.4"/>
  <path d="M32,6 L32,38" stroke="#E6A020" stroke-width="2" opacity="0.6"/>
</g>
    {@render light('helmet', 65, 44)}
   </svg>
  </div>
  <div class="prop sign" data-construction-prop="sign">
   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 70" fill="none" focusable="false">
    <g id={lighting ? uid + '-sign-art' : undefined}>
  <!-- Railroad Crossing Warning Sign -->
  <!-- Sign head -->
  <svg x="1" y="0" width="48" height="48" viewBox="0 0 631 640">
    <rect x="38" y="320.893" width="393" height="393" rx="10" transform="rotate(-45 38 320.893)" fill="#FFE01B"/>
    <rect x="54.0711" y="320.701" width="370" height="370" rx="5" transform="rotate(-45 54.0711 320.701)" stroke="black" stroke-width="10"/>
    <rect x="297" y="160" width="38" height="322" fill="black"/>
    <rect x="152" y="283" width="328" height="26" fill="black"/>
    <rect x="152" y="333" width="328" height="26" fill="black"/>
    <rect x="401" y="264" width="33" height="19" fill="black"/>
    <rect x="401" y="359" width="33" height="19" fill="black"/>
    <rect x="352" y="264" width="33" height="19" fill="black"/>
    <rect x="352" y="359" width="33" height="19" fill="black"/>
    <rect x="248" y="264" width="33" height="19" fill="black"/>
    <rect x="248" y="359" width="33" height="19" fill="black"/>
    <rect x="199" y="359" width="33" height="19" fill="black"/>
    <rect x="199" y="264" width="33" height="19" fill="black"/>
    <rect x="409" y="309" width="17" height="24" fill="black"/>
    <rect x="360" y="309" width="17" height="24" fill="black"/>
    <rect x="255" y="309" width="17" height="24" fill="black"/>
    <rect x="207" y="309" width="17" height="24" fill="black"/>
  </svg>
  <!-- Post -->
  <line x1="25" y1="46" x2="25" y2="68" stroke="#555" stroke-width="3.5" stroke-linecap="round"/>
  <!-- Base plate -->
  <rect x="17" y="66" width="16" height="4" rx="1" fill="#444"/>
</g>
    {@render light('sign', 50, 70)}
   </svg>
  </div>
  <div class="prop barricade" data-construction-prop="barricade">
   <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 75" fill="none" focusable="false">
    <g id={lighting ? uid + '-barricade-art' : undefined}>
  <!-- Warning Barricade: yellow & black diagonal stripes -->
  <rect x="0" y="18" width="130" height="14" rx="2" fill="#FFB627"/>
  <defs>
    <clipPath id={uid + '-barricade-clip'}>
      <rect x="0" y="18" width="130" height="14" rx="2"/>
    </clipPath>
  </defs>
  <g clip-path={'url(#' + uid + '-barricade-clip)'}>
    <line x1="-2" y1="32" x2="12" y2="18" stroke="#111" stroke-width="6"/>
    <line x1="12" y1="32" x2="26" y2="18" stroke="#111" stroke-width="6"/>
    <line x1="26" y1="32" x2="40" y2="18" stroke="#111" stroke-width="6"/>
    <line x1="40" y1="32" x2="54" y2="18" stroke="#111" stroke-width="6"/>
    <line x1="54" y1="32" x2="68" y2="18" stroke="#111" stroke-width="6"/>
    <line x1="68" y1="32" x2="82" y2="18" stroke="#111" stroke-width="6"/>
    <line x1="82" y1="32" x2="96" y2="18" stroke="#111" stroke-width="6"/>
    <line x1="96" y1="32" x2="110" y2="18" stroke="#111" stroke-width="6"/>
    <line x1="110" y1="32" x2="124" y2="18" stroke="#111" stroke-width="6"/>
    <line x1="124" y1="32" x2="138" y2="18" stroke="#111" stroke-width="6"/>
  </g>
  <rect x="0" y="16" width="130" height="3" rx="1" fill="#E6A020"/>
  <line x1="18" y1="32" x2="8" y2="73" stroke="#555" stroke-width="4" stroke-linecap="round"/>
  <line x1="18" y1="32" x2="28" y2="73" stroke="#555" stroke-width="4" stroke-linecap="round"/>
  <line x1="112" y1="32" x2="102" y2="73" stroke="#555" stroke-width="4" stroke-linecap="round"/>
  <line x1="112" y1="32" x2="122" y2="73" stroke="#555" stroke-width="4" stroke-linecap="round"/>
  <line x1="12" y1="54" x2="24" y2="54" stroke="#444" stroke-width="2"/>
  <line x1="106" y1="54" x2="118" y2="54" stroke="#444" stroke-width="2"/>
  <rect x="5" y="71" width="8" height="4" rx="1" fill="#444"/>
  <rect x="25" y="71" width="8" height="4" rx="1" fill="#444"/>
  <rect x="99" y="71" width="8" height="4" rx="1" fill="#444"/>
  <rect x="119" y="71" width="8" height="4" rx="1" fill="#444"/>
</g>
    {@render light('barricade', 130, 75)}
   </svg>
  </div>





  {#if floodlight}<div class="fixture" data-construction-fixture><ConstructionFloodlight /></div>{/if}
 </div>
</div>

<style>
 /* --construction-scale sizes the artwork for a shorter ground; the caller sets both together. */
 .construction-props, .floor { display: contents; pointer-events: none; }
 .prop { position: absolute; bottom: 0; pointer-events: none; z-index: calc(var(--z-content) + 2); line-height: 0; overflow: clip; }
 .prop > svg, .fixture :global(svg) { display: block; width: 100%; height: auto; transform-box: border-box; transform: translateY(calc((1 - var(--construction-progress, 1)) * 100%)); }
 [data-state='hidden'] .prop > svg, [data-state='hidden'] .fixture :global(svg) { opacity: 0; }
 .sign { left: 10%; width: calc(167px * var(--construction-scale, 1)); }
 .helmet { left: 22%; width: calc(60px * var(--construction-scale, 1)); }
 .barricade { left: 30%; width: calc(200px * var(--construction-scale, 1)); }
 .balise { left: 45%; width: calc(156px * var(--construction-scale, 1)); }
 @media (max-width: 767px) {
  .sign { left: calc(50% - 50px); width: calc(64px * var(--construction-scale, 1)); }
  .helmet { left: calc(50% + 24px); width: calc(28px * var(--construction-scale, 1)); }
  .barricade { left: calc(50% + 50px); width: calc(80px * var(--construction-scale, 1)); }
  .balise { left: calc(50% - 98px); width: calc(60px * var(--construction-scale, 1)); }
 }
 .fixture { position: absolute; bottom: 0; left: 62%; width: calc(64px * var(--construction-scale, 1)); overflow: clip; line-height: 0; pointer-events: none; }
 .spread .floor { position: absolute; inset-inline: clamp(16px, 4vw, 64px) var(--construction-end-inset, clamp(16px, 4vw, 64px)); bottom: 0; display: flex; align-items: flex-end; justify-content: space-evenly; gap: clamp(6px, 1.6vw, 24px); }
 .spread .prop, .spread .fixture { position: relative; left: auto; bottom: auto; flex: 0 1 auto; min-width: 0; }
 .spread .sign { order: 0; } .spread .helmet { order: 1; } .spread .barricade { order: 2; } .spread .balise { order: 3; } .spread .fixture { order: 4; }
 /* One even row around a centred 40px fixture gap; balise and sign are 16px wider than helmet and barricade, hence the wider end inset. Below a 304px-wide container the artwork shrinks to fit and the gaps close. */
 @media (max-width: 767px) {
  .around .floor { position: absolute; inset-inline: 8px calc(8px + 16px * var(--construction-scale, 1)); bottom: 0; display: flex; align-items: flex-end; justify-content: space-evenly; }
  .around .floor::after { content: ''; flex: none; width: 40px; order: 2; }
  .around .prop { position: relative; left: auto; bottom: auto; flex: 0 1 auto; min-width: 0; }
  .around .sign { order: 1; } .around .helmet { order: 3; } .around .barricade { order: 4; }
 }
 @media (max-width: 767px) { .fixture { width: calc(40px * var(--construction-scale, 1)); } }
 @media (prefers-reduced-motion: reduce) { .prop > svg, .fixture :global(svg) { transform: none; } }
</style>

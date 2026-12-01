# yesid.design
Shared UI, tokens and motion packages that every yesid product builds from.

## Language

**Language signpost**:
The brand language link with one board per supported locale. The system draws and cycles English,
French and Spanish in that order, then other locales in their supplied order. Products choose
which languages they support, their default and their copy.
_Avoid_: product language order

**Section**:
A collapsible content card on a detail page, with a heading and a body. Only the heading button toggles it.
An optional summary keeps the finding, period and caveat visible when the body is open or closed.
_Avoid_: card (on detail pages), panel, disclosure

**Expand-all control**:
The single page action that opens every content section, or collapses them all when any is open. Pages with at least two content sections start expanded, except chosen optional sections opted into `firstVisitClosed` (owner answer 5A, 13 November 2026); a valid saved bulk choice overrides that opt-in; after Collapse all the control turns orange, and the visitor's bulk choice is remembered across the site and visits. Individual toggles affect only that view. The TOC and independent panels keep their own state.
_Avoid_: quiet mode, per-section preference, Remember/Forget actions

**Filter group**:
A collapsible group of filters in a listing rail. Not touched by the expand-all control.
_Avoid_: section

**Section jump**:
Navigation to a content section at the shared reading line, opening that section and its
enclosing sections while preserving every other section's state.
_Avoid_: TOC scroll helper

**Navigation lifecycle**:
The shared coordination of page navigation, menu closure, language-switch intent, focus and
interrupted scrolling.
_Avoid_: header router

**Station tabs**:
The shared signage look for tab controls and navigation links. Selection, navigation, strip
geometry, scrolling and swipe handling belong to the caller.
_Avoid_: shared tab router

**Pointer effect**:
A visual response available to a hover-capable fine pointer, including a secondary mouse on a
touch device. Its motion tier also determines whether reduced motion permits it.
_Avoid_: desktop-only effect

**Touch-only feedback**:
Press feedback for a touch-capable device without a hover-capable fine pointer. Devices with
such a pointer use the same press baseline as desktops.
_Avoid_: mobile animation

**Release rehearsal**:
Verification of one exact prerelease in a product's own adoption change, through its own checks and affected real callers, before stable promotion. The same change becomes the consumer adoption once it points at the stable release. Required when API reports or migration notes change.
_Avoid_: Gallery acceptance, throwaway rehearsal branch

**Consumer adoption**:
A product's reviewed integration of one exact stable release; it may begin as that release's rehearsal. Publication, adoption and deployed acceptance each need their own evidence.
_Avoid_: automatic sync, merging a prerelease

**Register**: The amount of expression a page or region spends: expressive, reading or task.
Light and dark are a separate axis. An undeclared page is reading. A page's type sets its default
register; see **Page type**.

**Product family**: The product-wide visual register (`"marketing"` or `"app"`) set on `SiteRoot`
via `family` and cascaded through Svelte context (`provideProductFamily`, `productFamily`) to
descendant frames and chrome (`PageSections`, `DetailFrame`, `ListingFrame`, `ReadingFrame`,
`ArticleHeader`, `SiteFooter`) and synced to `<html data-family>` for chrome font token defaults.
Explicit per-component props always win over the inherited family.
_Avoid_: theme, global mode

**Page type**: What a page is for, one of editorial, listing, marketing, contact, dashboard or
task (D20). A separate axis from **Register**: the type sets the default register, and a page or
region may still declare another.
_Avoid_: page template, layout, register (for the type)

**Editorial page**: An entry of a collection, such as a yesid.dev case study or blog article.
Every editorial page in every product shares one design. Default register: reading.
_Avoid_: detail page (for the type), article page (for case studies)

**Listing page**: A page that lists a collection, such as projects or the blog. Every listing
page in every product shares one design, the owner's listing design. Default register: reading.
_Avoid_: index page, archive

**Marketing page**: Home, services (with their detail pages) or About: a canvas for unique
layouts, built only from yesid.design components; never overrides their styles. Free composition,
not free styling: each surface uses the component and option that fits it, static or interactive.
Default register: expressive, within the doctrine; a long-text region may declare reading.
_Avoid_: landing page, expressive page (for the type)

**Contact page**: The page for getting in touch, its own type and the same in every product and
domain. Default register: task.
_Avoid_: contact form (for the page)

**Dashboard**: A product's live map and data views, such as Transit's, with its own patterns and
the shared brand pieces. Editorial reading rules do not apply. Default register: task.
_Avoid_: data page (for the type), app shell

**Task page**: A page for finishing a short action, such as yesid.login's sign-in and account
screens (assumed, owner to confirm). Default register: task.
_Avoid_: form page, flow

**Signature**: An expressive element approved by the owner by name, with its job and conditions.

**Evidence**: Anything a reader takes as measured fact, including a number, status, date or lamp.
It needs a source, subject and time.

**Demonstration**: Simulated content shown on purpose, labelled beside the figures it explains.

**Product brand**: The house wordmark, a divider and the product name, as in "yesid. | Login",
shown by `ProductBrand` in a product's header and footer. The product owns the name and links.
_Avoid_: brand cluster (Transit's local component name)

**Rail title**: A section's heading set rotated on the side rail outside the centred content,
sticky while its section scrolls and horizontal below 1024px, drawn by `RailTitle` (D23).
_Avoid_: edge label, vertical title (for a page title, which stays horizontal)

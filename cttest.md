# cttest.md

## Approach

I used **stencil-utils** (`utils.api.product.getById`) to fetch full product option data for each product card rendered on category/listing pages. Only options of type `Swatch` are extracted and rendered as interactive, circular colour swatches beneath the product price — giving shoppers a quick visual preview of available colour variants without leaving the category page.

### Key design decisions

| Decision | Rationale |
|---|---|
| **Staggered AJAX requests** | Each product card fetches its swatches 80 ms apart to avoid triggering BigCommerce's API rate limiter (HTTP 429). |
| **Partial template (`ct-color-swatches.html`)** | `utils.api.product.getById` renders a Handlebars partial server-side, so only swatch HTML is returned — not the full product page — keeping payloads tiny. |
| **Graceful degradation** | If a product has no Swatch options, or the request fails, the `Loading colors…` placeholder is silently removed so no broken UI is left behind. |
| **Re-init after faceted search** | `initColorSwatches()` is called again inside the `FacetedSearch` callback so swatches populate correctly after filters or sort-by are applied (which re-render the product listing via AJAX). |
| **Accessible swatches** | Each swatch has `role="button"`, `tabindex="0"`, `aria-label`, and keyboard handlers (`Enter` / `Space`) so keyboard-only and screen-reader users can navigate colours. |
| **Active state & image swap** | Clicking a swatch rings it with a black outline and attempts to update the card's main image to the selected variant image via a second `getById` call. |

---

## Files Modified / Created

### Modified
- `templates/components/products/card.html`
  - Added `<div class="ct-swatches-container" data-ct-swatch-target="{{id}}">` placeholder below the price block. This is the injection target for dynamically fetched swatches.

- `assets/js/theme/category.js`
  - Added `import utils from '@bigcommerce/stencil-utils'`
  - Added `initColorSwatches()` — iterates all `[data-ct-swatch-target]` elements on the page and calls `fetchAndRenderSwatches()` for each, staggered by 80 ms.
  - Added `fetchAndRenderSwatches(productId, container)` — calls `utils.api.product.getById` with the `products/ct-color-swatches` template and injects rendered HTML.
  - Added `bindSwatchClicks(container, productId)` — attaches click & keyboard events; marks the selected swatch `is-active`.
  - Added `updateCardImage(productId, optionValueId)` — swaps the card's `<img>` src to the variant image when a swatch is clicked.
  - Modified `initFacetedSearch()` callback to call `initColorSwatches()` again after the product listing is re-rendered.

- `assets/scss/theme.scss`
  - Added `@import "theme/ct-swatches"` at the end of the file.

### Created (New)
- `templates/components/products/ct-color-swatches.html`
  - Handlebars partial template used as the `template` argument for `utils.api.product.getById`. Iterates `options`, filters for type `Swatch`, and renders colour circles with inline `background-color` / `background-image` styles.

- `assets/scss/theme/ct-swatches.scss`
  - Styles for `.ct-swatches-container`, `.ct-swatch` (circular, hover scale, active ring, tooltip), and `.ct-swatches-loading`.

---

## How to Test

1. Navigate to `/shop-all/` (or any category page).
2. Swatches should appear beneath the price of each product that has colour variants.
3. Click a swatch to see it highlight with a black ring.
4. Verify the card image updates to reflect the selected colour variant.
5. Use `Tab` / `Enter` / `Space` to verify keyboard accessibility.

---

## Store Preview Code

Preview Code: **[insert your store preview code here]**

> **Note:** The preview code is generated in the BigCommerce control panel under
> **Storefront → My Themes → [Active Theme] → Preview**
> Copy the code from there and replace the placeholder above before submission.

import { hooks } from '@bigcommerce/stencil-utils';
import utils from '@bigcommerce/stencil-utils';
import CatalogPage from './catalog';
import compareProducts from './global/compare-products';
import FacetedSearch from './common/faceted-search';
import { createTranslationDictionary } from './common/utils/translations-utils';

// ============================================================
// CT Color Swatches — Category Page Integration
// Coalition Technologies Test — Nisha Chendke
//
// Approach:
//   Uses stencil-utils (utils.api.product.getById) to fetch
//   full product option data for each product card on the
//   category listing page. Only "Swatch" type options are
//   rendered as clickable color circles beneath the product
//   price. Requests are batched with a small delay to avoid
//   rate-limiting (429 errors).
// ============================================================

export default class Category extends CatalogPage {
    constructor(context) {
        super(context);
        this.validationDictionary = createTranslationDictionary(context);
    }

    setLiveRegionAttributes($element, roleType, ariaLiveStatus) {
        $element.attr({
            role: roleType,
            'aria-live': ariaLiveStatus,
        });
    }

    makeShopByPriceFilterAccessible() {
        if (!$('[data-shop-by-price]').length) return;

        if ($('.navList-action').hasClass('is-active')) {
            $('a.navList-action.is-active').trigger('focus');
        }

        $('a.navList-action').on('click', () => this.setLiveRegionAttributes($('span.price-filter-message'), 'status', 'assertive'));
    }

    onReady() {
        this.arrangeFocusOnSortBy();

        $('[data-button-type="add-cart"]').on('click', (e) => this.setLiveRegionAttributes($(e.currentTarget).next(), 'status', 'polite'));

        this.makeShopByPriceFilterAccessible();

        compareProducts(this.context);

        this.initFacetedSearch();

        if (!$('#facetedSearch').length) {
            this.onSortBySubmit = this.onSortBySubmit.bind(this);
            hooks.on('sortBy-submitted', this.onSortBySubmit);

            // Refresh range view when shop-by-price enabled
            const urlParams = new URLSearchParams(window.location.search);

            if (urlParams.has('search_query')) {
                $('.reset-filters').show();
            }

            $('input[name="price_min"]').attr('value', urlParams.get('price_min'));
            $('input[name="price_max"]').attr('value', urlParams.get('price_max'));
        }

        $('a.reset-btn').on('click', () => this.setLiveRegionAttributes($('span.reset-message'), 'status', 'polite'));

        this.ariaNotifyNoProducts();

        // CT: Load color swatches for all product cards on the page
        this.initColorSwatches();
    }

    ariaNotifyNoProducts() {
        const $noProductsMessage = $('[data-no-products-notification]');
        if ($noProductsMessage.length) {
            $noProductsMessage.trigger('focus');
        }
    }

    // ------------------------------------------------------------------
    // CT Color Swatches
    // ------------------------------------------------------------------

    /**
     * Find all product cards on the listing page and fetch their swatch
     * options via stencil-utils. Requests are staggered by BATCH_DELAY ms
     * to avoid hammering the API and triggering rate limits.
     */
    initColorSwatches() {
        const BATCH_DELAY = 80; // ms between each product request
        const swatchContainers = document.querySelectorAll('[data-ct-swatch-target]');

        swatchContainers.forEach((container, index) => {
            const productId = container.getAttribute('data-ct-swatch-target');
            if (!productId) return;

            setTimeout(() => {
                this.fetchAndRenderSwatches(productId, container);
            }, index * BATCH_DELAY);
        });
    }

    /**
     * Fetch a single product's options via utils.api.product.getById,
     * extract Swatch type options, and render them into the container.
     *
     * @param {string|number} productId
     * @param {HTMLElement}   container  - the .ct-swatches-container element
     */
    fetchAndRenderSwatches(productId, container) {
        utils.api.product.getById(
            productId,
            { template: 'products/ct-color-swatches' },
            (err, response) => {
                if (err || !response) {
                    // Silently clear the loading indicator on error
                    container.innerHTML = '';
                    return;
                }

                // response is rendered HTML from the partial template
                const html = response.trim();
                if (html) {
                    container.innerHTML = html;
                    this.bindSwatchClicks(container, productId);
                } else {
                    // No swatches for this product — clear loader
                    container.innerHTML = '';
                }
            },
        );
    }

    /**
     * Bind click & keyboard events on rendered swatch elements.
     * Clicking a swatch:
     *   1. Marks it active (visual ring).
     *   2. Attempts to swap the card image to the variant image if available.
     *
     * @param {HTMLElement}   container
     * @param {string|number} productId
     */
    bindSwatchClicks(container, productId) {
        const swatches = container.querySelectorAll('.ct-swatch');

        swatches.forEach((swatch) => {
            const handleSelect = () => {
                // Toggle active state
                swatches.forEach((s) => s.classList.remove('is-active'));
                swatch.classList.add('is-active');

                // Attempt to update card image with variant image
                const variantId = swatch.getAttribute('data-swatch-value');
                this.updateCardImage(productId, variantId);
            };

            swatch.addEventListener('click', handleSelect);
            swatch.addEventListener('keydown', (e) => {
                // Accessible keyboard activation (Enter / Space)
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelect();
                }
            });
        });
    }

    /**
     * Update the card's main image when a swatch is selected.
     * Fetches variant data and swaps the <img> src if a variant image exists.
     *
     * @param {string|number} productId
     * @param {string|number} optionValueId - the selected swatch option value id
     */
    updateCardImage(productId, optionValueId) {
        // Find the card article element using the data-entity-id attribute
        const card = document.querySelector(`article[data-entity-id="${productId}"]`);
        if (!card) return;

        const imgEl = card.querySelector('.card-image');
        if (!imgEl) return;

        // Use the product.getById endpoint with option selections to get variant data
        utils.api.product.getById(
            productId,
            {
                template: 'products/ct-color-swatches',
                params: {
                    selected_option: optionValueId,
                },
            },
            (err, response, data) => {
                if (err || !data) return;

                // If response data contains a variant image, swap it in
                const variantImageUrl = data && data.data && data.data.main_image && data.data.main_image.data;
                if (variantImageUrl) {
                    const newSrc = variantImageUrl.replace('{:size}', '500x659');
                    imgEl.src = newSrc;
                    imgEl.srcset = '';
                }
            },
        );
    }

    initFacetedSearch() {
        const {
            price_min_evaluation: onMinPriceError,
            price_max_evaluation: onMaxPriceError,
            price_min_not_entered: minPriceNotEntered,
            price_max_not_entered: maxPriceNotEntered,
            price_invalid_value: onInvalidPrice,
        } = this.validationDictionary;
        const $productListingContainer = $('#product-listing-container');
        const $facetedSearchContainer = $('#faceted-search-container');
        const productsPerPage = this.context.categoryProductsPerPage;
        const requestOptions = {
            config: {
                category: {
                    products: {
                        limit: productsPerPage,
                    },
                },
            },
            template: {
                productListing: 'category/product-listing',
                sidebar: 'category/sidebar',
            },
            showMore: 'category/show-more',
        };

        this.facetedSearch = new FacetedSearch(requestOptions, (content) => {
            $productListingContainer.html(content.productListing);
            $facetedSearchContainer.html(content.sidebar);

            $('body').triggerHandler('compareReset');

            $('html, body').animate({
                scrollTop: 0,
            }, 100);

            // CT: Re-initialise swatches after faceted search updates the listing
            this.initColorSwatches();
        }, {
            validationErrorMessages: {
                onMinPriceError,
                onMaxPriceError,
                minPriceNotEntered,
                maxPriceNotEntered,
                onInvalidPrice,
            },
        });
    }
}

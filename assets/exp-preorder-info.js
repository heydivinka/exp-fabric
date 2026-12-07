import { morph } from '@theme/morph';
import { StandardEvents } from '@shopify/events';

/**
 * Syncs the pre-order / shipping status banner on variant selection changes.
 */
class ExpPreorderInfo extends HTMLElement {
  /** @type {AbortController | null} */
  #abortController = null;

  connectedCallback() {
    this.#abortController = new AbortController();
    const closestSection = this.closest('.shopify-section, dialog');
    closestSection?.addEventListener(StandardEvents.productSelect, this.#handleProductSelect, {
      signal: this.#abortController.signal,
    });
  }

  disconnectedCallback() {
    this.#abortController?.abort();
    this.#abortController = null;
  }

  /** @param {any} event */
  #handleProductSelect = (event) => {
    if (!(event.target instanceof Element) || event.target.closest('product-card')) return;

    event.promise
      ?.then(({ detail }) => {
        if (!detail?.html) return;
        const { html, newProduct, productId } = detail;

        if (newProduct) {
          this.dataset.productId = String(newProduct.id);
        } else if (productId && String(productId) !== String(this.dataset.productId)) {
          return;
        }

        const nextInfo = html.querySelector(`exp-preorder-info[data-block-id="${this.dataset.blockId}"]`);
        if (!nextInfo) return;

        morph(this, nextInfo, { childrenOnly: true });

        if (nextInfo.hasAttribute('hidden')) {
          this.setAttribute('hidden', '');
        } else {
          this.removeAttribute('hidden');
        }

        if (nextInfo.dataset.preorderStatus) {
          this.dataset.preorderStatus = nextInfo.dataset.preorderStatus;
        }
      })
      .catch((error) => {
        if (error?.name !== 'AbortError') {
          console.warn('[exp-preorder-info] Variant update rejected:', error);
        }
      });
  };
}

if (!customElements.get('exp-preorder-info')) {
  customElements.define('exp-preorder-info', ExpPreorderInfo);
}

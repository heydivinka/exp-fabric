/**
 * Pairs Well With Section Controller
 * Handles inline variant changes (price, availability, image, pre-order button/property sync)
 * and mobile carousel navigation/dots.
 */
class ExpPairsWellWith extends HTMLElement {
  /** @type {AbortController | null} */
  #abortController = null;

  connectedCallback() {
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;

    this.addEventListener('change', this.#handleVariantChange, { signal });
    this.#initMobileCarousel(signal);
  }

  disconnectedCallback() {
    this.#abortController?.abort();
    this.#abortController = null;
  }

  /** @param {Event} event */
  #handleVariantChange = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement) || !target.classList.contains('exp-pww-card__variant-select')) {
      return;
    }

    const card = target.closest('.exp-pww-card');
    if (!card) return;

    const selectedOption = target.options[target.selectedIndex];
    if (!selectedOption) return;

    const variantId = selectedOption.value;
    const isAvailable = selectedOption.dataset.available === 'true';
    const price = selectedOption.dataset.price || '';
    const comparePrice = selectedOption.dataset.comparePrice || '';
    const hasCompare = selectedOption.dataset.hasCompare === 'true';
    const imageSrc = selectedOption.dataset.imageSrc || '';

    const variantInput = card.querySelector('input[ref="variantId"]');
    if (variantInput instanceof HTMLInputElement) {
      variantInput.value = variantId;
      variantInput.disabled = !isAvailable;
    }

    const preorderInput = card.querySelector('input[name="properties[Pre-order]"]');
    if (preorderInput instanceof HTMLInputElement) {
      preorderInput.disabled = !isAvailable;
    }

    const addToCartContainer = card.querySelector('add-to-cart-component');
    if (addToCartContainer && imageSrc) {
      addToCartContainer.setAttribute('data-product-variant-media', imageSrc);
    }

    const primaryImg = card.querySelector('.exp-pww-card__img--primary');
    if (primaryImg instanceof HTMLImageElement && imageSrc) {
      primaryImg.src = imageSrc;
      primaryImg.removeAttribute('srcset');
    }

    const priceCurrent = card.querySelector('.exp-pww-card__price-current');
    if (priceCurrent) {
      priceCurrent.textContent = price;
    }

    const priceCompare = card.querySelector('.exp-pww-card__price-compare');
    if (priceCompare) {
      if (hasCompare && comparePrice) {
        priceCompare.textContent = comparePrice;
        priceCompare.removeAttribute('hidden');
      } else {
        priceCompare.textContent = '';
        priceCompare.setAttribute('hidden', '');
      }
    }

    const submitBtn = card.querySelector('button[ref="addToCartButton"]');
    const atcWrap = card.querySelector('.exp-pww-card__atc');
    const btnLabel = card.querySelector('.exp-pww-card__btn-label');
    if (submitBtn instanceof HTMLButtonElement) {
      submitBtn.disabled = !isAvailable;
      if (btnLabel) {
        const labelSource = atcWrap instanceof HTMLElement ? atcWrap : submitBtn;
        const activeLabel =
          card.getAttribute('data-is-preorder') === 'true'
            ? labelSource.dataset.preorderLabel || 'Pre-order Now'
            : labelSource.dataset.regularLabel || 'Add to cart';
        btnLabel.textContent = isAvailable ? activeLabel : labelSource.dataset.soldOutLabel || 'Sold out';
      }
    }
  };

  /** @param {AbortSignal} signal */
  #initMobileCarousel(signal) {
    const track = this.querySelector('.exp-pww__list[data-mobile-layout="carousel"]');
    const prevBtn = this.querySelector('[data-pww-prev]');
    const nextBtn = this.querySelector('[data-pww-next]');
    const dots = Array.from(this.querySelectorAll('[data-pww-dot]'));

    if (!(track instanceof HTMLElement)) return;

    const getStep = () => {
      const firstItem = track.querySelector('.exp-pww__item');
      if (!firstItem) return track.clientWidth * 0.72;
      const styles = getComputedStyle(track);
      const gap = parseFloat(styles.columnGap || styles.gap || '12') || 12;
      return firstItem.getBoundingClientRect().width + gap;
    };

    const syncControls = () => {
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      const currentScroll = track.scrollLeft;

      if (prevBtn instanceof HTMLButtonElement) {
        prevBtn.disabled = currentScroll <= 2;
      }
      if (nextBtn instanceof HTMLButtonElement) {
        nextBtn.disabled = currentScroll >= maxScroll - 2;
      }

      if (dots.length > 0) {
        const step = getStep();
        const activeIdx = step > 0 ? Math.min(dots.length - 1, Math.round(currentScroll / step)) : 0;
        dots.forEach((dot, idx) => {
          dot.setAttribute('aria-current', idx === activeIdx ? 'true' : 'false');
        });
      }
    };

    prevBtn?.addEventListener(
      'click',
      () => {
        track.scrollBy({ left: -getStep(), behavior: 'smooth' });
      },
      { signal }
    );

    nextBtn?.addEventListener(
      'click',
      () => {
        track.scrollBy({ left: getStep(), behavior: 'smooth' });
      },
      { signal }
    );

    dots.forEach((dot, idx) => {
      dot.addEventListener(
        'click',
        () => {
          track.scrollTo({ left: idx * getStep(), behavior: 'smooth' });
        },
        { signal }
      );
    });

    track.addEventListener('scroll', syncControls, { passive: true, signal });
    window.addEventListener('resize', syncControls, { passive: true, signal });
    syncControls();
  }
}

if (!customElements.get('exp-pairs-well-with')) {
  customElements.define('exp-pairs-well-with', ExpPairsWellWith);
}

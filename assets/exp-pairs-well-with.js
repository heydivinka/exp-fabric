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
    const track = this.querySelector('.exp-pww__list[data-mobile-carousel="true"]');
    const prevBtn = this.querySelector('[data-pww-prev]');
    const nextBtn = this.querySelector('[data-pww-next]');
    const dots = Array.from(this.querySelectorAll('[data-pww-dot]'));

    if (!(track instanceof HTMLElement)) return;

    /** @type {HTMLElement[]} */
    const items = /** @type {HTMLElement[]} */ (
      Array.from(track.querySelectorAll('.exp-pww__item')).filter((el) => el instanceof HTMLElement)
    );
    if (items.length === 0) return;

    let currentIdx = 0;
    let isProgrammatic = false;
    /** @type {ReturnType<typeof setTimeout> | null} */
    let programmaticTimer = null;

    const getClosestIndex = () => {
      const scrollLeft = track.scrollLeft;
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      if (maxScroll > 0 && scrollLeft >= maxScroll - 2) {
        return items.length - 1;
      }

      let closestIdx = 0;
      let closestDist = Infinity;

      items.forEach((item, idx) => {
        const dist = Math.abs(item.offsetLeft - scrollLeft);
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = idx;
        }
      });

      return closestIdx;
    };

    /** @param {number} idx */
    const updateControlState = (idx) => {
      if (prevBtn instanceof HTMLButtonElement) {
        prevBtn.disabled = idx <= 0;
      }
      if (nextBtn instanceof HTMLButtonElement) {
        nextBtn.disabled = idx >= items.length - 1;
      }

      dots.forEach((dot, dotIdx) => {
        dot.setAttribute('aria-current', dotIdx === idx ? 'true' : 'false');
      });
    };

    const syncControls = () => {
      if (isProgrammatic) return;
      currentIdx = getClosestIndex();
      updateControlState(currentIdx);
    };

    /** @param {number} targetIndex */
    const goToIndex = (targetIndex) => {
      const clamped = Math.max(0, Math.min(items.length - 1, targetIndex));
      const targetItem = items[clamped];
      if (!targetItem) return;

      currentIdx = clamped;
      isProgrammatic = true;
      updateControlState(currentIdx);

      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      track.scrollTo({
        left: targetItem.offsetLeft,
        behavior: prefersReduced ? 'auto' : 'smooth',
      });

      if (programmaticTimer) clearTimeout(programmaticTimer);
      programmaticTimer = setTimeout(() => {
        isProgrammatic = false;
        syncControls();
      }, prefersReduced ? 0 : 420);
    };

    prevBtn?.addEventListener(
      'click',
      () => {
        goToIndex(currentIdx - 1);
      },
      { signal }
    );

    nextBtn?.addEventListener(
      'click',
      () => {
        goToIndex(currentIdx + 1);
      },
      { signal }
    );

    dots.forEach((dot, idx) => {
      dot.addEventListener(
        'click',
        () => {
          goToIndex(idx);
        },
        { signal }
      );
    });

    track.addEventListener('scroll', syncControls, { passive: true, signal });
    window.addEventListener(
      'resize',
      () => {
        isProgrammatic = false;
        const targetItem = items[currentIdx];
        if (targetItem && window.innerWidth <= 749) {
          track.scrollTo({ left: targetItem.offsetLeft, behavior: 'auto' });
        }
        syncControls();
      },
      { passive: true, signal }
    );
    signal.addEventListener('abort', () => {
      if (programmaticTimer) clearTimeout(programmaticTimer);
    });

    updateControlState(0);
  }
}

if (!customElements.get('exp-pairs-well-with')) {
  customElements.define('exp-pairs-well-with', ExpPairsWellWith);
}

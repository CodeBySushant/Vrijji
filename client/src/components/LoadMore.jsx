import { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';

/**
 * Progressive disclosure for long lists.
 *
 * The supplier catalogue is large — 34 top-level categories, tens of thousands
 * of parts — and dropping all of it on the page at once buries whatever the
 * customer actually came for. This shows a first batch and lets them ask for
 * more, which is the pattern boodmo itself uses.
 *
 *   const cats = useProgressive(categories, 8);
 *   ...
 *   {cats.items.map(...)}
 *   <LoadMore control={cats} />
 *
 * `step` is the batch size and doubles as the initial count, so a list of 8
 * with a step of 8 shows everything and renders no button at all.
 */
export function useProgressive(list, step = 8) {
  const items = Array.isArray(list) ? list : [];
  const [shown, setShown] = useState(step);

  // A new list (different category, new search) starts collapsed again.
  useEffect(() => { setShown(step); }, [items.length, step]);

  const visible = items.slice(0, shown);
  const remaining = Math.max(0, items.length - shown);

  return {
    items: visible,
    total: items.length,
    remaining,
    hasMore: remaining > 0,
    // True once the list is open and long enough that collapsing is a kindness.
    canCollapse: remaining === 0 && items.length > step,
    // Kept for any caller that genuinely wants batching; LoadMore uses `all`.
    more: () => setShown((n) => n + step),
    all: () => setShown(items.length),
    reset: () => setShown(step),
  };
}

/**
 * The control that pairs with useReveal. Renders nothing when the whole list
 * already fits, so short lists are not decorated with a dead button.
 */
export function LoadMore({ control, className = '', showCollapse = true }) {
  const { t } = useI18n();
  if (!control) return null;

  if (control.hasMore) {
    return (
      <div className={'load-more ' + className}>
        {/* One press reveals the whole list. Repeatedly tapping to page through
            34 categories is a chore, and the batch existed to keep the initial
            view short — not to ration what comes after. */}
        <button type="button" className="btn btn-ghost" onClick={control.all}>
          {t('common.loadMore')}
          <span className="load-more-count">{control.remaining}</span>
        </button>
      </div>
    );
  }

  if (showCollapse && control.canCollapse) {
    return (
      <div className={'load-more ' + className}>
        <button type="button" className="btn btn-ghost btn-quiet" onClick={control.reset}>
          {t('common.showLess')}
        </button>
      </div>
    );
  }

  return null;
}

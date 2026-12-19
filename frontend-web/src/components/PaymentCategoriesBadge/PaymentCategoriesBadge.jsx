import { useState, useRef, useEffect } from 'react';
import '../RentalProductsBadge/RentalProductsBadge.css';

/**
 * Renders payment categories compactly with an interactive hover/click popover
 * for multi-category payments, mirroring RentalProductsBadge.
 */
export default function PaymentCategoriesBadge({ items, fallback }) {
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const containerRef = useRef(null);
  const closeTimer = useRef(null);

  const hasMultiple = Array.isArray(items) && items.length > 1;
  const singleItem = Array.isArray(items) && items.length === 1 ? items[0] : null;

  const updateDirection = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    setOpenUp(spaceBelow < 200 && rect.top > 200);
  };

  const handleMouseEnter = () => {
    if (!hasMultiple) return;
    if (closeTimer.current) clearTimeout(closeTimer.current);
    updateDirection();
    setOpen(true);
  };

  const handleMouseLeave = () => {
    if (!hasMultiple) return;
    closeTimer.current = setTimeout(() => setOpen(false), 150);
  };

  const handleClick = (e) => {
    if (!hasMultiple) return;
    e.stopPropagation();
    if (!open) updateDirection();
    setOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, [open]);

  if (!hasMultiple) {
    return (
      <span className="rpb-single">
        <span className="rpb-name">{singleItem?.category_name || fallback || '—'}</span>
      </span>
    );
  }

  const firstItem = items[0];
  const moreCount = items.length - 1;
  const totalAmount = items.reduce((sum, it) => sum + (Number(it.amount) || 0), 0);

  return (
    <div
      className="rpb-wrapper"
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div
        className="rpb-inline"
        onClick={handleClick}
        role="button"
        tabIndex={0}
        title="Click or hover to view all categories"
      >
        <span className="rpb-primary-item">{firstItem.category_name || 'Category'}</span>
        <span className={`rpb-pill${open ? ' rpb-pill--active' : ''}`}>
          +{moreCount} more ▾
        </span>
      </div>

      {open && (
        <div
          className={`rpb-popover ${openUp ? 'rpb-popover--up' : 'rpb-popover--down'}`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="rpb-popover__header">
            <span className="rpb-popover__title">Payment Categories</span>
            <span className="rpb-popover__count">
              {items.length} items · ₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>

          <div className="rpb-popover__list">
            {items.map((it, idx) => (
              <div key={idx} className="rpb-popover__item">
                <span className="rpb-popover__qty">{idx + 1}.</span>
                <span className="rpb-popover__name">{it.category_name || 'Category'}</span>
                <span className="rpb-popover__rate">
                  ₹{Number(it.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

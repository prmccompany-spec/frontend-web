import { useState, useEffect, useRef } from 'react';
import './PaymentConfirmModal.css';

export default function PaymentConfirmModal({
  isOpen,
  title = 'Confirm Payment Action',
  subtitle = 'Please review the details below before proceeding.',
  confirmLabel = 'Confirm & Proceed',
  confirmDisabled = false,
  successTitle = 'Confirmed!',
  successSubtitle = 'Action completed successfully.',
  details = [],
  onConfirm,
  onClose,
  onAfterSuccess,
}) {
  const [phase, setPhase] = useState('confirm'); // 'confirm' | 'processing' | 'success'
  const [errorMsg, setErrorMsg] = useState('');
  const timerRef = useRef(null);
  const resultRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setPhase('confirm');
      setErrorMsg('');
      resultRef.current = null;
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && phase === 'confirm') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, phase, onClose]);

  if (!isOpen) return null;

  const finishSuccess = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const res = resultRef.current;
    onClose?.();
    onAfterSuccess?.(res);
  };

  const handleConfirmClick = async () => {
    if (phase !== 'confirm') return;
    setErrorMsg('');
    setPhase('processing');
    try {
      const res = await onConfirm?.();
      resultRef.current = res;
      setPhase('success');
      timerRef.current = setTimeout(() => {
        finishSuccess();
      }, 1150);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Action failed. Please try again.';
      setErrorMsg(msg);
      setPhase('confirm');
    }
  };

  const handleBackdropClick = () => {
    if (phase === 'confirm') {
      onClose?.();
    }
  };

  return (
    <div className="pcm-overlay" onClick={handleBackdropClick}>
      <div
        className={`pcm-modal ${phase === 'success' ? 'pcm-modal--success' : ''}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pcm-title"
      >
        {phase === 'success' ? (
          <div className="pcm-success-view">
            <div className="pcm-tick-wrap" aria-hidden="true">
              <svg className="pcm-tick-svg" viewBox="0 0 64 64">
                <circle className="pcm-tick-circle" cx="32" cy="32" r="28" fill="none" />
                <path className="pcm-tick-check" fill="none" d="M19 33l9 9 18-19" />
              </svg>
            </div>
            <h3 className="pcm-success-title">{successTitle}</h3>
            <p className="pcm-success-sub">{successSubtitle}</p>
            <button type="button" className="pcm-btn pcm-btn--done" onClick={finishSuccess}>
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="pcm-header">
              <div className="pcm-header-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
              </div>
              <div className="pcm-header-text">
                <h2 id="pcm-title" className="pcm-title">{title}</h2>
                <p className="pcm-subtitle">{subtitle}</p>
              </div>
              {phase === 'confirm' && (
                <button
                  type="button"
                  className="pcm-close"
                  onClick={onClose}
                  aria-label="Close confirmation"
                >
                  ×
                </button>
              )}
            </div>

            <div className="pcm-body">
              {errorMsg && <div className="pcm-error">{errorMsg}</div>}

              {details.length > 0 && (
                <div className="pcm-summary-card">
                  {details.map((item, idx) => (
                    <div
                      key={`${item.label}-${idx}`}
                      className={`pcm-summary-row ${item.highlight ? 'pcm-summary-row--highlight' : ''}`}
                    >
                      <span className="pcm-summary-label">{item.label}</span>
                      <span className="pcm-summary-value">{item.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pcm-footer">
              <button
                type="button"
                className="pcm-btn pcm-btn--cancel"
                onClick={onClose}
                disabled={phase === 'processing'}
              >
                Cancel
              </button>
              <button
                type="button"
                className="pcm-btn pcm-btn--confirm"
                onClick={handleConfirmClick}
                disabled={phase === 'processing' || confirmDisabled}
              >
                {phase === 'processing' ? (
                  <>
                    <span className="pcm-spinner" aria-hidden="true" />
                    Processing…
                  </>
                ) : (
                  confirmLabel
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

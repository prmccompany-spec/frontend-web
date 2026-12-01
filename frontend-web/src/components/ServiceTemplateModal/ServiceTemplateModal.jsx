import { useMemo } from 'react';
import './ServiceTemplateModal.css';

const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatFieldVal = (val) => {
  if (val === null || val === undefined || val === '') return '&nbsp;';
  // Format ISO YYYY-MM-DD nicely as DD-MM-YYYY
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(val))) {
    const [y, m, d] = String(val).split('-');
    return `${d}-${m}-${y}`;
  }
  return escapeHtml(val);
};

export const renderFilledHtmlTemplate = (htmlTemplate, formDataRaw) => {
  if (!htmlTemplate) return '';
  let data = {};
  if (formDataRaw) {
    try {
      data = typeof formDataRaw === 'string' ? JSON.parse(formDataRaw) : formDataRaw;
    } catch {
      data = {};
    }
  }
  return htmlTemplate.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) =>
    formatFieldVal(data[key])
  );
};

function ServiceTemplateModal({ title, htmlTemplate, formData, onClose }) {
  const renderedHtml = useMemo(
    () => renderFilledHtmlTemplate(htmlTemplate, formData),
    [htmlTemplate, formData]
  );

  const handlePrint = () => {
    const el = document.getElementById('stm-printable-form');
    if (!el) {
      window.print();
      return;
    }

    let iframe = document.getElementById('stm-print-frame');
    if (!iframe) {
      iframe = document.createElement('iframe');
      iframe.id = 'stm-print-frame';
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);
    }

    const styleAndLinkTags = Array.from(
      document.querySelectorAll('style, link[rel="stylesheet"]')
    )
      .map((tag) => {
        if (tag.tagName === 'LINK') {
          const href = tag.href || tag.getAttribute('href');
          return href ? `<link rel="stylesheet" href="${href}" />` : '';
        }
        return tag.outerHTML;
      })
      .join('\n');

    const doc = iframe.contentDocument || iframe.contentWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${escapeHtml(title || 'Service Form')}</title>
          ${styleAndLinkTags}
          <style>
            @page { size: A4 portrait; margin: 10mm; }
            body { margin: 0; padding: 0; background: #ffffff; }
            @media print {
              @page { size: A4 portrait !important; margin: 10mm !important; }
              body, body * { visibility: visible !important; }
            }
            .mec-form {
              border: none !important;
              box-shadow: none !important;
              padding: 8px 12px !important;
              max-width: none !important;
            }
          </style>
        </head>
        <body>${el.innerHTML}</body>
      </html>
    `);
    doc.close();

    let printed = false;
    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    };

    const links = Array.from(doc.querySelectorAll('link[rel="stylesheet"]'));
    if (links.length === 0) {
      setTimeout(triggerPrint, 150);
    } else {
      let pending = links.length;
      const onDone = () => {
        pending -= 1;
        if (pending <= 0) setTimeout(triggerPrint, 80);
      };
      links.forEach((lnk) => {
        if (lnk.sheet) onDone();
        else {
          lnk.addEventListener('load', onDone, { once: true });
          lnk.addEventListener('error', onDone, { once: true });
        }
      });
      setTimeout(triggerPrint, 800);
    }
  };

  return (
    <div className="stm-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="stm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="stm-toolbar">
          <div className="stm-toolbar-title">{title || 'Submitted Form'}</div>
          <div className="stm-toolbar-actions">
            <button type="button" className="stm-btn stm-btn--print" onClick={handlePrint}>
              Print / Save PDF
            </button>
            <button type="button" className="stm-btn" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
        <div className="stm-body">
          <div
            id="stm-printable-form"
            dangerouslySetInnerHTML={{ __html: renderedHtml }}
          />
        </div>
      </div>
    </div>
  );
}

export default ServiceTemplateModal;

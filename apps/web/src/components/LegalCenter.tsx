import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { subscribeLegalCenter } from '../legal/events';
import { LEGAL_META_ROWS, getLegalDocument, legalKeyFromHash, plainLegalText } from '../legal/legalContent';
import { LEGAL_DOCUMENTS, type LegalDocumentKey, type LegalItem } from '../legal/legalData';
import { downloadLegalPdf } from '../legal/legalPdf';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Renders **bold** spans inside legal copy without injecting raw HTML. */
function LegalInline({ text }: { text: string }): ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  if (parts.length === 1) return <>{plainLegalText(text)}</>;
  return (
    <>
      {parts.map((part, index) =>
        part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
          <strong key={index}>{part.slice(2, -2)}</strong>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}

/** Renders one legal item: numbered paragraph, bullet list block or table block. */
function LegalItemView({
  item,
  sectionIndex,
  itemIndex,
}: {
  item: LegalItem;
  sectionIndex: number;
  itemIndex: number;
}) {
  if (typeof item === 'string') {
    return (
      <div className="lg-cl">
        <b className="n">
          {sectionIndex + 1}.{itemIndex}
        </b>
        <div>
          <LegalInline text={item} />
        </div>
      </div>
    );
  }
  if ('b' in item) {
    return (
      <ul>
        {item.b.map((itemText, index) => (
          <li key={index}>
            <LegalInline text={itemText} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="lg-tw">
      <table>
        <thead>
          <tr>
            {item.t.cols.map((col, index) => (
              <th key={index}>{col.h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {item.t.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>
                  <LegalInline text={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Full-screen Legal Center overlay with document tabs, table of contents and PDF download. */
export default function LegalCenter() {
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<LegalDocumentKey>('privacy');
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const doc = getLegalDocument(activeKey);

  const showDocument = useCallback((key: LegalDocumentKey) => {
    setActiveKey(key);
    setOpen(true);
    try {
      window.history.replaceState(null, '', `#legal-${key}`);
    } catch {
      // History updates can be blocked in sandboxed frames; opening still works.
    }
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    if (/^#legal-/.test(window.location.hash)) {
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch {
        // Ignore blocked history writes.
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeLegalCenter(showDocument);
    const fromHash = legalKeyFromHash(window.location.hash);
    if (fromHash) showDocument(fromHash);
    const onHashChange = () => {
      const key = legalKeyFromHash(window.location.hash);
      if (key) showDocument(key);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      unsubscribe();
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [showDocument]);

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== 'Tab') return;
      const container = dialogRef.current;
      if (!container) return;
      const focusables = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
    };
  }, [open, close]);

  if (!open) return null;

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  const jumpToSection = (number: number) => {
    const target = dialogRef.current?.querySelector<HTMLElement>(`#lg-s${number}`);
    target?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div
      id="legal-center"
      ref={dialogRef}
      className="open"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lg-title"
    >
      <div className="lg-top">
        <i className="fa-solid fa-scale-balanced" aria-hidden="true" />
        <h2 id="lg-title">{doc.title} – Clickworker</h2>
        <button type="button" className="lg-btn lg-pdf" onClick={() => downloadLegalPdf(doc)}>
          <i className="fa-solid fa-file-pdf" aria-hidden="true" />
          <span>Download PDF</span>
        </button>
        <button
          type="button"
          ref={closeRef}
          className="lg-btn lg-close"
          onClick={close}
          aria-label="Close Legal Center"
        >
          <i className="fa-solid fa-xmark" aria-hidden="true" />
          <span>Close</span>
        </button>
      </div>

      <div className="lg-tabs" id="lg-tabs" role="tablist" aria-label="Legal documents">
        {LEGAL_DOCUMENTS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={tab.key === activeKey}
            aria-controls="lg-body"
            className={`lg-tab${tab.key === activeKey ? ' on' : ''}`}
            onClick={() => showDocument(tab.key)}
          >
            <i className={`fa-solid ${tab.icon}`} aria-hidden="true" />
            {tab.title}
          </button>
        ))}
      </div>

      <div className="lg-main">
        <nav className="lg-toc" id="lg-toc" aria-label="Sections">
          <div className="px-2.5 pb-2 text-[0.65rem] font-extrabold uppercase tracking-widest text-slate-400">
            Contents
          </div>
          {doc.sections.map((section, index) => (
            <a
              key={section.h}
              href={`#lg-s${index + 1}`}
              onClick={(event) => {
                event.preventDefault();
                jumpToSection(index + 1);
              }}
            >
              {index + 1}. {section.h}
            </a>
          ))}
        </nav>

        <div className="lg-scroll" id="lg-scroll" ref={scrollRef}>
          <div className="lg-doc-body" id="lg-body" role="tabpanel" aria-label={doc.title}>
            <div className="lg-brand">CLICKWORKER CO., LTD.</div>
            <h1>{doc.title}</h1>
            <div className="lg-sub">{doc.subtitle}</div>
            <div className="lg-tw">
              <table className="lg-meta">
                <tbody>
                  {LEGAL_META_ROWS.map((row) => (
                    <tr key={row.label}>
                      <td>{row.label}</td>
                      <td>{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {doc.sections.map((section, sectionIndex) => {
              let numbered = 0;
              return (
                <Fragment key={section.h}>
                  <h3 id={`lg-s${sectionIndex + 1}`}>
                    {sectionIndex + 1}. {section.h}
                  </h3>
                  {section.items.map((item, itemIndex) => {
                    if (typeof item === 'string') numbered += 1;
                    return (
                      <LegalItemView
                        key={itemIndex}
                        item={item}
                        sectionIndex={sectionIndex}
                        itemIndex={numbered || itemIndex + 1}
                      />
                    );
                  })}
                </Fragment>
              );
            })}

            {doc.signature ? (
              <>
                <h3>{doc.signature.h}</h3>
                <div className="lg-cl">
                  <div>
                    <LegalInline text={doc.signature.text} />
                  </div>
                </div>
                <div className="lg-sign">
                  <div>
                    <b>{doc.signature.left}</b>
                    <br />
                    Name, signature and date
                  </div>
                  <div>
                    <b>{doc.signature.right}</b>
                    <br />
                    Name, signature and date
                  </div>
                </div>
              </>
            ) : null}
          </div>
          <p className="lg-foot">
            © 2026 Clickworker Co., Ltd. • Questions? hr@clickworker.com.kh • +855 98 671 007
          </p>
        </div>
      </div>
    </div>
  );
}

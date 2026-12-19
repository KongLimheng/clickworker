/**
 * Builds a printable PDF for one Legal Center document with jsPDF (already a
 * web dependency; no new packages). Text wraps and adds pages as needed.
 */
import { jsPDF } from 'jspdf';

import type { LegalDocument, LegalItem } from './legalData';
import { LEGAL_META_ROWS, plainLegalText } from './legalContent';

const MARGIN = 56;
const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

const TABLE_COLUMN_WIDTHS = [0.28, 0.36, 0.36] as const;

/** Writes wrapped text at the current cursor and starts a new page when needed. */
function writeWrapped(
  pdf: jsPDF,
  text: string,
  y: number,
  options: { size: number; bold?: boolean; indent?: number; lineGap?: number },
): number {
  const indent = options.indent ?? 0;
  const width = CONTENT_WIDTH - indent;
  pdf.setFont('helvetica', options.bold ? 'bold' : 'normal');
  pdf.setFontSize(options.size);
  const lines = pdf.splitTextToSize(text, width) as string[];
  const lineHeight = options.size * 1.35;
  let cursor = y;
  for (const line of lines) {
    if (cursor + lineHeight > PAGE_HEIGHT - MARGIN) {
      pdf.addPage();
      cursor = MARGIN;
    }
    pdf.text(line, MARGIN + indent, cursor);
    cursor += lineHeight + (options.lineGap ?? 0);
  }
  return cursor;
}

/** Renders a table block as compact labelled paragraphs in the PDF. */
function writeTable(pdf: jsPDF, item: Extract<LegalItem, { t: unknown }>, y: number): number {
  let cursor = y;
  const cols = item.t.cols;
  cursor = writeWrapped(pdf, cols.map((col) => col.h).join(' | '), cursor, {
    size: 9,
    bold: true,
    lineGap: 2,
  });
  for (const row of item.t.rows) {
    const totalWeight = cols.reduce((sum, _, index) => sum + (TABLE_COLUMN_WIDTHS[index] ?? 0.34), 0);
    const rowText = row
      .map((cell, index) => {
        const weight = TABLE_COLUMN_WIDTHS[index] ?? 0.34;
        const cellWidth = CONTENT_WIDTH * (weight / totalWeight) - 6;
        return pdf.splitTextToSize(plainLegalText(cell), cellWidth) as string[];
      })
      .reduce<string[][]>((lines, cellLines) => {
        const max = Math.max(lines.length, cellLines.length);
        return Array.from({ length: max }, (_, index) => [...(lines[index] ?? []), cellLines[index] ?? '']);
      }, [])
      .map((cells) => cells.join('    ').trim());
    for (const line of rowText) {
      if (line) {
        cursor = writeWrapped(pdf, line, cursor, { size: 8.5, indent: 8 });
      }
    }
    cursor += 2;
  }
  return cursor + 4;
}

/** Creates a jsPDF document for one legal document (exported for testability). */
export function buildLegalPdf(doc: LegalDocument): jsPDF {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = MARGIN;
  pdf.setTextColor(11, 31, 58);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.text('CLICKWORKER CO., LTD.', MARGIN, y);
  y += 24;
  pdf.setFontSize(22);
  y = writeWrapped(pdf, doc.title, y, { size: 22, bold: true });
  pdf.setTextColor(100, 116, 139);
  y = writeWrapped(pdf, doc.subtitle, y + 2, { size: 11 });
  y += 10;

  pdf.setTextColor(30, 41, 59);
  for (const meta of LEGAL_META_ROWS) {
    y = writeWrapped(pdf, `${meta.label}: ${meta.value}`, y, { size: 9, lineGap: 1 });
  }
  y += 10;

  doc.sections.forEach((section, sectionIndex) => {
    y = writeWrapped(pdf, `${sectionIndex + 1}. ${section.h}`, y + 6, {
      size: 13,
      bold: true,
      lineGap: 2,
    });
    let itemNumber = 0;
    for (const item of section.items) {
      if (typeof item === 'string') {
        itemNumber += 1;
        y = writeWrapped(pdf, `${sectionIndex + 1}.${itemNumber}  ${plainLegalText(item)}`, y, {
          size: 10,
          lineGap: 3,
        });
      } else if ('b' in item) {
        for (const bullet of item.b) {
          const wrapped = pdf.splitTextToSize(plainLegalText(bullet), CONTENT_WIDTH - 26) as string[];
          for (const [lineIndex, line] of wrapped.entries()) {
            y = writeWrapped(pdf, `${lineIndex === 0 ? '• ' : '  '}${line}`, y, {
              size: 9.5,
              indent: 16,
              lineGap: 1,
            });
          }
          y += 2;
        }
        y += 2;
      } else {
        y = writeTable(pdf, item, y);
      }
    }
  });

  if (doc.signature) {
    y = writeWrapped(pdf, doc.signature.h, y + 8, { size: 13, bold: true, lineGap: 2 });
    y = writeWrapped(pdf, plainLegalText(doc.signature.text), y, { size: 10, lineGap: 8 });
    y = writeWrapped(pdf, `________________________    ${doc.signature.left}`, y + 8, {
      size: 9,
      lineGap: 4,
    });
    writeWrapped(pdf, `________________________    ${doc.signature.right}`, y, { size: 9 });
  }

  return pdf;
}

/** Triggers a browser download of the active legal document as a PDF. */
export function downloadLegalPdf(doc: LegalDocument): void {
  const pdf = buildLegalPdf(doc);
  const safeName = doc.title.replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '');
  pdf.save(`Clickworker_${safeName}.pdf`);
}

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function downloadCsvReport(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadPdfReport(options: {
  filename: string;
  title: string;
  subtitle: string;
  columns: string[];
  rows: Array<Array<string | number>>;
}): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFillColor(11, 25, 54);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 68, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('AttendEase — Academic Attendance Report', 40, 32);

  doc.setFontSize(10);
  doc.setTextColor(191, 219, 254);
  doc.text(`${options.title}  |  ${options.subtitle}`, 40, 50);

  autoTable(doc, {
    startY: 88,
    head: [options.columns],
    body: options.rows.map((r) => r.map((v) => String(v ?? ''))),
    theme: 'grid',
    headStyles: {
      fillColor: [15, 36, 71],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    styles: {
      fontSize: 8.5,
      cellPadding: 6,
      textColor: [15, 23, 42],
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated on ${new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })} via AttendEase`,
    40,
    pageHeight - 24
  );
  doc.text('Confidential Academic Record', pageWidth - 150, pageHeight - 24);

  doc.save(options.filename.endsWith('.pdf') ? options.filename : `${options.filename}.pdf`);
}

import { Platform, Share } from 'react-native';

type Cell = string | number | null | undefined;

/** RFC 4180 CSV text; cells starting with = + - @ are prefixed so spreadsheets do not run them as formulas. */
export function toCsv(rows: Cell[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          let s = cell == null ? '' : String(cell);
          if (/^[=+\-@]/.test(s) && typeof cell !== 'number') s = `'${s}`;
          return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(','),
    )
    .join('\r\n');
}

/** Download on the web; share sheet on Android. */
export async function exportCsv(filename: string, rows: Cell[][]): Promise<void> {
  const text = toCsv(rows);
  if (Platform.OS === 'web') {
    const blob = new Blob([`﻿${text}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  await Share.share({ title: filename, message: text });
}

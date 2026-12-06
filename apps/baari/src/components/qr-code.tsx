import { useMemo } from 'react';
import { View } from 'react-native';
// The pure encoder (no canvas / Node APIs), so it works on Android and web alike.
import { create } from 'qrcode/lib/core/qrcode';

/** QR code drawn with plain Views: each row is a few dark runs, so it stays light to render. */
export function QrCode({ value, size = 240 }: { value: string; size?: number }) {
  const rows = useMemo(() => {
    const { modules } = create(value, { errorCorrectionLevel: 'M' });
    const n = modules.size;
    const runs: { y: number; x: number; len: number }[][] = [];
    for (let y = 0; y < n; y++) {
      const row: { y: number; x: number; len: number }[] = [];
      let x = 0;
      while (x < n) {
        if (modules.get(y, x)) {
          const start = x;
          while (x < n && modules.get(y, x)) x++;
          row.push({ y, x: start, len: x - start });
        } else x++;
      }
      runs.push(row);
    }
    return { n, runs };
  }, [value]);

  const quiet = 2; // white border, in modules
  const cell = size / (rows.n + quiet * 2);
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={value}
      style={{ width: size, height: size, backgroundColor: '#FFFFFF' }}
    >
      {rows.runs.flat().map((r) => (
        <View
          key={`${r.y}-${r.x}`}
          style={{
            position: 'absolute',
            left: (r.x + quiet) * cell,
            top: (r.y + quiet) * cell,
            width: r.len * cell + 0.5,
            height: cell + 0.5,
            backgroundColor: '#000000',
          }}
        />
      ))}
    </View>
  );
}

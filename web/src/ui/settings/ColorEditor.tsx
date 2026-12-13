import { useState } from 'react';
import { blue, formatHex, fromRgb, green, parseComponent, parseHex, red } from '../../domain/colors';
import { classNames } from '../common/classNames';
import { LogChip } from '../common/LogChip';
import { LogLabel } from '../common/LogLabel';
import { MonoText } from '../common/MonoText';
import styles from './ColorEditor.module.css';

interface ColorEditorProps {
  /** '#RRGGBB' */
  value: string;
  onChange: (hex: string) => void;
}

const PRESETS = ['#1D9E75', '#378ADD', '#D85A30', '#D4537E', '#7F77DD', '#BA7517', '#E24B4A', '#888780'];

function isPreset(rgb: number): boolean {
  return PRESETS.some((p) => parseHex(p) === rgb);
}

/**
 * Highlight color: preset swatches plus a Custom field row with hex and R, G, B kept in sync. Each valid edit is
 * applied at once; an invalid one shows an error and keeps the previous color.
 */
export function ColorEditor({ value, onChange }: ColorEditorProps) {
  const currentRgb = parseHex(value) ?? 0;
  const [customOpen, setCustomOpen] = useState(!isPreset(currentRgb));
  const [hex, setHex] = useState(formatHex(currentRgb));
  const [rgb, setRgb] = useState([red(currentRgb), green(currentRgb), blue(currentRgb)].map(String));
  const [hexError, setHexError] = useState(false);
  const [rgbError, setRgbError] = useState(false);
  const [seenRgb, setSeenRgb] = useState(currentRgb);

  // Resyncs the fields when the stored color changes, leaving a hex field that already shows it alone.
  if (currentRgb !== seenRgb) {
    setSeenRgb(currentRgb);
    if (parseHex(hex) !== currentRgb) setHex(formatHex(currentRgb));
    setRgb([red(currentRgb), green(currentRgb), blue(currentRgb)].map(String));
    setHexError(false);
    setRgbError(false);
  }

  function apply(next: number) {
    if (next !== currentRgb) onChange(formatHex(next));
  }

  function editHex(text: string) {
    const typed = text.slice(0, 7);
    setHex(typed);
    const parsed = parseHex(typed);
    setHexError(parsed === null);
    if (parsed !== null) apply(parsed);
  }

  function editChannel(index: number, text: string) {
    const nextRgb = rgb.map((old, i) => (i === index ? text.replace(/\D/g, '').slice(0, 3) : old));
    setRgb(nextRgb);
    const [r, g, b] = nextRgb.map(parseComponent);
    const parsed = r === null || g === null || b === null ? null : fromRgb(r, g, b);
    setRgbError(parsed === null);
    if (parsed !== null) apply(parsed);
  }

  return (
    <div className={styles.editor}>
      <div className={styles.head}>
        <span>Highlight color</span>
        <MonoText text={formatHex(currentRgb)} color="var(--accent)" />
      </div>
      <div className={styles.swatches}>
        {PRESETS.map((preset) => {
          const selected = parseHex(preset) === currentRgb;
          return (
            <button
              key={preset}
              type="button"
              className={classNames(styles.swatch, selected && styles.selected)}
              style={{ background: preset }}
              aria-label={`Use ${preset}`}
              aria-pressed={selected}
              onClick={() => apply(parseHex(preset) ?? currentRgb)}
            />
          );
        })}
        <LogChip className={styles.custom} text="Custom…" selected={customOpen} onClick={() => setCustomOpen(!customOpen)} />
      </div>
      {customOpen && (
        <>
          <div className={styles.fields}>
            <div className={styles.field}>
              <LogLabel text="Hex" />
              <input
                className={classNames('text-input', 'mono', hexError && styles.invalid)}
                value={hex}
                onChange={(e) => editHex(e.target.value)}
                maxLength={7}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-label="Hex color"
              />
            </div>
            {['R', 'G', 'B'].map((label, i) => (
              <div key={label} className={styles.field}>
                <LogLabel text={label} />
                <input
                  className={classNames('text-input', 'mono', rgbError && parseComponent(rgb[i]) === null && styles.invalid)}
                  inputMode="numeric"
                  value={rgb[i]}
                  onChange={(e) => editChannel(i, e.target.value)}
                  autoComplete="off"
                  aria-label={`${label} 0 to 255`}
                />
              </div>
            ))}
          </div>
          {hexError && <span className={styles.error}>Use #RRGGBB</span>}
          {rgbError && <span className={styles.error}>Each value must be 0–255</span>}
        </>
      )}
    </div>
  );
}

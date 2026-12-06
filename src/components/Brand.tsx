import { IonIcon } from '@ionic/react';
import { contrastOutline, moonOutline, sunnyOutline } from 'ionicons/icons';
import { nextTheme, THEME_LABEL, useThemeMode, type ThemeMode } from '../lib/theme';

// Nombre de la marca con el acento en la "é"
export function BrandWord({ className = '' }: { className?: string }) {
  return (
    <span className={`brand-word ${className}`} aria-label="Abarré">
      Abarr<em>é</em>
    </span>
  );
}

// Ícono de la app (el mismo de la web: public/icons/icon.svg): cesta blanca sobre el azul de la marca
export function BrandLogo({ size = 40 }: { size?: number }) {
  return <img src="/icons/icon.svg" alt="" width={size} height={size} style={{ borderRadius: size * 0.22 }} />;
}

// Isotipo de Abarré, igual al de la web: cesta con código de barras y el rayo ámbar del escáner.
// `color`: cesta azul (fondos claros) · `blanco`: cesta blanca (fondos azules).
// `animated`: entrada de la animación de inicio (la cesta aparece y el rayo la recorre).
export function BrandMark({ size = 40, tone = 'color', animated, className = '' }: { size?: number; tone?: 'color' | 'blanco'; animated?: boolean; className?: string }) {
  return (
    <svg
      className={`brand-mark is-${tone} ${animated ? 'is-animated' : ''} ${className}`}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <g className="bm-basket">
        <path d="M30,38 C30,10 70,10 70,38" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
        <path d="M14,38 H86 L82,86 a8,8 0 0 1 -8,7 H26 a8,8 0 0 1 -8,-7 Z" fill="currentColor" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
        <g className="bm-bars">
          <rect x="32" y="54" width="5" height="26" rx="1.2" />
          <rect x="42" y="54" width="3" height="26" rx="1.2" />
          <rect x="49" y="54" width="7" height="26" rx="1.2" />
          <rect x="59" y="54" width="3" height="26" rx="1.2" />
          <rect x="65" y="54" width="5" height="26" rx="1.2" />
        </g>
      </g>
      <rect className="bm-ray" x="8" y="64" width="84" height="8" rx="4" />
    </svg>
  );
}

const THEME_ICON: Record<ThemeMode, string> = { sistema: contrastOutline, claro: sunnyOutline, oscuro: moonOutline };

export function ThemeButton({ className = '', showLabel }: { className?: string; showLabel?: boolean }) {
  const [mode, setMode] = useThemeMode();
  return (
    <button
      type="button"
      className={className}
      onClick={() => setMode(nextTheme(mode))}
      title={`Tema: ${THEME_LABEL[mode]}`}
      aria-label={`Tema: ${THEME_LABEL[mode]}. Cambiar`}
    >
      <IonIcon icon={THEME_ICON[mode]} />
      {showLabel && <span>Tema {THEME_LABEL[mode].toLowerCase()}</span>}
    </button>
  );
}

import { IonIcon } from '@ionic/react';
import { cloudDoneOutline, cloudOfflineOutline, syncOutline } from 'ionicons/icons';
import { useEffect, useRef, useState } from 'react';
import './SyncPill.css';

export type SyncPillState = 'sincronizado' | 'sincronizando' | 'sin-conexion';

const PILL: Record<SyncPillState, { icon: string; text: string }> = {
  sincronizado: { icon: cloudDoneOutline, text: 'Sincronizado' },
  sincronizando: { icon: syncOutline, text: 'Sincronizando…' },
  'sin-conexion': { icon: cloudOfflineOutline, text: 'Sin conexión' },
};

// Después de reconectar, «Sincronizando…» se queda un momento para que se note el cambio
const SETTLE_MS = 1200;

// Estado de la píldora a partir de la conexión de cada app: `offline` (no se llega al servidor) y `busy`
// (conectando, enviando o actualizando). La usan el personal (Pedidos, Actividad) y el cliente.
export function useSyncPillState(offline: boolean, busy: boolean): SyncPillState {
  const [settling, setSettling] = useState(false);
  const wasOffline = useRef(offline);
  useEffect(() => {
    if (wasOffline.current && !offline) setSettling(true);
    wasOffline.current = offline;
  }, [offline]);
  useEffect(() => {
    if (!settling) return;
    const t = window.setTimeout(() => setSettling(false), SETTLE_MS);
    return () => window.clearTimeout(t);
  }, [settling]);
  return offline ? 'sin-conexion' : busy || settling ? 'sincronizando' : 'sincronizado';
}

// Estado de la sincronización con la web, para el encabezado azul. El texto siempre acompaña al color.
export function SyncPill({ state }: { state: SyncPillState }) {
  const { icon, text } = PILL[state];
  return (
    <span className={`sync-pill is-${state}`} role="status" aria-live="polite">
      <IonIcon icon={icon} aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}

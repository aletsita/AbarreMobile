import { IonIcon } from '@ionic/react';
import { cloudDoneOutline, cloudOfflineOutline, syncOutline } from 'ionicons/icons';
import './SyncPill.css';

export type SyncPillState = 'sincronizado' | 'sincronizando' | 'sin-conexion';

const PILL: Record<SyncPillState, { icon: string; text: string }> = {
  sincronizado: { icon: cloudDoneOutline, text: 'Sincronizado' },
  sincronizando: { icon: syncOutline, text: 'Sincronizando…' },
  'sin-conexion': { icon: cloudOfflineOutline, text: 'Sin conexión' },
};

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

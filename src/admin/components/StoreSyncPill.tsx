import { SyncPill } from '../../components/SyncPill';
import { useStoreSync } from '../lib/useStoreSync';

// Píldora del encabezado azul del personal: el mismo estado de sincronización en todas las pantallas
export function StoreSyncPill() {
  const { state } = useStoreSync();
  return <SyncPill state={state} />;
}

import { useIonRouter } from '@ionic/react';
import { useEffect } from 'react';
import { useAppAlert } from '../../components/AppAlert';
import { useApp } from '../context/AppContext';

// La caja quitó este celular desde «Dispositivos»: se lleva a vincular de nuevo y se avisa por qué
export function UnlinkWatcher() {
  const { unlinkedByRegister, clearUnlinkedByRegister, store } = useApp();
  const router = useIonRouter();
  const showAlert = useAppAlert();

  useEffect(() => {
    if (!unlinkedByRegister) return;
    clearUnlinkedByRegister();
    router.push('/movil/vincular', 'root', 'replace');
    void showAlert({
      tone: 'warning',
      title: 'Este celular se desvinculó',
      message: `Lo quitaron desde «Dispositivos» en ${store.register || 'la caja'}. Para seguir escaneando, vincúlalo otra vez.`,
      primary: 'Entendido',
    });
  }, [unlinkedByRegister]);

  return null;
}

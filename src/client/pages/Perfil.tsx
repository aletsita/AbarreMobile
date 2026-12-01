import { IonButton, IonContent, IonIcon, IonLabel, IonPage, IonSegment, IonSegmentButton, IonSpinner } from '@ionic/react';
import { useAppAlert } from '../../components/AppAlert';
import { callOutline, chevronForward, contrastOutline, logOutOutline, mailOutline, moonOutline, notificationsOffOutline, notificationsOutline, sunnyOutline } from 'ionicons/icons';
import { useEffect, useState } from 'react';
import { errorMessage } from '../../api/errors';
import type { Customer } from '../../api/types';
import { HeaderCapsule, OfflineNotice, ScreenHeader } from '../../components/Screen';
import { initials } from '../../data/models';
import { THEME_LABEL, useThemeMode, type ThemeMode } from '../../lib/theme';
import { useSession } from '../../session/SessionContext';
import { notifyPermission, requestNotify, type NotifyPermission } from '../lib/notify';
import { useClientSync } from '../lib/useClientSync';

const PERMISSION_TEXT: Record<NotifyPermission, string> = {
  granted: 'Te avisamos cuando cambie el estado de tus pedidos, aunque la app esté en segundo plano.',
  prompt: 'Aún no activas los avisos de tus pedidos.',
  denied: 'Los avisos están bloqueados. Actívalos en Ajustes del teléfono › Apps › Abarré › Notificaciones.',
  'no-disponible': 'Este navegador no muestra notificaciones. Revisa «Mis pedidos».',
};

export default function Perfil() {
  const { session, logout, profile } = useSession();
  const showAlert = useAppAlert();
  const [theme, setTheme] = useThemeMode();
  const [me, setMe] = useState<Customer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotifyPermission | null>(null);
  const { state: syncState, online } = useClientSync();

  useEffect(() => {
    profile().then(setMe, (e) => setError(errorMessage(e, 'No pudimos cargar tus datos.')));
    void notifyPermission().then(setPermission);
  }, []);

  const confirmLogout = () =>
    void showAlert({
      tone: 'warning',
      title: '¿Cerrar sesión?',
      message: 'Tu carrito se queda guardado en este teléfono para la próxima vez que entres.',
      primary: { text: 'Cerrar sesión', danger: true },
      secondary: 'Cancelar',
    }).then((ok) => ok && void logout('usuario'));

  const name = me?.name ?? session?.name ?? '';

  return (
    <IonPage className="m-screen">
      <IonContent className="m-screen">
        <ScreenHeader title="Perfil" status={syncState} />
        <div className="m-col cs-page">
          <HeaderCapsule avatar={initials(name || '?')} text={name || 'Tu perfil'} data="Cliente" />
          <OfflineNotice show={!online} text="Sin conexión. Tus datos pueden no estar al día; se actualizan al reconectar." />

          <h2 className="cs-section">Tus datos</h2>
          <ul className="cs-card cs-rows">
            {me ? (
              <>
                <li>
                  <span className="cs-round-icon"><IonIcon icon={mailOutline} aria-hidden="true" /></span>
                  <span className="cs-row-text">
                    <small>Correo</small>
                    <strong>{me.email}</strong>
                  </span>
                </li>
                <li>
                  <span className="cs-round-icon"><IonIcon icon={callOutline} aria-hidden="true" /></span>
                  <span className="cs-row-text">
                    <small>Teléfono</small>
                    <strong>{me.phone.replace(/(\d{2})(\d{4})(\d{4})/, '$1 $2 $3')}</strong>
                  </span>
                </li>
              </>
            ) : error ? (
              <li className="cs-stale">{error}</li>
            ) : (
              <li className="cs-rows-loading"><IonSpinner name="dots" /></li>
            )}
          </ul>

          <h2 className="cs-section">Avisos de pedidos</h2>
          {permission && (
            <div className={`cs-card cs-notif is-${permission}`}>
              <span className="cs-round-icon">
                <IonIcon icon={permission === 'granted' ? notificationsOutline : notificationsOffOutline} aria-hidden="true" />
              </span>
              <div>
                <strong>{permission === 'granted' ? 'Avisos activados' : permission === 'prompt' ? 'Avisos apagados' : 'Avisos no disponibles'}</strong>
                <p>{PERMISSION_TEXT[permission]}</p>
                {permission === 'prompt' && (
                  <IonButton className="btn-primary cs-notif-btn" onClick={() => void requestNotify().then(setPermission)}>
                    Activar avisos
                  </IonButton>
                )}
              </div>
            </div>
          )}

          <h2 className="cs-section">Apariencia</h2>
          <div className="cs-card cs-theme">
            <IonSegment className="cl-segment" value={theme} onIonChange={(e) => setTheme(e.detail.value as ThemeMode)} aria-label="Tema">
              {([['sistema', contrastOutline], ['claro', sunnyOutline], ['oscuro', moonOutline]] as const).map(([m, icon]) => (
                <IonSegmentButton key={m} value={m} layout="icon-start">
                  <IonIcon icon={icon} />
                  <IonLabel>{THEME_LABEL[m]}</IonLabel>
                </IonSegmentButton>
              ))}
            </IonSegment>
          </div>

          <ul className="cs-card cs-rows">
            <li>
              <button type="button" className="cs-row-btn is-danger" onClick={confirmLogout}>
                <span className="cs-round-icon"><IonIcon icon={logOutOutline} aria-hidden="true" /></span>
                <span className="cs-row-text">
                  <strong>Cerrar sesión</strong>
                </span>
                <IonIcon icon={chevronForward} className="cs-chevron" aria-hidden="true" />
              </button>
            </li>
          </ul>
        </div>
      </IonContent>
    </IonPage>
  );
}

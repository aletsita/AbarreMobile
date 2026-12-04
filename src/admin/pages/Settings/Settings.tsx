import { IonButton, IonContent, IonIcon, IonLabel, IonPage, IonSegment, IonSegmentButton, useIonRouter } from '@ionic/react';
import { useAppAlert } from '../../../components/AppAlert';
import { usePermissions } from '../../lib/permissions';
import {
  checkmarkCircleOutline,
  contrastOutline,
  linkOutline,
  logOutOutline,
  moonOutline,
  phonePortraitOutline,
  serverOutline,
  sunnyOutline,
  unlinkOutline,
} from 'ionicons/icons';
import { Capacitor } from '@capacitor/core';
import { HeroHeader } from '../../../components/HeroHeader';
import { BrandLogo } from '../../../components/Brand';
import { SyncPendingChip } from '../../components/SyncPendingChip';
import { APP_NAME, APP_VERSION } from '../../../config';
import { initials } from '../../../data/models';
import { useApp } from '../../context/AppContext';
import { shortServer } from '../../../lib/link';
import { STATUS_LABEL } from '../Link/Link';
import { THEME_LABEL, useThemeMode, type ThemeMode } from '../../../lib/theme';
import { useSession } from '../../../session/SessionContext';
import './Settings.css';
import { StoreSyncPill } from '../../components/StoreSyncPill';

// Dentro de la app nativa ya está instalada; en el navegador solo queda la indicación manual
const installed = Capacitor.isNativePlatform();

export default function Settings() {
  const { store, thisDevice, unlink, isLive, online, server, serverStatus } = useApp();
  const router = useIonRouter();
  const showAlert = useAppAlert();
  const [theme, setTheme] = useThemeMode();
  const { session, logout } = useSession();
  // Inventario no manda nada a la caja: no necesita vincular el celular
  const { sell } = usePermissions();

  const confirmLogout = () =>
    void showAlert({
      tone: 'warning',
      title: '¿Cerrar sesión?',
      message: thisDevice
        ? 'El celular sigue vinculado con la caja. Para volver a usarlo, inicia sesión otra vez.'
        : 'Para volver a usar el celular, inicia sesión otra vez.',
      primary: { text: 'Cerrar sesión', danger: true },
      secondary: 'Cancelar',
    }).then((ok) => ok && void logout());

  const confirmUnlink = () =>
    void showAlert({
      tone: 'warning',
      title: '¿Desvincular este celular?',
      message: `Dejará de enviar productos a ${store.register}. Para volver a usarlo tendrás que vincularlo de nuevo.`,
      primary: { text: 'Desvincular', danger: true },
      secondary: 'Cancelar',
    }).then((ok) => {
      if (!ok) return;
      unlink();
      router.push('/movil/vincular');
    });

  const registerLive = online && isLive('panel');

  return (
    <IonPage className="m-screen">
      <IonContent className="m-screen">
        <div className="m-col">
          <HeroHeader badge={<StoreSyncPill />} title="Ajustes">
            {/* Quién usa el celular */}
            <section className="set-me">
              <span className="set-me-avatar">{initials(session?.name || '?')}</span>
              <div className="set-me-info">
                <strong>{session?.name}</strong>
                <span>{session?.staffRole ?? 'Personal'} · {store.name}</span>
              </div>
            </section>
          </HeroHeader>
          <div className="set-body">
            {(sell || thisDevice) && (<>
            <h2 className="section-title">Este celular</h2>
            <section className="card set-phone">
              <div className="set-phone-head">
                <span className={`set-avatar ${thisDevice ? '' : 'is-off'}`}><IonIcon icon={phonePortraitOutline} /></span>
                <div className="set-device-info">
                  <strong>{thisDevice?.name ?? 'Sin vincular'}</strong>
                  {thisDevice && <span className="muted">{thisDevice.model}</span>}
                </div>
              </div>
              <ul className="set-facts">
                <li>
                  <span className="muted">Caja</span>
                  <span className={`set-status ${!thisDevice ? 'is-off' : registerLive ? 'is-on' : 'is-wait'}`}>
                    <span className="set-dot" />
                    {!thisDevice ? 'Ninguna' : registerLive ? `Conectado a ${store.register}` : `${store.register} sin respuesta`}
                  </span>
                </li>
                {server && thisDevice && (
                  <li>
                    <span className="muted">Servidor</span>
                    <span className="set-server">
                      <IonIcon icon={serverOutline} aria-hidden="true" />
                      <strong>{shortServer(server)}</strong>
                      <span className={`link-status is-${serverStatus}`}><span className="link-dot" />{STATUS_LABEL[serverStatus]}</span>
                    </span>
                  </li>
                )}
              </ul>
              {thisDevice ? (
                <IonButton expand="block" fill="outline" color="danger" className="btn-lg set-btn" onClick={confirmUnlink}>
                  <IonIcon slot="start" icon={unlinkOutline} />
                  Desvincular
                </IonButton>
              ) : (
                <IonButton expand="block" className="btn-lg set-btn" routerLink="/movil/vincular">
                  <IonIcon slot="start" icon={linkOutline} />
                  Vincular con la caja
                </IonButton>
              )}
            </section>
            </>)}

            <h2 className="section-title">Sincronización</h2>
            <div className="card set-sync">
              <SyncPendingChip />
              <p className="set-note">
                Si se va el internet puedes seguir escaneando, registrando productos y entradas. Todo se guarda en el
                celular y se sube solo cuando vuelve la conexión.
              </p>
            </div>

            <h2 className="section-title">Apariencia</h2>
            <div className="card set-theme-card">
              <IonSegment value={theme} onIonChange={(e) => setTheme(e.detail.value as ThemeMode)} className="set-theme" aria-label="Tema">
                {([['sistema', contrastOutline], ['claro', sunnyOutline], ['oscuro', moonOutline]] as const).map(([m, icon]) => (
                  <IonSegmentButton key={m} value={m} layout="icon-start">
                    <IonIcon icon={icon} />
                    <IonLabel>{THEME_LABEL[m]}</IonLabel>
                  </IonSegmentButton>
                ))}
              </IonSegment>
            </div>

            <h2 className="section-title">Aplicación</h2>
            <div className="card set-install">
              <BrandLogo size={46} />
              <div>
                <strong>{APP_NAME} {APP_VERSION}</strong>
                <p className="muted">
                  {installed ? 'Instalada en este celular.' : 'Para instalarla, abre el menú del navegador y elige “Agregar a pantalla de inicio”.'}
                </p>
              </div>
              {installed && <IonIcon icon={checkmarkCircleOutline} className="set-installed" />}
            </div>

            <IonButton expand="block" fill="outline" color="danger" className="btn-lg set-logout" onClick={confirmLogout}>
              <IonIcon slot="start" icon={logOutOutline} />
              Cerrar sesión
            </IonButton>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
}

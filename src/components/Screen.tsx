import { IonBackButton, IonButton, IonIcon } from '@ionic/react';
import { arrowBack, cloudOfflineOutline } from 'ionicons/icons';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { IsotipoMark } from './IsotipoMark';
import { SyncPill, type SyncPillState } from './SyncPill';
import './HeroHeader.css';
import './Screen.css';

// Piezas compartidas de las pantallas con encabezado azul (cliente y personal)

interface HeaderProps {
  title: string;
  status: SyncPillState;
  // Botón de regresar (pantallas secundarias): a dónde va si no hay historial
  back?: string;
  // Lo que se encima al encabezado: la cápsula (52 px de azul abajo), la foto del producto (96 px) o nada
  overlap?: 'capsula' | 'foto' | 'nada';
}

// Encabezado azul: la barra del título se queda fija arriba y la parte de abajo (donde se encima la cápsula o
// la foto) se desplaza con el contenido y pasa por debajo de la barra. Va dentro de IonContent.
export function ScreenHeader({ title, status, back, overlap = 'capsula' }: HeaderProps) {
  return (
    <>
      <header className={`sh is-${overlap}`}>
        <IsotipoMark className="sh-mark" />
        <div className="sh-row">
          {back && <IonBackButton className="sh-back" defaultHref={back} text="" icon={arrowBack} aria-label="Regresar" />}
          <h1>{title}</h1>
          <SyncPill state={status} />
        </div>
      </header>
      {overlap !== 'nada' && <div className={`sh-ext is-${overlap}`} aria-hidden="true" />}
    </>
  );
}

// Cápsula blanca encimada al encabezado: ícono (o avatar), texto y, opcional, un dato a la derecha
export function HeaderCapsule({ icon, avatar, text, data }: { icon?: string; avatar?: ReactNode; text: ReactNode; data?: ReactNode }) {
  return (
    <div className="hcap">
      <span className={`hcap-icon ${avatar ? 'is-avatar' : ''}`}>{avatar ?? (icon && <IonIcon icon={icon} aria-hidden="true" />)}</span>
      <span className="hcap-text">{text}</span>
      {data != null && <span className="hcap-data">{data}</span>}
    </div>
  );
}

export const OFFLINE_TEXT = 'Sin conexión. Tus cambios se guardan y se envían a la web al reconectar.';
const NOTICE_LEAVE_MS = 200;

// Aviso ámbar: solo existe sin conexión; al reconectar se desvanece (~200 ms) y sale del DOM
export function OfflineNotice({ show, text = OFFLINE_TEXT }: { show: boolean; text?: string }) {
  const [mounted, setMounted] = useState(show);
  useEffect(() => {
    if (show) {
      setMounted(true);
      return;
    }
    const t = window.setTimeout(() => setMounted(false), NOTICE_LEAVE_MS);
    return () => window.clearTimeout(t);
  }, [show]);
  if (!mounted) return null;
  return (
    <p className={`offline-notice ${show ? '' : 'is-leaving'}`} role="status" aria-live="polite">
      <IonIcon icon={cloudOfflineOutline} aria-hidden="true" />
      {text}
    </p>
  );
}

// Botón principal: degradado azul con sombra (acepta todo lo de IonButton: routerLink, disabled…)
export function PrimaryButton({ className = '', ...props }: ComponentProps<typeof IonButton>) {
  return <IonButton {...props} className={`btn-primary ${className}`} />;
}

// Estado vacío grande: círculo con ícono, título, texto y acción
export function ScreenEmpty({ icon, title, text, action }: { icon: string; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="screen-empty">
      <span className="screen-empty-icon">
        <IonIcon icon={icon} aria-hidden="true" />
      </span>
      <h2>{title}</h2>
      <p>{text}</p>
      {action}
    </div>
  );
}

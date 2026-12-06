import type { ReactNode } from 'react';
import { ConnectionBadge, OfflineBar } from './ConnectionBadge';
import { IsotipoMark } from './IsotipoMark';
import './HeroHeader.css';

interface Props {
  title: string;
  children?: ReactNode;
  offlineMessage?: string;
  // Píldora a la derecha del título (por omisión, la de conexión) y si se muestra la barra de sin conexión
  badge?: ReactNode;
  offlineBar?: boolean;
}

// Encabezado azul de las pantallas del celular (Escáner y Actividad): título, conexión y, opcional,
// una tarjeta debajo. Va dentro del contenido y se desplaza con la página.
export function HeroHeader({ title, children, offlineMessage, badge, offlineBar = true }: Props) {
  return (
    <>
      {offlineBar && <OfflineBar message={offlineMessage} />}
      <header className="m-hero">
        <IsotipoMark className="m-hero-mark" />
        <div className="m-hero-top">
          <h1>{title}</h1>
          {badge ?? <ConnectionBadge />}
        </div>
        {children}
      </header>
    </>
  );
}

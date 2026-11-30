import { IonIcon } from '@ionic/react';
import { useState } from 'react';
import { categoryColor, initials, type Product } from '../data/models';
import { photoUrl } from '../lib/server';

// Sin foto (o si no carga) se muestran las iniciales, o `fallbackIcon` si se pasa; nunca el ícono de imagen rota
export function ProductThumb({ product, size = 40, fallbackIcon }: { product: Pick<Product, 'name' | 'category' | 'photo'>; size?: number; fallbackIcon?: string }) {
  const color = categoryColor(product.category);
  const [broken, setBroken] = useState<string>();
  const photo = product.photo && product.photo !== broken ? product.photo : undefined;
  return (
    <span
      className="pthumb"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * (fallbackIcon && !photo ? 0.45 : 0.34)),
        color: `color-mix(in srgb, ${color} 75%, var(--ion-text-color))`,
        background: `color-mix(in srgb, ${color} 16%, var(--t-surface))`,
      }}
      aria-hidden="true"
    >
      {photo ? <img src={photoUrl(photo)} alt="" onError={() => setBroken(photo)} /> : fallbackIcon ? <IonIcon icon={fallbackIcon} /> : initials(product.name)}
    </span>
  );
}

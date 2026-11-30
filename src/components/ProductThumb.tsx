import { useState } from 'react';
import { categoryColor, initials, type Product } from '../data/models';

export function ProductThumb({ product, size = 40 }: { product: Pick<Product, 'name' | 'category' | 'photo'>; size?: number }) {
  const color = categoryColor(product.category);
  // Si la foto no carga se muestran las iniciales, nunca el ícono de imagen rota del navegador
  const [broken, setBroken] = useState<string>();
  const photo = product.photo && product.photo !== broken ? product.photo : undefined;
  return (
    <span
      className="pthumb"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.34),
        color: `color-mix(in srgb, ${color} 75%, var(--ion-text-color))`,
        background: `color-mix(in srgb, ${color} 16%, var(--t-surface))`,
      }}
      aria-hidden="true"
    >
      {photo ? <img src={photo} alt="" onError={() => setBroken(photo)} /> : initials(product.name)}
    </span>
  );
}

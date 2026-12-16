import React, { useState } from 'react';

const CATEGORY_STUDIO_PHOTO = {
  'atta-rice-dal': 'https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_500/v1797407126/yug-provision/site/site_cat-atta-dal.jpg',
  'oil-ghee-masala': 'https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_500/v1797407129/yug-provision/site/site_cat-oil-ghee.jpg',
  'dairy-bread': 'https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_500/v1797407127/yug-provision/site/site_cat-dairy.jpg',
  'snacks-biscuits': 'https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_500/v1797407133/yug-provision/site/site_cat-snacks.jpg',
  'tea-drinks': 'https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_500/v1797407134/yug-provision/site/site_cat-tea-drinks.jpg',
  'sugar-salt-dryfruits': 'https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_500/v1797407128/yug-provision/site/site_cat-dryfruits.jpg',
  'personal-care': 'https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_500/v1797407130/yug-provision/site/site_cat-personal-clean.jpg',
  'cleaning-laundry': 'https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_500/v1797407130/yug-provision/site/site_cat-personal-clean.jpg',
  'pooja-festive': 'https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_500/v1797407131/yug-provision/site/site_cat-pooja.jpg',
  'combos': 'https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_500/v1797407139/yug-provision/site/site_rashan-combo.jpg',
};

export function getCategoryStudioImage(slug) {
  return CATEGORY_STUDIO_PHOTO[slug] || CATEGORY_STUDIO_PHOTO['atta-rice-dal'];
}

export default function ProductThumb({ product, className = 'w-full h-36', blendMultiply = true }) {
  const [imgErr, setImgErr] = useState(false);
  const src = !imgErr && product.image_url ? product.image_url : getCategoryStudioImage(product.category_slug);

  return (
    <div className={`relative overflow-hidden flex items-center justify-center ${className}`}>
      <img
        src={src}
        alt={product.name}
        onError={() => setImgErr(true)}
        className={`w-full h-full object-contain p-2 transition-transform duration-300 group-hover:scale-105 ${
          blendMultiply ? 'mix-blend-multiply' : ''
        }`}
        loading="lazy"
      />
    </div>
  );
}

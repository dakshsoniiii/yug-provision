import React, { useState } from 'react';

const CATEGORY_STUDIO_PHOTO = {
  'atta-rice-dal': '/images/cat-atta-dal.jpg',
  'oil-ghee-masala': '/images/cat-oil-ghee.jpg',
  'dairy-bread': '/images/cat-dairy.jpg',
  'snacks-biscuits': '/images/cat-snacks.jpg',
  'tea-drinks': '/images/cat-tea-drinks.jpg',
  'sugar-salt-dryfruits': '/images/cat-dryfruits.jpg',
  'personal-care': '/images/cat-personal-clean.jpg',
  'cleaning-laundry': '/images/cat-personal-clean.jpg',
  'pooja-festive': '/images/cat-pooja.jpg',
  'combos': '/images/rashan-combo.jpg',
};

export function getCategoryStudioImage(slug) {
  return CATEGORY_STUDIO_PHOTO[slug] || '/images/cat-atta-dal.jpg';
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

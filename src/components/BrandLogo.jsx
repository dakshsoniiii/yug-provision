import React from 'react';

export default function BrandLogo({ variant = 'dark', size = 'md' }) {
  const heightCls =
    size === 'lg'
      ? 'h-24 sm:h-32 md:h-36'
      : size === 'sm'
      ? 'h-12 sm:h-14'
      : 'h-14 sm:h-16';

  return (
    <div
      className={`inline-flex items-center select-none shrink-0 ${
        variant === 'light' ? 'px-4 py-2 rounded-2xl bg-[#013d35] shadow-sm' : ''
      }`}
    >
      <img
        src="https://res.cloudinary.com/dlrmxox6q/image/upload/f_auto,q_auto,w_420/v1797407124/yug-provision/site/site_logo.png"
        alt="Yug Provision — Kirana & Daily Needs"
        className={`${heightCls} w-auto object-contain drop-shadow-sm`}
      />
    </div>
  );
}

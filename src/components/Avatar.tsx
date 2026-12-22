import { useState } from 'react';

interface AvatarProps {
  src: string;
  name: string;
  className?: string;
}

export function Avatar({ src, name, className = 'w-10 h-10' }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={`${name} profil fotoğrafı`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${className} rounded-full object-cover border border-light-outline-variant shrink-0 bg-light-surface-container`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${className} rounded-full shrink-0 bg-light-secondary-container text-light-on-secondary-container border border-light-outline-variant flex items-center justify-center font-semibold text-sm`}
    >
      {initials || 'AY'}
    </div>
  );
}

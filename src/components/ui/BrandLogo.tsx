import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 36,
  className = '',
}) => {
  return (
    <div
      className={`shrink-0 overflow-hidden rounded-xl border border-[var(--cm-border)] bg-[#06080D] shadow-[var(--cm-shadow-sm)] ${className}`}
      style={{width: size, height: size}}
    >
      <img
        src="/classmate-logo.png"
        alt="ClassMate"
        referrerPolicy="no-referrer"
        className="cm-brand-logo h-full w-full object-cover select-none"
        draggable={false}
      />
    </div>
  );
};

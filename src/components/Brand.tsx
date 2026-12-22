import { useId } from 'react';

export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role="img"
      aria-label="练迹标志"
    >
      <rect width="40" height="40" rx="12.5" fill="currentColor" />
      <path
        d="M12.2 10.5v18.2h15.1"
        fill="none"
        stroke="#D7F36A"
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="27.7" cy="12" r="3.4" fill="#D7F36A" />
      <path
        d="M18.2 17.8h9.1"
        fill="none"
        stroke="#F4F1EA"
        strokeOpacity=".42"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Brand({ onClick }: { onClick?: () => void }) {
  const content = (
    <>
      <BrandMark size={38} />
      <span className="brand-word">
        练迹
        <small>LIANJI</small>
      </span>
    </>
  );
  return onClick ? (
    <button type="button" className="brand brand-button" onClick={onClick} aria-label="练迹首页">
      {content}
    </button>
  ) : (
    <div className="brand">{content}</div>
  );
}

export function AnimatedOrb() {
  const id = useId().replace(/:/g, '');
  return (
    <svg className="welcome-orb" viewBox="0 0 320 320" aria-hidden="true">
      <defs>
        <radialGradient id={`orb-${id}`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#ECFFA5" />
          <stop offset="55%" stopColor="#D7F36A" />
          <stop offset="100%" stopColor="#B3DB3F" />
        </radialGradient>
      </defs>
      <circle cx="160" cy="160" r="126" fill={`url(#orb-${id})`} />
      <circle cx="160" cy="160" r="151" fill="none" stroke="#151B16" strokeOpacity=".13" strokeDasharray="2 9" />
      <circle cx="160" cy="160" r="104" fill="none" stroke="#151B16" strokeOpacity=".13" />
      <path d="M76 190c30 0 39-57 69-66s48 38 84 27" fill="none" stroke="#151B16" strokeWidth="6" strokeLinecap="round" />
      <circle cx="229" cy="151" r="9" fill="#151B16" />
      <path d="M76 190v22M229 151v24" stroke="#151B16" strokeOpacity=".32" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

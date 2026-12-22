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
      <defs>
        <linearGradient id="lianji-brand-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#32ade6" />
          <stop offset="1" stopColor="#5e5ce6" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12.5" fill="url(#lianji-brand-gradient)" />
      <path
        d="M12.2 10.5v18.2h15.1"
        fill="none"
        stroke="#E8F8FF"
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="27.7" cy="12" r="3.4" fill="#E8F8FF" />
      <path
        d="M18.2 17.8h9.1"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity=".48"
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

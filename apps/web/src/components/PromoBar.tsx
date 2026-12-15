export default function PromoBar() {
  return (
    <div
      id="promo-bar"
      className="hidden relative overflow-hidden text-white"
      style={
        { background: 'linear-gradient(90deg,#0B1F3A 0%,#0066CC 55%,#E60000 100%)' } as React.CSSProperties
      }
    />
  );
}

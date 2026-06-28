export default function BlgnLogo({ size = 24, className = '' }) {
  return (
    <img
      src="./solarislogo.png"
      alt="BLGN"
      width={size}
      height={size}
      className={className}
      style={{ objectFit: 'contain', borderRadius: 4 }}
      draggable={false}
    />
  );
}

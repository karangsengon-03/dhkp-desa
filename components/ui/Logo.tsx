/** Logo "Petak Lunas": empat petak tanah, satu sudah dicentang. Sumber ikon: public/icons/logo.svg */
export function Logo({ size = 32, ring = false }: { size?: number; ring?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/icons/logo.svg" alt="" width={size} height={size}
      style={{
        display: 'block', flexShrink: 0, borderRadius: size * 0.22,
        // Di atas latar hijau pekat logo perlu garis tepi agar tidak menyatu
        boxShadow: ring ? '0 0 0 1.5px rgba(255,255,255,0.35)' : undefined,
      }}
    />
  );
}

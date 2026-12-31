import { ImageResponse } from 'next/og';
import { ambilToko } from '@/isi/ambil-toko';

export const revalidate = 3600;
const terang = (w: string) => [1, 3, 5].reduce((a, i, n) => a + parseInt(w.slice(i, i + 2), 16) * [0.299, 0.587, 0.114][n]!, 0) > 150;

/** Gambar pratinjau di WA buat toko yang belum punya foto: nama tokonya di atas warna toko itu sendiri. */
export async function GET(_: Request, { params }: { params: Promise<{ nama: string }> }) {
  const h = await ambilToko((await params).nama);
  if (!h) return new Response(null, { status: 404 });
  const { title, tagline, theme } = h.content, alas = /^#[0-9a-f]{6}$/i.test(theme.primary) ? theme.primary : '#065f46', tinta = terang(alas) ? '#10231c' : '#ffffff';
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 80, background: alas, color: tinta }}>
      <div style={{ fontSize: title.length > 24 ? 84 : 116, fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.03em' }}>{title}</div>
      <div style={{ fontSize: 42, marginTop: 32, opacity: 0.85 }}>{tagline || 'Belanja langsung di sini'}</div>
    </div>,
    { width: 1200, height: 630, headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' } },
  );
}

import type { MetadataRoute } from 'next';
import { ALAMAT } from '@bantu/data/pengaturan';

export default function robots(): MetadataRoute.Robots { return { rules: { userAgent: '*', allow: '/' }, sitemap: `${ALAMAT.web}/sitemap.xml` }; }

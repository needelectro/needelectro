import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin/',
          '/api/',
          '/customer/',
          '/technician/',
          '/cart',
          '/checkout',
          '/search',
          '/auth/',
          '/login',
          '/register',
          '/account',
          '/orders',
          '/offline',
        ],
      },
    ],
    sitemap: 'https://www.needelectro.store/sitemap.xml',
  };
}

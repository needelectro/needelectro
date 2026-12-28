import { MetadataRoute } from 'next';
import prisma from '@/lib/db';
import { BANGLADESH_DISTRICTS } from '@/lib/data/districts';
import { BLOG_GUIDES } from '@/lib/data/blogGuides';

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://www.needelectro.store';
  const now = new Date();

  // 1. Core Static & Policy Pages
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${baseUrl}/shop`, lastModified: now, changeFrequency: 'daily', priority: 0.95 },
    { url: `${baseUrl}/categories`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/moulvibazar-showroom`, lastModified: now, changeFrequency: 'weekly', priority: 0.95 },
    { url: `${baseUrl}/blog`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${baseUrl}/services`, lastModified: now, changeFrequency: 'daily', priority: 0.85 },
    { url: `${baseUrl}/locations`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${baseUrl}/emi`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/delivery-policy`, lastModified: now, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${baseUrl}/warranty`, lastModified: now, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${baseUrl}/faq`, lastModified: now, changeFrequency: 'weekly', priority: 0.75 },
    { url: `${baseUrl}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/software`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${baseUrl}/technicians`, lastModified: now, changeFrequency: 'weekly', priority: 0.65 },
    { url: `${baseUrl}/training`, lastModified: now, changeFrequency: 'weekly', priority: 0.65 },
    { url: `${baseUrl}/verify-certificate`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/become-a-technician`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/become-a-seller`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/policies/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/policies/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/policies/refund`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/policies/service`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];

  // 2. Active Approved Products
  let productRoutes: MetadataRoute.Sitemap = [];
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true, approvalStatus: 'APPROVED' },
      select: { slug: true, updatedAt: true },
    });
    productRoutes = products.map((p: { slug: string; updatedAt: Date }) => ({
      url: `${baseUrl}/product/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: 'weekly',
      priority: 0.85,
    }));
  } catch (err) {
    console.error('Error fetching products for sitemap:', err);
  }

  // 3. All 24 Official Product Categories (in standardized order)
  let categoryRoutes: MetadataRoute.Sitemap = [];
  try {
    const categories = await prisma.productCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      select: { slug: true },
    });
    categoryRoutes = categories.map((c: { slug: string }) => ({
      url: `${baseUrl}/category/${c.slug}`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.85,
    }));
  } catch (err) {
    console.error('Error fetching categories for sitemap:', err);
  }

  // 4. Active Services
  let serviceRoutes: MetadataRoute.Sitemap = [];
  try {
    const services = await prisma.service.findMany({
      where: { isActive: true },
      select: { slug: true, updatedAt: true },
    });
    serviceRoutes = services.map((s: { slug: string; updatedAt: Date }) => ({
      url: `${baseUrl}/services/${s.slug}`,
      lastModified: s.updatedAt,
      changeFrequency: 'weekly',
      priority: 0.75,
    }));
  } catch (err) {
    console.error('Error fetching services for sitemap:', err);
  }

  // 5. Buying Guides & Blog Articles
  const blogRoutes: MetadataRoute.Sitemap = BLOG_GUIDES.map((g) => ({
    url: `${baseUrl}/blog/${g.slug}`,
    lastModified: new Date(g.updatedAt),
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  // 6. Verified 64 Districts
  const districtRoutes: MetadataRoute.Sitemap = BANGLADESH_DISTRICTS
    .filter((d) => d.isPublished)
    .map((d) => ({
      url: `${baseUrl}/locations/${d.slug}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: d.slug === 'moulvibazar' ? 0.9 : 0.7,
    }));

  return [
    ...staticRoutes,
    ...categoryRoutes,
    ...productRoutes,
    ...blogRoutes,
    ...serviceRoutes,
    ...districtRoutes,
  ];
}

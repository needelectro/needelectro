import React from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import prisma from '@/lib/db';
import ProductDetailClient from './ProductDetailClient';
import { BUSINESS_CONFIG } from '@/lib/config/business';

export const revalidate = 120;

interface ProductPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await prisma.product.findUnique({
    where: { slug },
    include: { category: true, brand: true },
  });

  if (!product || !product.isActive || product.approvalStatus !== 'APPROVED') {
    return {
      title: 'Product Not Found',
      robots: { index: false, follow: false },
    };
  }

  const effectivePrice = product.discountPrice ?? product.price;
  const brandPrefix = product.brand?.name && !product.name.toLowerCase().includes(product.brand.name.toLowerCase())
    ? `${product.brand.name} `
    : '';
  const title = `${brandPrefix}${product.name} Price in Bangladesh`;
  const description = `Buy ${brandPrefix}${product.name} in Bangladesh at NEED ELECTRO for ৳${effectivePrice.toLocaleString('en-BD')}. ${product.warrantyPeriodMonths} months warranty, quality-tested at our Moulvibazar showroom with nationwide 64-district delivery.`;
  const canonicalUrl = `https://www.needelectro.store/product/${product.slug}`;
  const images = product.images ? product.images.split(',').map((s) => s.trim()).filter(Boolean) : [];
  const primaryImage = images[0] || 'https://www.needelectro.store/brand/needelectro-logo.png';

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${title} | NEED ELECTRO`,
      description,
      url: canonicalUrl,
      type: 'website',
      images: [
        {
          url: primaryImage,
          alt: product.name,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | NEED ELECTRO`,
      description,
      images: [primaryImage],
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      category: true,
      brand: true,
      reviews: {
        where: { isApproved: true },
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: { customer: { include: { user: { select: { name: true } } } } },
      },
    },
  });

  if (!product || !product.isActive || product.approvalStatus !== 'APPROVED') {
    notFound();
  }

  const imageList = product.images
    ? product.images.split(',').map((s) => s.trim()).filter(Boolean)
    : [];
  let parsedSpecs: Record<string, any> = {};
  if (product.specifications) {
    try {
      parsedSpecs = JSON.parse(product.specifications);
    } catch {
      parsedSpecs = {};
    }
  }

  const formattedProduct = {
    ...product,
    images: imageList,
    specifications: parsedSpecs,
  };

  const effectivePrice = product.discountPrice ?? product.price;
  const canonicalUrl = `https://www.needelectro.store/product/${product.slug}`;
  const nextYear = new Date().getFullYear() + 1;

  // Genuine reviews only — NEVER fabricate ratings
  const approvedReviews = product.reviews || [];
  const hasGenuineReviews = approvedReviews.length > 0;
  const avgRating = hasGenuineReviews
    ? Number(
        (
          approvedReviews.reduce((acc, r) => acc + (r.rating || 0), 0) /
          approvedReviews.length
        ).toFixed(1)
      )
    : null;

  // Structured Data: Product + Offer (+ genuine Review/AggregateRating only when real reviews exist)
  const productSchema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    model: product.name,
    image: imageList.length > 0 ? imageList : ['https://www.needelectro.store/brand/needelectro-logo.png'],
    description: product.shortDescription || product.description,
    sku: product.sku,
    brand: {
      '@type': 'Brand',
      name: product.brand?.name || 'NEED ELECTRO',
    },
    offers: {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: 'BDT',
      price: effectivePrice,
      priceValidUntil: `${nextYear}-12-31`,
      itemCondition:
        product.condition === 'REFURBISHED'
          ? 'https://schema.org/RefurbishedCondition'
          : 'https://schema.org/NewCondition',
      availability:
        product.stock > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      seller: {
        '@type': 'Organization',
        name: 'NEED ELECTRO',
      },
    },
  };

  if (hasGenuineReviews && avgRating !== null) {
    productSchema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: avgRating,
      reviewCount: approvedReviews.length,
    };
    productSchema.review = approvedReviews.slice(0, 5).map((r) => ({
      '@type': 'Review',
      author: {
        '@type': 'Person',
        name: r.customer?.user?.name || 'Verified Customer',
      },
      datePublished: r.createdAt.toISOString().split('T')[0],
      reviewBody: r.comment,
      reviewRating: {
        '@type': 'Rating',
        ratingValue: r.rating,
        bestRating: 5,
        worstRating: 1,
      },
    }));
  }

  // Structured Data: BreadcrumbList
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: 'https://www.needelectro.store',
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Shop',
        item: 'https://www.needelectro.store/shop',
      },
      ...(product.category
        ? [
            {
              '@type': 'ListItem',
              position: 3,
              name: product.category.name,
              item: `https://www.needelectro.store/category/${product.category.slug}`,
            },
            {
              '@type': 'ListItem',
              position: 4,
              name: product.name,
              item: canonicalUrl,
            },
          ]
        : [
            {
              '@type': 'ListItem',
              position: 3,
              name: product.name,
              item: canonicalUrl,
            },
          ]),
    ],
  };

  const productFaqs = [
    {
      q: `What is the price of ${product.name} in Bangladesh?`,
      a: `The current price of ${product.name} at NEED ELECTRO is ৳${effectivePrice.toLocaleString('en-BD')}.`,
    },
    {
      q: `Does ${product.name} include a warranty?`,
      a: `Yes, this product comes with ${product.warrantyPeriodMonths} months warranty tracked digitally by serial number, plus our 7-day replacement assurance for defective or DOA units.`,
    },
    {
      q: `Can I buy ${product.name} with nationwide delivery or showroom pickup?`,
      a: `Yes. You can order online for delivery across all 64 districts of Bangladesh (৳60 inside Moulvibazar in 24–48 hrs; ৳120 nationwide in 3–5 days) or inspect and collect it at our showroom: ${BUSINESS_CONFIG.showroom.fullAddress}.`,
    },
  ];

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: productFaqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  // Fetch related products from same category
  let relatedProducts: any[] = [];
  try {
    relatedProducts = await prisma.product.findMany({
      where: {
        categoryId: product.categoryId,
        id: { not: product.id },
        isActive: true,
        approvalStatus: 'APPROVED',
      },
      take: 4,
      include: {
        category: true,
        brand: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  } catch (err) {
    console.warn('[ProductDetailPage] Related products fetch warning:', err);
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <ProductDetailClient
        product={formattedProduct}
        relatedProducts={relatedProducts}
        productFaqs={productFaqs}
      />
    </>
  );
}

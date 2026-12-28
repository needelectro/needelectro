import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { BLOG_GUIDES, getBlogGuideBySlug } from '@/lib/data/blogGuides';
import { ChevronRight, Clock, Calendar, HelpCircle, ArrowRight } from 'lucide-react';

interface BlogArticleProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return BLOG_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: BlogArticleProps): Promise<Metadata> {
  const { slug } = await params;
  const guide = getBlogGuideBySlug(slug);
  if (!guide) {
    return { title: 'Guide Not Found' };
  }
  const url = `https://www.needelectro.store/blog/${guide.slug}`;
  return {
    title: { absolute: guide.metaTitle },
    description: guide.metaDescription,
    alternates: { canonical: url },
    openGraph: {
      title: guide.metaTitle,
      description: guide.metaDescription,
      url,
      type: 'article',
      publishedTime: guide.publishedAt,
      modifiedTime: guide.updatedAt,
    },
  };
}

export default async function BlogArticlePage({ params }: BlogArticleProps) {
  const { slug } = await params;
  const guide = getBlogGuideBySlug(slug);
  if (!guide) {
    notFound();
  }

  const canonicalUrl = `https://www.needelectro.store/blog/${guide.slug}`;
  const relatedGuides = BLOG_GUIDES.filter((g) => g.slug !== guide.slug).slice(0, 3);

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: guide.title,
    description: guide.metaDescription,
    datePublished: guide.publishedAt,
    dateModified: guide.updatedAt,
    author: {
      '@type': 'Organization',
      name: 'NEED ELECTRO',
      url: 'https://www.needelectro.store',
    },
    publisher: {
      '@type': 'Organization',
      name: 'NEED ELECTRO',
      logo: {
        '@type': 'ImageObject',
        url: 'https://www.needelectro.store/brand/needelectro-logo.png',
      },
    },
    mainEntityOfPage: canonicalUrl,
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.needelectro.store' },
      { '@type': 'ListItem', position: 2, name: 'Buying Guides', item: 'https://www.needelectro.store/blog' },
      { '@type': 'ListItem', position: 3, name: guide.title, item: canonicalUrl },
    ],
  };

  const faqSchema =
    guide.faqs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: guide.faqs.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }
      : null;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
        <Link href="/" className="hover:text-brand-600 transition">Home</Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <Link href="/blog" className="hover:text-brand-600 transition">Buying Guides</Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="text-slate-900 font-semibold line-clamp-1">{guide.title}</span>
      </nav>

      {/* Article Header */}
      <header className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          <span className="font-bold text-brand-700 bg-brand-50 px-3 py-1 rounded-full">
            {guide.category}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> {guide.readTime}
          </span>
          <span className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" /> Updated {guide.updatedAt}
          </span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-black text-slate-950 leading-tight">
          {guide.title}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">{guide.excerpt}</p>
      </header>

      {/* Body Sections */}
      <article className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 space-y-8">
        {guide.sections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              {section.heading}
            </h2>
            {section.paragraphs.map((p, idx) => (
              <p key={idx} className="text-sm text-slate-700 leading-relaxed">
                {p}
              </p>
            ))}
            {section.bullets && section.bullets.length > 0 && (
              <ul className="list-disc list-inside space-y-2 text-sm text-slate-700 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                {section.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        {/* Contextual CTA */}
        <div className="p-5 rounded-2xl bg-brand-50 border border-brand-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-black text-slate-900">
              Explore {guide.relatedCategoryName} at NEED ELECTRO
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Verified hardware, transparent BDT prices, and nationwide delivery from MR Plaza, Shop No: 4, Kusumbag, Moulvibazar.
            </p>
          </div>
          <Link
            href={`/category/${guide.relatedCategorySlug}`}
            className="btn-primary text-xs py-2.5 px-4 inline-flex items-center gap-1.5 shrink-0"
          >
            Browse Category <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </article>

      {/* FAQs */}
      {guide.faqs.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-black text-slate-900">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {guide.faqs.map((faq) => (
              <div key={faq.q} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-1.5">
                <h3 className="text-sm font-bold text-slate-900 flex items-start gap-2">
                  <HelpCircle className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                  <span>{faq.q}</span>
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pl-6">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Related Guides */}
      <section className="pt-6 border-t border-slate-200 space-y-4">
        <h2 className="text-base font-black text-slate-900">More Buying Guides</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {relatedGuides.map((g) => (
            <Link
              key={g.slug}
              href={`/blog/${g.slug}`}
              className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-brand-400 transition space-y-1.5"
            >
              <span className="text-[10px] font-bold text-brand-600 uppercase">{g.category}</span>
              <h3 className="text-xs font-bold text-slate-900 leading-snug">{g.title}</h3>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

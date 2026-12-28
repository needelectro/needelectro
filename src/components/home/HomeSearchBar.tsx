'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';

export default function HomeSearchBar() {
  const router = useRouter();
  const [query, setQuery] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/shop?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/shop');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-xl mx-auto flex items-center gap-2 bg-white/95 backdrop-blur-xl p-1.5 rounded-2xl border border-slate-200 shadow-lg shadow-brand-500/10"
      role="search"
      aria-label="Search NEED ELECTRO products"
    >
      <div className="relative flex-1 flex items-center">
        <Search className="w-4 h-4 text-slate-400 ml-3 shrink-0" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search HP EliteBook, Dell Latitude, Surface, CCTV, routers..."
          className="w-full px-3 py-2 text-xs sm:text-sm bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-hidden"
        />
      </div>
      <button
        type="submit"
        className="btn-primary text-xs py-2.5 px-5 rounded-xl shrink-0"
      >
        Search
      </button>
    </form>
  );
}

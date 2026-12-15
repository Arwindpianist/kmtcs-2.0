'use client';

import Link from 'next/link';
import { Badge } from '@/app/components/ui/badge';
import { Button } from '@/app/components/ui/button';
import ContactCTA from '@/app/components/ContactCTA';
import type { NewsContentBlock, NewsRecord } from '@/app/lib/db/newsRepository';

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function NewsBlocks({ blocks }: { blocks: NewsContentBlock[] }) {
  return (
    <div className="space-y-5">
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          return (
            <h2 key={`heading-${index}`} className="text-xl font-bold text-foreground leading-snug">
              {block.text}
            </h2>
          );
        }

        if (block.type === 'paragraph') {
          return (
            <p
              key={`paragraph-${index}`}
              className="text-base text-muted-foreground leading-relaxed whitespace-pre-line"
            >
              {block.text}
            </p>
          );
        }

        return (
          <figure key={`image-${index}`} className="space-y-2">
            <div className="overflow-hidden rounded-lg border border-border/70 bg-muted">
              <img
                src={block.url}
                alt={block.caption || ''}
                className="w-full max-h-72 object-cover"
              />
            </div>
            {block.caption ? (
              <figcaption className="text-sm text-muted-foreground text-center">
                {block.caption}
              </figcaption>
            ) : null}
          </figure>
        );
      })}
    </div>
  );
}

export default function NewsDetailClient({ post }: { post: NewsRecord }) {
  return (
    <main className="bg-background">
      <article className="container mx-auto px-4 py-4 sm:py-6">
        <div className="max-w-3xl mx-auto">
          <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2 h-8 px-2 text-muted-foreground">
            <Link href="/news">← Back to News</Link>
          </Button>

          <div className="flex flex-wrap items-center gap-2 mb-2">
            <Badge variant="outline">News</Badge>
            <time className="text-sm text-muted-foreground">
              Published {formatDate(post.published_at)}
            </time>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground leading-snug mb-3">
            {post.title}
          </h1>

          {post.cover_image_url ? (
            <div className="mb-4 overflow-hidden rounded-lg border border-border/70 bg-muted">
              <img
                src={post.cover_image_url}
                alt=""
                className="h-48 sm:h-56 w-full object-cover"
              />
            </div>
          ) : null}

          <p className="text-base text-muted-foreground leading-relaxed mb-5 pb-5 border-b border-border/60">
            {post.summary}
          </p>

          <NewsBlocks blocks={post.content_blocks} />
        </div>
      </article>

      <ContactCTA />
    </main>
  );
}

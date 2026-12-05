import * as React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { InlineMarkdown, stripInlineMarkdown } from './InlineMarkdown';
import { BLOG_ARTICLES } from '@/lib/blog/articles';

describe('InlineMarkdown', () => {
  it('renders nested bold, links, and inline code without infinite recursion', () => {
    const html = renderToStaticMarkup(
      React.createElement(InlineMarkdown, {
        text: 'Keep **100% revenue** with [BookTurfly](/for-owners), **[direct UPI](/blog/razorpay-direct-upi-settlement-indian-turf-owners)**, and `0%` commission.',
      })
    );
    expect(html).toContain('<strong');
    expect(html).toContain('href="/for-owners"');
    expect(html).toContain('href="/blog/razorpay-direct-upi-settlement-indian-turf-owners"');
    expect(html).toContain('<code');
    expect(html).toContain('0%');
  });

  it('safely strips unsafe javascript: links while allowing https:// links', () => {
    const html = renderToStaticMarkup(
      React.createElement(InlineMarkdown, {
        text: '[Bad](javascript:alert(1)) and [Good](https://bookturfly.in)',
      })
    );
    expect(html).not.toContain('javascript:');
    expect(html).toContain('Bad');
    expect(html).toContain('href="https://bookturfly.in"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('renders every paragraph, step, table cell, callout, takeaway, and FAQ across all 18 articles quickly', () => {
    const started = Date.now();
    let renderedCount = 0;

    for (const article of BLOG_ARTICLES) {
      const texts: string[] = [
        article.keyTakeaway,
        ...article.takeaways,
        ...article.faqs.flatMap((f) => [f.question, f.answer]),
      ];

      for (const section of article.sections) {
        texts.push(...section.paragraphs);
        if (section.bullets) texts.push(...section.bullets);
        if (section.steps) {
          for (const step of section.steps) {
            texts.push(step.title, step.detail);
          }
        }
        if (section.table) {
          for (const row of section.table.rows) {
            texts.push(...row);
          }
        }
        if (section.callout) {
          texts.push(section.callout.title, section.callout.body);
        }
      }

      for (const text of texts) {
        const html = renderToStaticMarkup(React.createElement(InlineMarkdown, { text }));
        expect(html.length).toBeGreaterThan(0);
        expect(stripInlineMarkdown(text)).not.toContain('**');
        renderedCount += 1;
      }
    }

    expect(renderedCount).toBeGreaterThan(200);
    expect(Date.now() - started).toBeLessThan(5_000);
  });
});

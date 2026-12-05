'use client';

import * as React from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Link2,
  List,
  MessageCircle,
  MessageSquareText,
} from 'lucide-react';
import { toast } from 'sonner';
import { trackVercelEvent } from '@/lib/analytics/vercel';
import { cn } from '@/lib/utils';

export function ArticleReadingProgress() {
  const [progress, setProgress] = React.useState(0);

  React.useEffect(() => {
    let frame = 0;

    const update = () => {
      const articleEl = document.getElementById('article-content');
      if (articleEl) {
        const rect = articleEl.getBoundingClientRect();
        const total = Math.max(1, articleEl.offsetHeight - window.innerHeight * 0.65);
        const passed = Math.max(0, -rect.top + window.innerHeight * 0.15);
        setProgress(Math.min(100, Math.max(0, (passed / total) * 100)));
        return;
      }

      const root = document.documentElement;
      const maxScroll = Math.max(1, root.scrollHeight - window.innerHeight);
      setProgress(Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100)));
    };

    const scheduleUpdate = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-transparent"
      aria-hidden="true"
    >
      <div
        className="h-full bg-[#14533C] transition-[width] duration-75 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

export interface TocItem {
  id: string;
  title: string;
}

export interface TableOfContentsProps {
  items: TocItem[];
  variant?: 'sidebar' | 'mobile' | 'responsive';
  className?: string;
}

export function TableOfContents({
  items,
  variant = 'responsive',
  className,
}: TableOfContentsProps) {
  const [activeId, setActiveId] = React.useState<string>(items[0]?.id ?? '');
  const detailsRef = React.useRef<HTMLDetailsElement>(null);

  React.useEffect(() => {
    if (items.length === 0) return;

    const elements = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        if (visible.length > 0 && visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: '-96px 0px -62% 0px',
        threshold: [0, 0.25, 0.5, 1],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  const handleJump = (event: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    event.preventDefault();
    const target = document.getElementById(id);
    if (!target) return;

    setActiveId(id);
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.history.replaceState(null, '', `#${id}`);

    if (detailsRef.current?.open) {
      detailsRef.current.open = false;
    }
  };

  if (items.length === 0) return null;

  const mobileDrawer = (
    <details
      ref={detailsRef}
      className={cn(
        'group rounded-2xl border border-[#E4DFD5] bg-white open:border-[#14533C]/35',
        variant === 'responsive' ? 'lg:hidden' : '',
        className
      )}
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-[#151817]">
        <span className="inline-flex items-center gap-2">
          <List className="size-4 text-[#14533C]" aria-hidden />
          In this playbook ({items.length})
        </span>
        <ChevronDown
          className="size-4 shrink-0 text-[#525C57] transition-transform duration-200 group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <nav
        aria-label="Table of contents"
        className="border-t border-[#EFEBE2] px-3 py-2"
      >
        <ol className="space-y-0.5">
          {items.map((item, idx) => {
            const isActive = activeId === item.id;
            return (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  onClick={(e) => handleJump(e, item.id)}
                  className={cn(
                    'flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm leading-snug transition-colors',
                    isActive
                      ? 'bg-[#EEF4F0] font-semibold text-[#14533C]'
                      : 'text-[#525C57] hover:bg-[#F7F5F0] hover:text-[#151817]'
                  )}
                >
                  <span className="w-5 shrink-0 font-mono text-[11px] font-semibold tabular-nums text-[#14533C]/70">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{item.title}</span>
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
    </details>
  );

  const desktopSidebar = (
    <nav
      aria-label="Table of contents"
      className={cn(
        'rounded-2xl border border-[#E4DFD5] bg-white p-5',
        variant === 'responsive' ? 'hidden lg:sticky lg:top-24 lg:block' : '',
        className
      )}
    >
      <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#14533C]">
        <List className="size-3.5" aria-hidden />
        On this page
      </p>
      <ol className="mt-3.5 space-y-1 border-l border-[#E4DFD5]">
        {items.map((item) => {
          const isActive = activeId === item.id;
          return (
            <li key={item.id} className="-ml-px">
              <a
                href={`#${item.id}`}
                onClick={(e) => handleJump(e, item.id)}
                aria-current={isActive ? 'location' : undefined}
                className={cn(
                  'block border-l-2 py-2 pl-3.5 pr-1 text-[13px] leading-snug transition-colors',
                  isActive
                    ? 'border-[#14533C] font-semibold text-[#14533C]'
                    : 'border-transparent text-[#525C57] hover:border-[#C9C2B5] hover:text-[#151817]'
                )}
              >
                {item.title}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );

  if (variant === 'mobile') return mobileDrawer;
  if (variant === 'sidebar') return desktopSidebar;
  return (
    <>
      {mobileDrawer}
      {desktopSidebar}
    </>
  );
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export interface ShareArticleBarProps {
  title: string;
  slug: string;
  url?: string;
  className?: string;
}

export function ShareArticleBar({
  title,
  slug,
  url,
  className,
}: ShareArticleBarProps) {
  const [copied, setCopied] = React.useState(false);

  const shareUrl = url || `https://bookturfly.in/blog/${slug}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`${title}\n${shareUrl}`)}`;

  const handleCopy = async () => {
    const ok = await copyTextSafe(shareUrl);
    if (ok) {
      setCopied(true);
      trackVercelEvent('blog_share_clicked', { channel: 'copy_link', slug });
      toast.success('Link copied to clipboard');
      window.setTimeout(() => setCopied(false), 2400);
    } else {
      toast.error('Could not copy link automatically');
    }
  };

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#14533C]/25 bg-[#EEF4F0] px-4 text-xs font-semibold text-[#14533C] transition-colors hover:border-[#14533C]/50 hover:bg-[#E2EDE6]"
      >
        <MessageCircle className="size-3.5 shrink-0" aria-hidden />
        Share on WhatsApp
      </a>

      <button
        type="button"
        onClick={handleCopy}
        aria-live="polite"
        className={cn(
          'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors',
          copied
            ? 'border-[#14533C] bg-[#14533C] text-white'
            : 'border-[#E4DFD5] bg-white text-[#151817] hover:border-[#14533C]/40 hover:text-[#14533C]'
        )}
      >
        {copied ? (
          <>
            <Check className="size-3.5 shrink-0" aria-hidden />
            Copied
          </>
        ) : (
          <>
            <Link2 className="size-3.5 shrink-0" aria-hidden />
            Copy link
          </>
        )}
      </button>
    </div>
  );
}

export interface CopyableCalloutProps {
  title: string;
  body: string;
  className?: string;
}

export function CopyableCallout({ title, body, className }: CopyableCalloutProps) {
  const [copied, setCopied] = React.useState(false);

  const cleanCopyText = React.useMemo(
    () =>
      body
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1 ($2)')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .trim(),
    [body]
  );

  const handleCopy = async () => {
    const ok = await copyTextSafe(cleanCopyText);
    if (ok) {
      setCopied(true);
      trackVercelEvent('blog_script_copied', { template: title.slice(0, 80) });
      toast.success('Template copied. Ready to paste into WhatsApp.');
      window.setTimeout(() => setCopied(false), 2400);
    } else {
      toast.error('Could not copy template');
    }
  };

  return (
    <div
      className={cn(
        'rounded-2xl border border-[#CFE0D6] bg-[#EEF4F0] p-5 sm:p-6',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
          <MessageSquareText className="size-4 shrink-0" aria-hidden />
          <span>{title}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-live="polite"
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors',
            copied
              ? 'bg-[#0F412F] text-white'
              : 'bg-[#14533C] text-white hover:bg-[#0F412F]'
          )}
        >
          {copied ? (
            <>
              <Check className="size-3.5 shrink-0" aria-hidden />
              Copied script
            </>
          ) : (
            <>
              <Copy className="size-3.5 shrink-0" aria-hidden />
              Copy script
            </>
          )}
        </button>
      </div>

      <div className="mt-4 rounded-xl border border-[#E4DFD5] bg-white p-4 text-sm leading-7 text-[#151817] whitespace-pre-line">
        {cleanCopyText}
      </div>
    </div>
  );
}

'use client';

import { Plus, Trash2 } from 'lucide-react';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  SITE_SOCIAL_KEYS,
  type SiteConfig,
  type SiteContent,
  type SiteEvent,
  type SiteFaqItem,
  type SiteOffer,
} from '@/lib/venue-site';

function parseLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function linesValue(value: string[]): string {
  return value.join('\n');
}

function splitParts(value: string): string[] {
  return value.split('|').map((part) => part.trim());
}

function offersValue(offers: SiteOffer[]): string {
  return offers
    .map((offer) => [offer.title, offer.description ?? '', offer.badge ?? '', offer.validUntil ?? ''].join(' | '))
    .join('\n');
}

function parseOffers(value: string): SiteOffer[] {
  const offers: SiteOffer[] = [];
  for (const line of value.split(/\r?\n/)) {
    const [title, description, badge, validUntil] = splitParts(line);
    if (!title) continue;
    offers.push({
      title,
      description: description || null,
      badge: badge || null,
      validUntil: validUntil || null,
    });
    if (offers.length >= 8) break;
  }
  return offers;
}

function eventsValue(events: SiteEvent[]): string {
  return events.map((event) => [event.title, event.description ?? '', event.schedule ?? ''].join(' | ')).join('\n');
}

function parseEvents(value: string): SiteEvent[] {
  const events: SiteEvent[] = [];
  for (const line of value.split(/\r?\n/)) {
    const [title, description, schedule] = splitParts(line);
    if (!title) continue;
    events.push({ title, description: description || null, schedule: schedule || null });
    if (events.length >= 8) break;
  }
  return events;
}

const SOCIAL_LABELS: Record<(typeof SITE_SOCIAL_KEYS)[number], string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  website: 'Website',
  youtube: 'YouTube',
  x: 'X',
};

export function StudioContentPanel({
  config,
  onChange,
}: {
  config: SiteConfig;
  onChange: (next: SiteConfig) => void;
}) {
  const content = config.content;

  const setContent = (patch: Partial<SiteContent>) => onChange({ ...config, content: { ...content, ...patch } });
  const setContact = (patch: Partial<SiteContent['contact']>) =>
    setContent({ contact: { ...content.contact, ...patch } });
  const setMedia = (patch: Partial<SiteConfig['media']>) => onChange({ ...config, media: { ...config.media, ...patch } });
  const setSocial = (key: (typeof SITE_SOCIAL_KEYS)[number], value: string) =>
    onChange({ ...config, social: { ...config.social, [key]: value || undefined } });

  const setFaq = (faq: SiteFaqItem[]) => setContent({ faq });

  return (
    <div className="space-y-7">
      <section aria-labelledby="studio-story-title">
        <h2 id="studio-story-title" className="font-display text-sm font-bold text-foreground">
          The story
        </h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Write it in your own words. No placeholder text, no invented claims.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="studio-headline">Headline</Label>
            <Input
              id="studio-headline"
              value={content.headline ?? ''}
              maxLength={120}
              onChange={(event) => setContent({ headline: event.target.value || null })}
              placeholder="Own the night game"
              className="mt-1.5"
            />
            <p className="mt-1 text-[10px] text-muted-foreground">{(content.headline ?? '').length}/120</p>
          </div>
          <div>
            <Label htmlFor="studio-subheadline">Subheadline</Label>
            <Input
              id="studio-subheadline"
              value={content.subheadline ?? ''}
              maxLength={160}
              onChange={(event) => setContent({ subheadline: event.target.value || null })}
              placeholder="Five-a-side and box cricket under floodlights"
              className="mt-1.5"
            />
            <p className="mt-1 text-[10px] text-muted-foreground">{(content.subheadline ?? '').length}/160</p>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="studio-about">About</Label>
            <Textarea
              id="studio-about"
              value={content.about ?? ''}
              maxLength={2000}
              onChange={(event) => setContent({ about: event.target.value || null })}
              placeholder="What makes the ground worth the trip, who plays here, and what to expect on match day."
              className="mt-1.5 min-h-[140px]"
            />
            <p className="mt-1 text-[10px] text-muted-foreground">{(content.about ?? '').length}/2000</p>
          </div>
          <div>
            <Label htmlFor="studio-highlights">Highlights</Label>
            <Textarea
              id="studio-highlights"
              value={linesValue(content.highlights)}
              onChange={(event) => setContent({ highlights: parseLines(event.target.value).slice(0, 8) })}
              placeholder={'Floodlit turf\nChanging rooms\nFree parking'}
              className="mt-1.5"
            />
            <p className="mt-1 text-[10px] text-muted-foreground">One per line, up to 8.</p>
          </div>
          <div>
            <Label htmlFor="studio-facilities">Facilities</Label>
            <Textarea
              id="studio-facilities"
              value={linesValue(content.facilities)}
              onChange={(event) => setContent({ facilities: parseLines(event.target.value).slice(0, 16) })}
              placeholder={'Parking\nFloodlights\nDrinking water'}
              className="mt-1.5"
            />
            <p className="mt-1 text-[10px] text-muted-foreground">One per line, up to 16.</p>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="studio-rules">Venue rules</Label>
            <Textarea
              id="studio-rules"
              value={linesValue(content.rules)}
              onChange={(event) => setContent({ rules: parseLines(event.target.value).slice(0, 20) })}
              placeholder={'Flat-soled shoes only\nNo smoking on the turf\nArrive 10 minutes early'}
              className="mt-1.5"
            />
            <p className="mt-1 text-[10px] text-muted-foreground">One per line, up to 20.</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="studio-faq-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="studio-faq-title" className="font-display text-sm font-bold text-foreground">
              FAQ
            </h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Two or more questions helps indexing.</p>
          </div>
          <button
            type="button"
            onClick={() => setFaq([...content.faq, { question: '', answer: '' }])}
            disabled={content.faq.length >= 12}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[11px] font-bold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
          >
            <Plus className="size-3.5" aria-hidden /> Add question
          </button>
        </div>
        <div className="mt-3 space-y-2">
          {content.faq.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-[11px] text-muted-foreground">
              No questions yet. Add the ones players ask at the counter.
            </p>
          ) : (
            content.faq.map((item, index) => (
              <div key={index} className="grid gap-2 rounded-xl border border-border bg-card p-3 sm:grid-cols-[1fr_1fr_auto]">
                <Input
                  value={item.question}
                  maxLength={160}
                  onChange={(event) =>
                    setFaq(content.faq.map((entry, entryIndex) => (entryIndex === index ? { ...entry, question: event.target.value } : entry)))
                  }
                  placeholder="Is parking available?"
                  aria-label={`FAQ ${index + 1} question`}
                />
                <Input
                  value={item.answer}
                  maxLength={500}
                  onChange={(event) =>
                    setFaq(content.faq.map((entry, entryIndex) => (entryIndex === index ? { ...entry, answer: event.target.value } : entry)))
                  }
                  placeholder="Yes, on site."
                  aria-label={`FAQ ${index + 1} answer`}
                />
                <button
                  type="button"
                  onClick={() => setFaq(content.faq.filter((_, entryIndex) => entryIndex !== index))}
                  className="grid size-11 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`Remove FAQ ${index + 1}`}
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      <section aria-labelledby="studio-optional-title">
        <h2 id="studio-optional-title" className="font-display text-sm font-bold text-foreground">
          Offers, events and coaching
        </h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Optional. Enable the matching section after adding content.
        </p>
        <div className="mt-3 grid gap-3">
          <div>
            <Label htmlFor="studio-offers">Offers</Label>
            <Textarea
              id="studio-offers"
              value={offersValue(content.offers)}
              onChange={(event) => setContent({ offers: parseOffers(event.target.value) })}
              placeholder="Weekday five-a-side | 15 percent off before 6 pm | Mon to Thu | 2026-12-31"
              className="mt-1.5"
            />
            <p className="mt-1 text-[10px] text-muted-foreground">Title | description | badge | valid until (YYYY-MM-DD). One per line.</p>
          </div>
          <div>
            <Label htmlFor="studio-events">Events</Label>
            <Textarea
              id="studio-events"
              value={eventsValue(content.events)}
              onChange={(event) => setContent({ events: parseEvents(event.target.value) })}
              placeholder="Friday league | Six-a-side tournament | Every Friday, 8 pm"
              className="mt-1.5"
            />
            <p className="mt-1 text-[10px] text-muted-foreground">Title | description | schedule. One per line.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="studio-coaching-title">Coaching title</Label>
              <Input
                id="studio-coaching-title"
                value={content.coaching?.title ?? ''}
                maxLength={100}
                onChange={(event) =>
                  setContent({
                    coaching: event.target.value
                      ? { title: event.target.value, description: content.coaching?.description ?? null, programs: content.coaching?.programs ?? [] }
                      : null,
                  })
                }
                placeholder="Junior football academy"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="studio-coaching-programs">Programs</Label>
              <Textarea
                id="studio-coaching-programs"
                value={linesValue(content.coaching?.programs ?? [])}
                onChange={(event) =>
                  setContent({
                    coaching: content.coaching
                      ? { ...content.coaching, programs: parseLines(event.target.value).slice(0, 6) }
                      : null,
                  })
                }
                placeholder={'Under 12\nUnder 16'}
                className="mt-1.5"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="studio-coaching-description">Coaching description</Label>
              <Textarea
                id="studio-coaching-description"
                value={content.coaching?.description ?? ''}
                maxLength={300}
                onChange={(event) =>
                  setContent({
                    coaching: content.coaching
                      ? { ...content.coaching, description: event.target.value || null }
                      : null,
                  })
                }
                className="mt-1.5"
              />
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="studio-contact-title">
        <h2 id="studio-contact-title" className="font-display text-sm font-bold text-foreground">
          Contact
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="studio-phone">Phone</Label>
            <Input id="studio-phone" value={content.contact.phone ?? ''} onChange={(event) => setContact({ phone: event.target.value || null })} placeholder="+91 98765 43210" className="mt-1.5" inputMode="tel" />
          </div>
          <div>
            <Label htmlFor="studio-whatsapp">WhatsApp</Label>
            <Input id="studio-whatsapp" value={content.contact.whatsapp ?? ''} onChange={(event) => setContact({ whatsapp: event.target.value || null })} placeholder="+91 98765 43210" className="mt-1.5" inputMode="tel" />
          </div>
          <div>
            <Label htmlFor="studio-email">Email</Label>
            <Input id="studio-email" value={content.contact.email ?? ''} onChange={(event) => setContact({ email: event.target.value || null })} placeholder="hello@venue.in" className="mt-1.5" inputMode="email" />
          </div>
          <div>
            <Label htmlFor="studio-maps">Maps link</Label>
            <Input id="studio-maps" value={content.contact.mapsUrl ?? ''} onChange={(event) => setContact({ mapsUrl: event.target.value || null })} placeholder="https://maps.google.com/..." className="mt-1.5" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="studio-address">Address</Label>
            <Input id="studio-address" value={content.contact.address ?? ''} maxLength={240} onChange={(event) => setContact({ address: event.target.value || null })} placeholder="Street, area, city" className="mt-1.5" />
          </div>
        </div>
      </section>

      <section aria-labelledby="studio-media-title">
        <h2 id="studio-media-title" className="font-display text-sm font-bold text-foreground">
          Media and social
        </h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          Use image URLs from BookTurfly storage or an approved image host.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="studio-logo">Logo URL</Label>
            <Input id="studio-logo" value={config.media.logoUrl ?? ''} onChange={(event) => setMedia({ logoUrl: event.target.value || null })} placeholder="https://" className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="studio-hero-image">Hero image URL</Label>
            <Input id="studio-hero-image" value={config.media.heroImageUrl ?? ''} onChange={(event) => setMedia({ heroImageUrl: event.target.value || null })} placeholder="https://" className="mt-1.5" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="studio-gallery">Gallery URLs</Label>
            <Textarea
              id="studio-gallery"
              value={linesValue(config.media.gallery)}
              onChange={(event) => setMedia({ gallery: parseLines(event.target.value).slice(0, 24) })}
              placeholder="https://"
              className="mt-1.5"
            />
            <p className="mt-1 text-[10px] text-muted-foreground">One URL per line, up to 24.</p>
          </div>
          {SITE_SOCIAL_KEYS.map((key) => (
            <div key={key}>
              <Label htmlFor={`studio-social-${key}`}>{SOCIAL_LABELS[key]}</Label>
              <Input
                id={`studio-social-${key}`}
                value={config.social[key] ?? ''}
                onChange={(event) => setSocial(key, event.target.value)}
                placeholder="https://"
                className="mt-1.5"
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

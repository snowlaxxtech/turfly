import { ArrowUpRight, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { VenueSectionContext } from '../section-props';
import { resolveContactChannels } from '../section-props';
import { SectionContainer, SectionEmptyState, SectionHeading } from '../section-skeleton';

export function ContactSection(context: VenueSectionContext) {
  const { venue, enabledSections, bookHref } = context;
  const channels = resolveContactChannels(context);
  const hasChannels = Boolean(
    channels.phone || channels.whatsapp || channels.email || channels.maps,
  );
  const hasAddress = channels.addressLines.length > 0;
  const canBook = enabledSections.includes('live-availability');

  return (
    <section
      id="contact"
      aria-labelledby="venue-site-contact"
      className="scroll-mt-24 py-12 sm:py-16"
    >
      <SectionContainer>
        <SectionHeading
          id="venue-site-contact"
          eyebrow="Talk to the venue"
          title="Contact"
          description="Reach the venue directly for bookings, events and questions."
        />

        {!hasChannels && !hasAddress ? (
          <SectionEmptyState
            icon={<MessageCircle className="size-5" aria-hidden />}
            title="Contact details are not published yet"
            description="The venue has not added a public phone, email or address. Check back later."
          />
        ) : (
          <div className="mt-6 grid items-stretch gap-6 lg:grid-cols-2">
            <div className="site-card rounded-2xl border border-border bg-card p-5 sm:p-6">
              <h3 className="font-display text-lg font-semibold text-foreground">
                {venue.name}
              </h3>

              <div className="mt-4 grid gap-2">
                {channels.phone ? (
                  <a
                    href={channels.phone.href}
                    className="flex min-h-11 items-center gap-3 rounded-lg px-1 text-sm font-medium text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                      <Phone className="size-4" aria-hidden />
                    </span>
                    {channels.phone.label}
                  </a>
                ) : null}

                {channels.email ? (
                  <a
                    href={channels.email.href}
                    className="flex min-h-11 items-center gap-3 rounded-lg px-1 text-sm font-medium text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                      <Mail className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 break-all">{channels.email.label}</span>
                  </a>
                ) : null}

                {channels.maps ? (
                  <a
                    href={channels.maps.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-11 items-center gap-3 rounded-lg px-1 text-sm font-medium text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                      <MapPin className="size-4" aria-hidden />
                    </span>
                    {channels.maps.label}
                    <ArrowUpRight className="size-3.5 text-muted-foreground" aria-hidden />
                  </a>
                ) : null}
              </div>

              {hasAddress ? (
                <address className="mt-4 border-t border-border pt-4 not-italic text-sm leading-6 text-muted-foreground">
                  {channels.addressLines.map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </address>
              ) : null}
            </div>

            <div className="site-card flex flex-col justify-between gap-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
              <div>
                <h3 className="font-display text-lg font-semibold text-foreground">
                  Booking help
                </h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  {canBook
                    ? 'For a specific slot, open the live calendar first. The venue can confirm the rest.'
                    : 'The venue can confirm availability, events and anything else you need.'}
                </p>
                {canBook ? (
                  <a
                    href={bookHref}
                    className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                  >
                    Open live availability
                    <ArrowUpRight className="size-3.5" aria-hidden />
                  </a>
                ) : null}
              </div>

              {channels.whatsapp ? (
                <a
                  href={channels.whatsapp.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                >
                  <MessageCircle className="size-4" aria-hidden />
                  Ask on WhatsApp
                </a>
              ) : null}
            </div>
          </div>
        )}
      </SectionContainer>
    </section>
  );
}

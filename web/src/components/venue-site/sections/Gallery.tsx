import type { VenueSectionContext } from '../section-props';
import { resolveGallery } from '../section-props';
import { SiteGallery } from '../SiteGallery';
import { SectionContainer, SectionHeading, SectionNote } from '../section-skeleton';

export function GallerySection({ venue, media }: VenueSectionContext) {
  const gallery = resolveGallery(media, venue);
  const total = (gallery.cover ? 1 : 0) + gallery.images.length;

  return (
    <section
      id="gallery"
      aria-labelledby="venue-site-gallery"
      className="scroll-mt-24 py-12 sm:py-16"
    >
      <SectionContainer>
        <SectionHeading
          id="venue-site-gallery"
          eyebrow="Photos"
          title="Gallery"
          description={
            total > 0
              ? `A look at the grounds and courts. ${total} ${total === 1 ? 'photo' : 'photos'} from the venue.`
              : 'Photos will appear here when the venue adds them.'
          }
          action={
            total > 0 ? (
              <span className="inline-flex min-h-9 items-center rounded-full border border-border bg-card px-3 text-[11px] font-semibold text-muted-foreground">
                {total} {total === 1 ? 'photo' : 'photos'}
              </span>
            ) : null
          }
        />

        <div className="mt-6">
          <SiteGallery name={venue.name} cover={gallery.cover} images={gallery.images} />
        </div>

        {total > 0 ? (
          <SectionNote>
            Photos are published by the venue. Courts and facilities can change, so confirm the details before booking.
          </SectionNote>
        ) : null}
      </SectionContainer>
    </section>
  );
}

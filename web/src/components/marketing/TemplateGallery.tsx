import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { VENUE_ARCHETYPES, VENUE_ARCHETYPE_IDS, contrastTextForHex, type VenueArchetypeId } from '@/lib/venue-templates/archetypes';
import { cn } from '@/lib/utils';

const STYLE_LABELS: Record<VenueArchetypeId, string> = {
  'floodlight-pro': 'Glassmorphism',
  'pavilion-club': 'Heritage Editorial',
  'urban-cage': 'Neo-Brutalism',
  'court-precision': 'Swiss Minimalism',
  'sunday-league': 'Tactile Masonry',
  'arena-ticket': 'Broadcast Maximalism',
  'sunset-social': 'Resort Editorial',
  'express-counter': 'Native App Sheet',
};

function ArchetypeMiniWireframe({ id }: { id: VenueArchetypeId }) {
  const item = VENUE_ARCHETYPES[id];
  const accentFg = contrastTextForHex(item.defaultAccent);

  if (id === 'urban-cage') {
    return (
      <div
        className="overflow-hidden border-2 border-[#09090B] bg-[#F4F4F0] text-[#09090B]"
        style={{ borderRadius: '6px', boxShadow: '3px 3px 0px #09090B' }}
      >
        <div
          className="border-b-2 border-[#09090B] px-2.5 py-1 text-[8px] font-black uppercase tracking-widest"
          style={{ backgroundColor: item.defaultAccent, color: accentFg }}
        >
          OPEN TILL LATE • 10-MIN HOLD
        </div>
        <div className="p-3">
          <p className="text-sm font-black uppercase leading-none">URBAN CAGE</p>
          <div className="mt-2.5 grid grid-cols-3 gap-1">
            {['7 PM', '8 PM', '9 PM'].map((slot, i) => (
              <span
                key={slot}
                className="border-2 border-[#09090B] py-1 text-center text-[8px] font-black"
                style={{ backgroundColor: i === 1 ? item.defaultAccent : '#FFFFFF' }}
              >
                {slot}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (id === 'arena-ticket') {
    return (
      <div className="overflow-hidden rounded-xl border border-white/15 bg-[#111827] text-white">
        <div className="flex items-center justify-between border-b border-white/10 bg-[#1F2937] px-3 py-1.5 text-[8px] font-mono">
          <span>SIZE: 90x50 FT</span>
          <span style={{ color: item.defaultAccent }}>MATCH-PASS</span>
        </div>
        <div className="p-3">
          <div className="rounded-lg border border-dashed border-white/25 bg-[#1F2937] p-2">
            <div className="flex items-center justify-between text-[9px] font-bold">
              <span className="font-mono">8:00 PM</span>
              <span style={{ color: item.defaultAccent }}>₹1,200</span>
            </div>
            <p className="mt-1 text-[8px] text-white/55">Perforated ticket pass</p>
          </div>
        </div>
      </div>
    );
  }

  if (id === 'court-precision') {
    return (
      <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A]">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-3 py-1.5 text-[8px] font-mono text-[#64748B]">
          <span>MULTI-COURT MATRIX</span>
          <span style={{ color: item.defaultAccent }}>FROM ₹500</span>
        </div>
        <div className="grid grid-cols-3 gap-px bg-[#E2E8F0] p-2 text-center font-mono text-[8px]">
          {['C1', 'C2', 'C3', '7PM', '8PM', '9PM'].map((cell, idx) => (
            <span
              key={cell}
              className="py-1 font-bold"
              style={{
                backgroundColor: idx === 4 ? item.defaultAccent : '#FFFFFF',
                color: idx === 4 ? '#FFFFFF' : '#0F172A',
              }}
            >
              {cell}
            </span>
          ))}
        </div>
      </div>
    );
  }

  if (id === 'pavilion-club') {
    return (
      <div className="overflow-hidden rounded-lg border border-[#E5E0D8] bg-[#FAF8F5] p-3 text-center text-[#1C1917]">
        <div className="border border-double border-[#B45309]/45 bg-white px-2 py-2.5">
          <p className="text-[8px] font-bold uppercase tracking-[0.2em] text-[#B45309]">Gymkhana &amp; Pitch</p>
          <p className="mt-1 font-serif text-sm font-semibold">The Pavilion Club</p>
          <div className="mt-2 flex justify-between border-t border-[#E5E0D8] pt-1.5 text-[8px] font-semibold">
            <span>Weekday</span>
            <span style={{ color: item.defaultAccent }}>₹1,000/hr</span>
          </div>
        </div>
      </div>
    );
  }

  if (id === 'sunset-social') {
    return (
      <div className="overflow-hidden rounded-2xl border border-[#E8DBD2] bg-[#FDFBF7] p-3 text-[#292524]">
        <div className="flex items-center gap-2.5">
          <div
            className="h-14 w-11 shrink-0 rounded-t-full rounded-b-lg"
            style={{ background: `linear-gradient(155deg, ${item.defaultAccent}55, #3F621244)` }}
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold">Sunset Social</p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              <span className="rounded-full bg-[#F7EFEA] px-2 py-0.5 text-[8px] font-semibold">Cafe</span>
              <span
                className="rounded-full px-2 py-0.5 text-[8px] font-bold"
                style={{ backgroundColor: item.defaultAccent, color: accentFg }}
              >
                Book 6 PM
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (id === 'sunday-league') {
    return (
      <div className="overflow-hidden rounded-2xl border border-[#E5DFD3] bg-[#F5F2EB] p-3 text-[#1C1917]">
        <div className="grid grid-cols-[1.2fr_0.8fr] gap-1.5">
          <div className="h-12 rounded-xl" style={{ backgroundColor: `${item.defaultAccent}33` }} />
          <div className="h-12 rounded-xl bg-white p-1.5">
            <p className="text-[7px] font-bold text-[#57534E]">SPLIT</p>
            <p className="text-[10px] font-bold tabular-nums" style={{ color: item.defaultAccent }}>₹80/head</p>
          </div>
        </div>
      </div>
    );
  }

  if (id === 'express-counter') {
    return (
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[#0F172A]">
        <div className="flex gap-1">
          {['Today', 'Tmrw', 'Sat'].map((day, idx) => (
            <span
              key={day}
              className="flex-1 rounded-md py-1 text-center text-[8px] font-bold"
              style={{
                backgroundColor: idx === 0 ? item.defaultAccent : '#FFFFFF',
                color: idx === 0 ? accentFg : '#64748B',
              }}
            >
              {day}
            </span>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {['7:00 PM', '8:00 PM'].map((slot) => (
            <span key={slot} className="rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-center text-[8px] font-bold">
              {slot}
            </span>
          ))}
        </div>
      </div>
    );
  }

  // floodlight-pro
  return (
    <div
      className="overflow-hidden rounded-xl border border-white/10 p-3 text-white"
      style={{
        backgroundColor: '#090D16',
        backgroundImage: `radial-gradient(circle at 80% 10%, ${item.defaultAccent}35, transparent 55%)`,
      }}
    >
      <p className="text-[8px] font-bold uppercase tracking-wider" style={{ color: item.defaultAccent }}>
        TONIGHT&apos;S SLOTS
      </p>
      <p className="mt-1 text-xs font-bold">Floodlight Pro</p>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {['8 PM • ₹900', '9 PM • ₹900'].map((slot, idx) => (
          <span
            key={slot}
            className="rounded-lg border px-2 py-1 font-mono text-[8px] font-bold backdrop-blur"
            style={{
              borderColor: idx === 0 ? item.defaultAccent : 'rgba(255,255,255,0.12)',
              backgroundColor: idx === 0 ? item.defaultAccent : 'rgba(255,255,255,0.06)',
              color: idx === 0 ? accentFg : '#FFFFFF',
            }}
          >
            {slot}
          </span>
        ))}
      </div>
    </div>
  );
}

export function TemplateGallery({ sampleLabel = 'Sample' }: { sampleLabel?: string }) {
  return (
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {VENUE_ARCHETYPE_IDS.map((id) => {
        const template = VENUE_ARCHETYPES[id];
        return (
          <article
            key={template.id}
            className={cn(
              'flex flex-col justify-between rounded-2xl border border-border bg-card p-4 transition-all hover:border-primary/40 hover:shadow-soft',
            )}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-foreground">{template.name}</p>
                <span className="rounded-full border border-border px-2 py-0.5 text-[9px] font-semibold text-muted-foreground">
                  {STYLE_LABELS[id]}
                </span>
              </div>

              <div className="mt-3">
                <ArchetypeMiniWireframe id={id} />
              </div>

              <p className="mt-3 text-[11px] font-semibold text-foreground">{template.bestFor}</p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">{template.layoutTag}</p>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3 text-[11px] font-bold">
              <Link
                href={`/demo-website?archetype=${template.id}`}
                className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
              >
                {sampleLabel} demo
              </Link>
              <Link
                href="/owner/signup"
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                Get started <ArrowRight className="size-3" aria-hidden />
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}

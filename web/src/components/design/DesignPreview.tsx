'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowRight, Check, Copy, Info, LockKeyhole, Sparkles, Wifi } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/chip';
import { CountdownRing } from '@/components/ui/CountdownRing';
import { CourtTile } from '@/components/ui/CourtTile';
import { DateTile } from '@/components/ui/DateTile';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LanguageToggle } from '@/components/ui/LanguageToggle';
import { OTPInput } from '@/components/ui/OTPInput';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { PriceTag } from '@/components/ui/PriceTag';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { SlotChip, SlotLegend } from '@/components/ui/SlotChip';
import { Stepper } from '@/components/ui/Stepper';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { ThemeToggle } from '@/components/theme-toggle';
import { MotionReveal, MotionStage } from '@/components/motion/MotionStage';
import { FacilityIcon, type FacilityIconName } from '@/components/icons/FacilityIcon';
import { SportIcon, type SportIconName } from '@/components/icons/SportIcon';
import { BRAND_DOMAIN } from '@/lib/brand';
import { BRAND_COLORS, DESIGN_TOKEN_GROUPS } from '@/lib/design/tokens';

const PAIRS = [
  { label: 'Canvas', bg: 'background', fg: 'foreground', note: 'Warm paper' },
  { label: 'Card', bg: 'card', fg: 'card-foreground', note: 'Raised surface' },
  { label: 'Action', bg: 'primary', fg: 'primary-foreground', note: 'Pitch green' },
  { label: 'Selection', bg: 'accent', fg: 'accent-foreground', note: 'Quiet sage' },
  { label: 'Muted', bg: 'muted', fg: 'muted-foreground', note: 'Secondary text' },
  { label: 'Warning', bg: 'warning', fg: 'warning-foreground', note: 'Ochre' },
] as const;

const SPORTS: { name: SportIconName; label: string }[] = [
  { name: 'football', label: 'Football' },
  { name: 'cricket', label: 'Cricket' },
  { name: 'badminton', label: 'Badminton' },
  { name: 'tennis', label: 'Tennis' },
  { name: 'basketball', label: 'Basketball' },
  { name: 'volleyball', label: 'Volleyball' },
  { name: 'pickleball', label: 'Pickleball' },
];

const FACILITIES: FacilityIconName[] = ['parking', 'showers', 'floodlights', 'changing', 'drinking-water', 'first-aid'];

function Section({
  id,
  eyebrow,
  title,
  description,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-border/80 py-12 sm:py-16" aria-labelledby={`${id}-title`}>
      <div className="mb-7 max-w-2xl">
        <p className="text-xs font-bold text-primary">{eyebrow}</p>
        <h2 id={`${id}-title`} className="mt-2 font-display text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
          {title}
        </h2>
        {description ? <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

function PairSwatch({ label, bg, fg, note }: { label: string; bg: string; fg: string; note: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border">
      <div className="flex min-h-24 flex-col justify-between p-4" style={{ background: `hsl(var(--${bg}))`, color: `hsl(var(--${fg}))` }}>
        <span className="text-[11px] font-bold">{label}</span>
        <span className="font-display text-xl font-semibold">Aa 1,200</span>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-border bg-card px-3 py-2">
        <code className="truncate text-[10px] font-semibold text-foreground">--{bg}</code>
        <span className="text-[10px] text-muted-foreground">{note}</span>
      </div>
    </div>
  );
}

export function DesignPreview() {
  const [step, setStep] = React.useState(2);
  const [date, setDate] = React.useState('today');
  const [court, setCourt] = React.useState('court-a');
  const [slot, setSlot] = React.useState('18:00');
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [otp, setOtp] = React.useState('');
  const [filter, setFilter] = React.useState('all');

  return (
    <div data-design-system="v2" className="ds-v2 min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/65">
        <div className="container-wide flex min-h-16 items-center justify-between gap-4 py-3">
          <div className="flex items-center gap-6">
            <Image src="/brand/turfly-lockup.svg" alt="" width={150} height={41} unoptimized className="h-8 w-auto dark:hidden" />
            <Image src="/brand/turfly-lockup-inverse.svg" alt="" width={150} height={41} unoptimized className="hidden h-8 w-auto dark:block" />
            <span className="hidden h-5 w-px bg-border sm:block" aria-hidden />
            <span className="hidden text-xs font-semibold text-muted-foreground sm:block">Design system / Phase 1</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-border px-2.5 py-1 text-[10px] font-semibold text-muted-foreground sm:inline-flex">Preview only</span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="container-wide">
        <section className="grid gap-8 py-12 sm:py-16 lg:grid-cols-[1fr_0.65fr] lg:items-end">
          <div>
            <p className="text-xs font-bold text-primary">Warm paper, quiet pitch</p>
            <h1 className="mt-3 max-w-2xl font-display text-4xl font-semibold leading-[1.02] tracking-[-0.05em] sm:text-6xl">
              Calm tools for matchday.
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
              One type family, one pitch green, one quiet signal. The page should get out of the way of the owner and the player.
              This preview is behind a flag and is not shown to real users.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Badge variant="secondary">Phase 1</Badge>
              <Badge variant="outline">Light / dark</Badge>
              <Badge variant="outline">WCAG AA</Badge>
              <Badge variant="outline">44px targets</Badge>
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-[11px] font-bold text-muted-foreground">Brand anchor</p>
            <div className="mt-3 flex items-center gap-3">
              <span className="size-10 rounded-xl border border-border" style={{ background: BRAND_COLORS.pitch }} aria-hidden />
              <span className="size-10 rounded-xl border border-border" style={{ background: BRAND_COLORS.lime }} aria-hidden />
              <span className="size-10 rounded-xl border border-border" style={{ background: BRAND_COLORS.paper }} aria-hidden />
            </div>
            <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
              Lime is a signal, not a surface. Most of the product is paper, ink and one deep green.
            </p>
          </div>
        </section>

        <Section id="foundations" eyebrow="01 / Foundations" title="A small palette with room to breathe." description="Every pair is checked at AA before it reaches a page. Status colours also carry an icon and a text label.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PAIRS.map((pair) => <PairSwatch key={pair.label} {...pair} />)}
          </div>
          <div className="mt-8 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="rounded-2xl border border-border bg-card p-5 sm:p-7">
              <p className="text-[11px] font-bold text-muted-foreground">Hanken Grotesk / one family</p>
              <p className="mt-3 font-display text-4xl font-semibold leading-[1.02] tracking-[-0.04em] sm:text-5xl">The ground is ready.</p>
              <p className="mt-4 max-w-lg text-sm leading-6 text-muted-foreground">
                Display, body and numerals share one family. Tinos stays for one editorial italic phrase, never for controls or prices.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border pt-4">
                <PriceTag amountPaise={120000} size="lg" />
                <Badge variant="lime">Available</Badge>
                <Badge variant="outline">60 min</Badge>
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-muted/40 p-5 sm:p-7">
              <p className="text-[11px] font-bold text-muted-foreground">Devanagari / hidden until reviewed</p>
              <p className="mt-3 font-devanagari text-2xl font-semibold leading-snug">{"\u092e\u0948\u0926\u093e\u0928 \u0924\u0948\u092f\u093e\u0930 \u0939\u0948\u0964"}</p>
              <p className="mt-2 font-devanagari text-sm leading-6 text-muted-foreground">{"\u0939\u093f\u0902\u0926\u0940 \u0914\u0930 \u092e\u0930\u093e\u0920\u0940 \u0938\u092e\u0940\u0915\u094d\u0937\u093e \u0915\u0947 \u092c\u093e\u0926\u0964"}</p>
              <p className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-muted-foreground">
                <Info className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                Typed dictionaries are prepared for English, Hindi and Marathi, but the locale switch stays hidden for real users until native review.
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {DESIGN_TOKEN_GROUPS.flatMap((group) => group.tokens).slice(0, 12).map((token) => (
              <code key={token} className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-[10px] font-semibold text-muted-foreground">--{token}</code>
            ))}
          </div>
        </Section>

        <Section id="identity" eyebrow="02 / Identity" title="One mark, two grounds." description="The new lockup is approved for the product, PWA icons and social cards. The wordmark is outlined from Hanken Grotesk.">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-border bg-[#f5f2ea] p-6 sm:p-8">
              <p className="text-[11px] font-bold text-[#5d685f]">Primary / paper</p>
              <div className="mt-6 flex min-h-28 items-center">
                <Image src="/brand/turfly-lockup.svg" alt="BookTurfly" width={440} height={120} unoptimized className="h-auto w-full max-w-[360px]" />
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-[#0f1613] p-6 sm:p-8">
              <p className="text-[11px] font-bold text-[#a9b2a8]">Inverse / night</p>
              <div className="mt-6 flex min-h-28 items-center">
                <Image src="/brand/turfly-lockup-inverse.svg" alt="BookTurfly" width={440} height={120} unoptimized className="h-auto w-full max-w-[360px]" />
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-4">
            <Image src="/brand/turfly-mark.svg" alt="BookTurfly mark" width={56} height={56} unoptimized className="size-14 rounded-2xl" />
            <div className="min-w-0">
              <p className="text-xs font-bold">Favicon / app icon</p>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">The mark is simplified at 16px. PWA icons, Apple touch icon and social avatar are generated from the same master.</p>
            </div>
            <span className="ml-auto hidden text-[10px] font-semibold text-muted-foreground sm:block">SVG + PNG</span>
          </div>
        </Section>

        <Section id="components" eyebrow="03 / Components" title="The controls a booked Saturday actually needs." description="Only the visible tab is rendered. Every interactive target is at least 44px and exposes its state to assistive technology.">
          <Tabs defaultValue="booking">
            <TabsList className="h-auto w-full justify-start overflow-x-auto sm:w-auto">
              <TabsTrigger value="booking">Booking</TabsTrigger>
              <TabsTrigger value="forms">Forms</TabsTrigger>
              <TabsTrigger value="feedback">Feedback</TabsTrigger>
            </TabsList>

            <TabsContent value="booking" className="mt-5">
              <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
                <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold text-muted-foreground">Choose a day</p>
                      <p className="mt-1 text-xs text-muted-foreground">Live counts, one selection.</p>
                    </div>
                    <Chip active={filter === 'all'} onClick={() => setFilter('all')}>All courts</Chip>
                  </div>
                  <div className="mt-4 flex gap-2 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Date selection">
                    {[
                      ['Mon', '11', 'Nov', 8], ['Tue', '12', 'Nov', 6], ['Wed', '13', 'Nov', 11], ['Thu', '14', 'Nov', 4], ['Fri', '15', 'Nov', 2],
                    ].map(([weekday, day, month, slots]) => {
                      const value = `${weekday}-${day}`;
                      return <DateTile key={value} weekday={String(weekday)} day={String(day)} month={String(month)} slots={Number(slots)} active={date === value || (date === 'today' && value === 'Tue-12')} onClick={() => setDate(value)} />;
                    })}
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="Time slot selection">
                    <SlotChip state={slot === '18:00' ? 'selected' : 'available'} time="6:00 PM" price={'\u20b91,200'} onClick={() => setSlot('18:00')} />
                    <SlotChip state={slot === '19:00' ? 'selected' : 'available'} time="7:00 PM" price={'\u20b91,200'} onClick={() => setSlot('19:00')} />
                    <SlotChip state="held" time="8:00 PM" price={'\u20b91,200'} />
                    <SlotChip state="booked" time="9:00 PM" price={'\u20b91,200'} />
                    <SlotChip state={slot === '22:00' ? 'selected' : 'available'} time="10:00 PM" price={'\u20b91,400'} onClick={() => setSlot('22:00')} />
                    <SlotChip state="blocked" time="11:00 PM" price="-" />
                  </div>
                  <div className="mt-4 border-t border-border pt-4"><SlotLegend /></div>
                </div>

                <div className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
                  <div>
                    <p className="text-[11px] font-bold text-muted-foreground">Courts</p>
                    <div className="mt-3 space-y-2">
                      <CourtTile name="Court A" sport="Football 5v5" icon="football" surface="Artificial turf" price={'\u20b91,200 / hr'} active={court === 'court-a'} onClick={() => setCourt('court-a')} />
                      <CourtTile name="Court B" sport="Box cricket" icon="cricket" surface="Matting" price={'\u20b91,400 / hr'} active={court === 'court-b'} onClick={() => setCourt('court-b')} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3">
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground">Selected</p>
                      <p className="mt-1 text-xs font-bold">Court A / 7:00 PM</p>
                      <PriceTag amountPaise={120000} size="sm" className="mt-1" />
                    </div>
                    <CountdownRing seconds={600} autoStart={false} label="Finish checkout" />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Button onClick={() => setSheetOpen(true)}>Review selection</Button>
                    <Button variant="outline" onClick={() => toast.success('Slot held for 10 minutes', { description: 'Preview only. No booking was created.' })}>
                      <Sparkles className="size-4" aria-hidden /> Show toast
                    </Button>
                  </div>
                  <div className="flex items-start gap-2 text-[11px] leading-5 text-muted-foreground">
                    <LockKeyhole className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                    Pay at venue stays available. Online money is never marked paid from a redirect.
                  </div>
                </div>
              </div>
              <div className="mt-4 rounded-2xl border border-border bg-card p-5">
                <p className="text-[11px] font-bold text-muted-foreground">Onboarding progress</p>
                <div className="mt-4"><Stepper steps={[{ label: 'Venue' }, { label: 'Courts' }, { label: 'Hours' }, { label: 'Publish' }]} current={step} onStepClick={setStep} /></div>
                <div className="mt-4 flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setStep((value) => Math.max(1, value - 1))}>Back</Button>
                  <Button size="sm" onClick={() => setStep((value) => Math.min(4, value + 1))}>Continue <ArrowRight className="size-3.5" aria-hidden /></Button>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="forms" className="mt-5">
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
                  <p className="text-[11px] font-bold text-muted-foreground">Actions</p>
                  <div className="flex flex-wrap gap-2">
                    <Button>Book slot</Button>
                    <Button variant="premium">Pay at venue</Button>
                    <Button variant="outline">View details</Button>
                    <Button variant="ghost">Cancel</Button>
                    <Button variant="destructive">Close court</Button>
                    <Button loading>Holding</Button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary"><Sparkles className="size-3.5" aria-hidden /> Quick add</Button>
                    <Button size="icon" variant="outline" aria-label="Copy booking link"><Copy /></Button>
                    <Button size="icon-sm" variant="ghost" aria-label="More actions"><ArrowRight /></Button>
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                    <Badge>Confirmed</Badge><Badge variant="lime">Available</Badge><Badge variant="warn">Hold expiring</Badge><Badge variant="danger">Blocked</Badge>
                  </div>
                  <div className="flex flex-wrap gap-3 border-t border-border pt-4">
                    <LanguageToggle options={[{ code: 'en', label: 'English', available: true }, { code: 'hi', label: 'Hindi', available: false }, { code: 'mr', label: 'Marathi', available: false }]} value="en" />
                    <ThemeToggle />
                  </div>
                </div>
                <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
                  <p className="text-[11px] font-bold text-muted-foreground">Fields</p>
                  <div className="space-y-2"><Label htmlFor="demo-name">Player name</Label><Input id="demo-name" placeholder="e.g. Arjun" autoComplete="name" /></div>
                  <div className="space-y-2"><Label htmlFor="demo-phone">Mobile number</Label><PhoneInput id="demo-phone" placeholder="98765 43210" aria-describedby="demo-phone-help" /><p id="demo-phone-help" className="text-[10px] text-muted-foreground">We send the booking pass and hold updates here.</p></div>
                  <div className="space-y-2"><Label htmlFor="demo-court">Court</Label><Select defaultValue="court-a"><SelectTrigger id="demo-court"><SelectValue placeholder="Choose a court" /></SelectTrigger><SelectContent><SelectItem value="court-a">Court A / 5v5</SelectItem><SelectItem value="court-b">Court B / 7v7</SelectItem></SelectContent></Select></div>
                  <div className="space-y-2"><Label htmlFor="demo-note">Booking note</Label><Textarea id="demo-note" placeholder="Optional note for the venue" rows={2} /></div>
                  <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3"><p className="text-xs font-bold">Verify mobile</p><OTPInput label="Verification code" value={otp} onChange={setOtp} onComplete={() => toast.success('Preview code complete')} /><p className="text-[10px] text-muted-foreground">{otp.length === 6 ? 'Complete. Preview state only.' : 'Six digits. Paste is supported.'}</p></div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="feedback" className="mt-5">
              <div className="grid gap-4 lg:grid-cols-3">
                <div className="rounded-2xl border border-border bg-card p-5">
                  <p className="text-[11px] font-bold text-muted-foreground">States</p>
                  <div className="mt-4 space-y-3"><Skeleton className="h-3 w-4/5" /><Skeleton className="h-3 w-3/5" /><Skeleton className="h-3 w-2/3" /></div>
                  <div className="mt-4"><EmptyState title="No bookings yet" description="The empty state tells the owner what happens next." action={<Button size="sm" variant="outline">View calendar</Button>} /></div>
                </div>
                <div className="rounded-2xl border border-border bg-card p-5">
                  <p className="text-[11px] font-bold text-muted-foreground">Disclosure</p>
                  <Accordion type="single" collapsible className="mt-3"><AccordionItem value="policy"><AccordionTrigger>What happens when the hold expires?</AccordionTrigger><AccordionContent>The slot returns to the live calendar automatically.</AccordionContent></AccordionItem></Accordion>
                  <Dialog>
                    <DialogTrigger asChild><Button variant="outline" size="sm" className="mt-3">Open dialog</Button></DialogTrigger>
                    <DialogContent><DialogHeader><DialogTitle>Close Court B?</DialogTitle><DialogDescription>Players see it as closed until you reopen it. Existing bookings are not cancelled.</DialogDescription></DialogHeader><div className="flex justify-end gap-2"><Button variant="ghost">Cancel</Button><Button variant="destructive">Close court</Button></div></DialogContent>
                  </Dialog>
                </div>
                <div className="rounded-2xl border border-border bg-card p-5">
                  <p className="text-[11px] font-bold text-muted-foreground">Sports & facilities</p>
                  <div className="mt-3 flex flex-wrap gap-2">{SPORTS.map((sport) => <span key={sport.name} className="grid size-11 place-items-center rounded-xl border border-border bg-muted/40 text-primary"><SportIcon name={sport.name} label={sport.label} className="size-5" /></span>)}</div>
                  <div className="mt-4 flex flex-wrap gap-2">{FACILITIES.map((facility) => <span key={facility} className="grid size-11 place-items-center rounded-lg border border-border bg-background text-muted-foreground"><FacilityIcon name={facility} className="size-4" /></span>)}</div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </Section>

        <Section id="motion" eyebrow="04 / Motion & accessibility" title="The floor is 44px and AA." description="Motion is optional. The interface stays usable without it.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[['44px', 'Minimum mobile target'], ['AA', 'Text and control contrast'], ['Visible', 'Keyboard focus'], ['Reduced', 'Motion opt-out']].map(([value, label]) => (
              <div key={label} className="rounded-xl border border-border bg-card p-4"><p className="font-display text-2xl font-semibold text-primary">{value}</p><p className="mt-1 text-[11px] font-semibold text-muted-foreground">{label}</p></div>
            ))}
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {[['01', 'Pick a slot', 'One tap selects.'], ['02', 'Hold the slot', 'A visible timer.'], ['03', 'Pay at the venue', 'No fake success.']].map(([number, title, body]) => (
              <div key={number} className="rounded-xl border border-border bg-card p-5"><span className="font-display text-3xl font-semibold text-primary">{number}</span><h3 className="mt-4 font-display text-base font-semibold">{title}</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">{body}</p></div>
            ))}
          </div>
          <MotionStage><MotionReveal className="mt-4 rounded-xl border border-primary/20 bg-primary/[0.05] p-4 text-xs leading-5 text-muted-foreground">`prefers-reduced-motion` is respected. No parallax. No autoplay. No animation blocks a tap target.</MotionReveal></MotionStage>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <ul className="space-y-2 rounded-xl border border-border bg-card p-4 text-xs leading-5 text-muted-foreground">
              <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> Every input has a real label.</li>
              <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> Slot state is announced as text, not colour alone.</li>
              <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> Sheets and dialogs keep focus and return it.</li>
            </ul>
            <div className="rounded-xl border border-warning/30 bg-warning/[0.06] p-4 text-xs leading-5 text-muted-foreground">
              <p className="flex items-center gap-2 font-bold text-foreground"><Info className="size-4 text-warning" aria-hidden /> Still hidden</p>
              <p className="mt-2">Hindi/Marathi copy, owner photographs and template families remain unapproved for real users.</p>
            </div>
          </div>
        </Section>
      </main>

      <footer className="border-t border-border bg-card">
        <div className="container-wide flex flex-col gap-2 py-6 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>Phase 1 design system / preview only / no production flag enabled.</p>
          <p className="flex flex-wrap items-center gap-2"><Wifi className="size-3.5" aria-hidden /> {BRAND_DOMAIN} (config only) / <Link className="font-bold text-foreground underline underline-offset-4" href="/">Exit preview</Link></p>
        </div>
      </footer>

      <BottomSheet open={sheetOpen} onOpenChange={setSheetOpen} title="Book Court A" description="Thursday, 14 November / 7:00 PM / 60 minutes" footer={<Button className="w-full">Continue to details <ArrowRight className="size-4" aria-hidden /></Button>}>
        <div className="space-y-3 text-xs text-muted-foreground">
          <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-3"><span className="flex items-center gap-2"><SportIcon name="football" className="size-4 text-primary" label="Football" /> Court A / 5v5</span><PriceTag amountPaise={120000} size="sm" /></div>
          <p>This sheet is the mobile summary. The actual booking remains server-authoritative.</p>
        </div>
      </BottomSheet>
    </div>
  );
}

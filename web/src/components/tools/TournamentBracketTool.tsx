'use client';

import * as React from 'react';
import { Copy, Check, MessageCircle, Printer, Shuffle, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToolLeadGate } from '@/components/tools/ToolLeadGateModal';
import { escapeHtml, openWatermarkedPdfPrint } from '@/components/tools/WatermarkedPdfSheet';

type BracketSize = 4 | 8 | 16;

const DEFAULT_TEAMS = [
  'Bhiwandi Blasters',
  'Thane Strikers',
  'Kharghar Kings',
  'Vashi Vipers',
  'Powai Panthers',
  'Andheri Aces',
  'Dadar Daredevils',
  'Borivali Bulls',
  'Nerul Ninjas',
  'Kalyan Knights',
  'Airoli Avengers',
  'Chembur Chargers',
  'Mulund Mavericks',
  'Bandra Breakers',
  'Goregaon Giants',
  'Parel Predators',
];

function buildRounds(teams: string[]): Array<{ title: string; matches: Array<[string, string]> }> {
  const rounds: Array<{ title: string; matches: Array<[string, string]> }> = [];
  let current = [...teams];
  let roundIndex = 1;

  while (current.length >= 2) {
    const count = current.length;
    const title =
      count === 2
        ? 'Final'
        : count === 4
          ? 'Semi-Finals'
          : count === 8
            ? 'Quarter-Finals'
            : `Round ${roundIndex}`;
    const matches: Array<[string, string]> = [];
    const nextRound: string[] = [];
    for (let i = 0; i < count; i += 2) {
      const a = current[i] || `Team ${i + 1}`;
      const b = current[i + 1] || `Team ${i + 2}`;
      matches.push([a, b]);
      nextRound.push(`Winner M${i / 2 + 1}`);
    }
    rounds.push({ title, matches });
    current = nextRound;
    roundIndex += 1;
  }
  return rounds;
}

export function TournamentBracketTool() {
  const [size, setSize] = React.useState<BracketSize>(8);
  const [tournamentName, setTournamentName] = React.useState('Saturday Night Box Cricket Cup');
  const [turfName, setTurfName] = React.useState('Your Turf Name');
  const [entryFee, setEntryFee] = React.useState('1500');
  const [teams, setTeams] = React.useState<string[]>(() => DEFAULT_TEAMS.slice(0, 16));
  const [copied, setCopied] = React.useState(false);
  const { requireLeadThen, modal } = useToolLeadGate('tournament-bracket', turfName);

  const activeTeams = React.useMemo(() => teams.slice(0, size), [teams, size]);
  const rounds = React.useMemo(() => buildRounds(activeTeams), [activeTeams]);

  const shuffleTeams = () => {
    setTeams((prev) => {
      const head = prev.slice(0, size);
      for (let i = head.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [head[i], head[j]] = [head[j], head[i]];
      }
      return [...head, ...prev.slice(size)];
    });
  };

  const whatsappText = React.useMemo(() => {
    const lines = [
      `🏆 *${tournamentName || 'Box Cricket Knockout'}*`,
      `📍 Venue: ${turfName || 'Local Turf'}`,
      entryFee ? `💰 Entry Fee: ₹${entryFee} / team` : '',
      '━━━━━━━━━━━━━━━━━━',
      `*${rounds[0]?.title || 'Round 1'} Fixtures:*`,
      ...(rounds[0]?.matches || []).map(
        ([a, b], idx) => `Match ${idx + 1}: ${a} vs ${b}`
      ),
      '',
      'Built free on BookTurfly.in (0% commission turf booking software)',
    ].filter(Boolean);
    return lines.join('\n');
  }, [entryFee, rounds, tournamentName, turfName]);

  const copyFixtures = () => {
    requireLeadThen(async () => {
      try {
        await navigator.clipboard.writeText(whatsappText);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        // Clipboard blocked.
      }
    }, 'copy fixtures');
  };

  const shareWhatsApp = () => {
    requireLeadThen(() => {
      window.open(`https://wa.me/?text=${encodeURIComponent(whatsappText)}`, '_blank', 'noopener,noreferrer');
    }, 'share on WhatsApp');
  };

  const printWatermarkedPdf = () => {
    requireLeadThen(() => {
      const roundsHtml = rounds
        .map(
          (round) => `
          <div>
            <p class="label" style="margin-bottom:8px;color:#14532D;">${escapeHtml(round.title)}</p>
            ${round.matches
              .map(
                ([a, b], idx) => `
                <div class="match-box">
                  <p class="match-title">Match ${idx + 1}</p>
                  <p class="team">${escapeHtml(a)}</p>
                  <p class="vs">vs</p>
                  <p class="team">${escapeHtml(b)}</p>
                </div>`
              )
              .join('')}
          </div>`
        )
        .join('');

      openWatermarkedPdfPrint({
        title: tournamentName || 'Box Cricket Knockout Bracket',
        subtitle: `${turfName || 'Local Turf'} · ${size} Teams · Entry Pool ₹${((Number(entryFee) || 0) * size).toLocaleString('en-IN')}`,
        bodyHtml: `<div class="grid-${Math.min(4, rounds.length)}">${roundsHtml}</div>`,
        landscape: size >= 8,
      });
    }, 'download PDF poster');
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Tournament name
          </span>
          <input
            type="text"
            value={tournamentName}
            onChange={(event) => setTournamentName(event.target.value)}
            maxLength={80}
            className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground sm:text-sm"
          />
        </label>

        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Venue / Turf name
          </span>
          <input
            type="text"
            value={turfName}
            onChange={(event) => setTurfName(event.target.value)}
            maxLength={80}
            className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground sm:text-sm"
          />
        </label>

        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Entry fee per team (₹)
          </span>
          <input
            type="number"
            inputMode="numeric"
            value={entryFee}
            onChange={(event) => setEntryFee(event.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground sm:text-sm"
          />
        </label>

        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Teams count
          </span>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {([4, 8, 16] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setSize(option)}
                aria-pressed={size === option}
                className={cn(
                  'min-h-11 rounded-xl border text-xs font-extrabold transition-colors',
                  size === option
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground'
                )}
              >
                {option} Teams
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Team editor */}
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-foreground">
            Team names ({size} teams)
          </h2>
          <button
            type="button"
            onClick={shuffleTeams}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 text-xs font-bold text-foreground hover:border-primary/40"
          >
            <Shuffle className="size-3.5" aria-hidden /> Randomize draw
          </button>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {activeTeams.map((team, idx) => (
            <input
              key={idx}
              type="text"
              value={team}
              maxLength={40}
              aria-label={`Team ${idx + 1}`}
              onChange={(event) => {
                const value = event.target.value;
                setTeams((prev) => prev.map((t, i) => (i === idx ? value : t)));
              }}
              className="h-11 rounded-xl border border-input bg-background px-3 text-base font-medium text-foreground sm:text-xs"
            />
          ))}
        </div>
      </div>

      {/* Generated bracket preview */}
      <div className="rounded-2xl border border-border bg-[#0b130e] p-5 text-white shadow-lg print:border-black print:bg-white print:text-black">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#c9f16c]">
              <Trophy className="size-3.5" aria-hidden /> Knockout Bracket
            </p>
            <h2 className="mt-1 font-display text-xl font-bold">{tournamentName}</h2>
            <p className="text-xs text-white/70">
              {turfName} · {size} Teams · Total pool ₹
              {((Number(entryFee) || 0) * size).toLocaleString('en-IN')}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 print:hidden">
            <button
              type="button"
              onClick={copyFixtures}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/15"
            >
              {copied ? <Check className="size-3.5 text-[#c9f16c]" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
              {copied ? 'Copied' : 'Copy fixtures'}
            </button>
            <button
              type="button"
              onClick={shareWhatsApp}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#16A34A] px-3.5 text-xs font-bold text-white hover:opacity-95"
            >
              <MessageCircle className="size-3.5" aria-hidden /> Share on WhatsApp
            </button>
            <button
              type="button"
              onClick={printWatermarkedPdf}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#c9f16c] px-3.5 text-xs font-extrabold text-[#0b160d]"
            >
              <Printer className="size-3.5" aria-hidden /> Download PDF Poster
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-4 overflow-x-auto md:grid-cols-3 lg:grid-cols-4">
          {rounds.map((round) => (
            <div key={round.title} className="space-y-2.5">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#c9f16c]">
                {round.title}
              </p>
              {round.matches.map(([teamA, teamB], idx) => (
                <div
                  key={`${round.title}-${idx}`}
                  className="rounded-xl border border-white/15 bg-white/[0.05] p-3 text-xs"
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                    Match {idx + 1}
                  </p>
                  <p className="mt-1.5 font-semibold text-white">{teamA}</p>
                  <p className="my-1 text-[10px] font-bold text-[#c9f16c]">vs</p>
                  <p className="font-semibold text-white">{teamB}</p>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      {modal}
    </div>
  );
}

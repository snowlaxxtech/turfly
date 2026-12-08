'use client';

import * as React from 'react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export function FormSection({
  id,
  eyebrow,
  title,
  description,
  action,
  children,
  className,
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const headingId = id ? `${id}-heading` : undefined;
  return (
    <section
      id={id}
      tabIndex={id ? -1 : undefined}
      aria-labelledby={headingId}
      className={cn(
        'scroll-mt-28 rounded-2xl border border-border bg-card p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
          ) : null}
          <h2 id={headingId} className="mt-0.5 font-display text-base font-bold tracking-tight text-foreground">
            {title}
          </h2>
          {description ? <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-muted-foreground">{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function FieldLabel({
  htmlFor,
  children,
  required,
  hint,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  required?: boolean;
  hint?: string;
}) {
  return (
    <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
      <Label htmlFor={htmlFor}>
        {children}
        {required && (
          <>
            <span aria-hidden className="ml-1 text-destructive">
              *
            </span>
            <span className="sr-only"> required</span>
          </>
        )}
      </Label>
      {hint && <span className="text-[10px] font-semibold text-muted-foreground">{hint}</span>}
    </div>
  );
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(
        'h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground shadow-sm focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm',
        props.className,
      )}
    />
  );
}

export function Checkbox({
  id,
  checked,
  onChange,
  children,
  disabled,
  title,
  invalid,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
  disabled?: boolean;
  title?: string;
  invalid?: boolean;
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border bg-background p-3 text-xs leading-relaxed text-muted-foreground',
        disabled && 'cursor-not-allowed opacity-60',
        invalid && 'border-destructive/40',
      )}
      title={title}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        aria-invalid={invalid || undefined}
        className="mt-0.5 size-4 shrink-0 accent-primary"
      />
      <span>{children}</span>
    </label>
  );
}

export function FilePickerButton({
  accept,
  multiple,
  onFiles,
  children,
  className,
  busy,
}: {
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  children: React.ReactNode;
  className?: string;
  busy?: boolean;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        aria-busy={busy || undefined}
        title={busy ? 'Uploading...' : undefined}
        className={cn(
          'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-[11px] font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          className,
        )}
      >
        {children}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={(event) => {
          const files = Array.from(event.target.files || []);
          if (files.length) onFiles(files);
          event.currentTarget.value = '';
        }}
      />
    </>
  );
}

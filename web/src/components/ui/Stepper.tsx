import * as React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface StepperStep {
  label: string;
  description?: string;
}

export interface StepperProps extends React.HTMLAttributes<HTMLOListElement> {
  steps: StepperStep[];
  current: number;
  onStepClick?: (step: number) => void;
}

export function Stepper({ steps, current, onStepClick, className, ...props }: StepperProps) {
  return (
    <ol className={cn('flex items-start gap-1 overflow-x-auto pb-1 no-scrollbar', className)} aria-label="Progress" {...props}>
      {steps.map((step, index) => {
        const number = index + 1;
        const complete = number < current;
        const active = number === current;
        return (
          <li key={step.label} className="flex min-w-0 flex-1 items-center gap-1">
            <button
              type="button"
              onClick={onStepClick ? () => onStepClick(number) : undefined}
              disabled={!onStepClick}
              aria-current={active ? 'step' : undefined}
              className={cn(
                'flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl px-2 text-left transition-colors',
                onStepClick && 'hover:bg-muted',
                !onStepClick && 'cursor-default'
              )}
            >
              <span
                className={cn(
                  'grid size-7 shrink-0 place-items-center rounded-full border text-[10px] font-black',
                  complete && 'border-primary bg-primary text-primary-foreground',
                  active && 'border-primary bg-background text-primary ring-2 ring-primary/15',
                  !complete && !active && 'border-border bg-background text-muted-foreground'
                )}
              >
                {complete ? <Check className="size-3.5" aria-hidden /> : number}
              </span>
              <span className="min-w-0">
                <span className={cn('block truncate text-[11px] font-bold', active ? 'text-foreground' : 'text-muted-foreground')}>{step.label}</span>
                {step.description ? <span className="block truncate text-[10px] text-muted-foreground/70">{step.description}</span> : null}
              </span>
            </button>
            {index < steps.length - 1 ? <span className={cn('h-px w-4 shrink-0', complete ? 'bg-primary/45' : 'bg-border')} aria-hidden /> : null}
          </li>
        );
      })}
    </ol>
  );
}

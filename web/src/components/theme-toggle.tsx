'use client';

import * as React from 'react';
import { Moon, Sun, Monitor } from 'lucide-react';
import { useTheme } from 'next-themes';
import { IconButton } from '@/components/ui/icon-button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { applyThemeWithWipe } from '@/lib/theme-wipe';
import { cn } from '@/lib/utils';

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);

  const applyWithWipe = React.useCallback(
    (nextTheme: 'light' | 'dark' | 'system') => {
      applyThemeWithWipe(setTheme, nextTheme, triggerRef.current);
    },
    [setTheme]
  );

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <IconButton
          ref={triggerRef}
          label="Change theme"
          variant="outline"
          size="icon-sm"
          className={cn(
            'h-10 w-10 rounded-full border-border bg-secondary/60 text-foreground hover:bg-secondary',
            className
          )}
        >
          <Sun className="size-4 dark:hidden" />
          <Moon className="hidden size-4 dark:block" />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40 rounded-xl p-1.5">
        <DropdownMenuItem
          onSelect={() => applyWithWipe('light')}
          className={cn('min-h-10 rounded-lg', theme === 'light' && 'bg-primary/10 font-bold text-primary')}
        >
          <Sun /> Light
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => applyWithWipe('dark')}
          className={cn('min-h-10 rounded-lg', theme === 'dark' && 'bg-primary/10 font-bold text-primary')}
        >
          <Moon /> Dark
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => applyWithWipe('system')}
          className={cn('min-h-10 rounded-lg', theme === 'system' && 'bg-primary/10 font-bold text-primary')}
        >
          <Monitor /> System
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

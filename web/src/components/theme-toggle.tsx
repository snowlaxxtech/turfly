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
import { cn } from '@/lib/utils';

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <IconButton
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
          onSelect={() => setTheme('light')}
          className={cn('min-h-10 rounded-lg', theme === 'light' && 'bg-primary/10 font-bold text-primary')}
        >
          <Sun /> Light
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => setTheme('dark')}
          className={cn('min-h-10 rounded-lg', theme === 'dark' && 'bg-primary/10 font-bold text-primary')}
        >
          <Moon /> Dark
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => setTheme('system')}
          className={cn('min-h-10 rounded-lg', theme === 'system' && 'bg-primary/10 font-bold text-primary')}
        >
          <Monitor /> System
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

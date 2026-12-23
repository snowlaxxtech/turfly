'use client';

import * as React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BRAND_CONFIG } from '@/config/brand';

export function VenueTabs({
  overview,
  courts,
  reviews,
  policies,
  reviewCount,
}: {
  overview: React.ReactNode;
  courts: React.ReactNode;
  reviews: React.ReactNode;
  policies: React.ReactNode;
  reviewCount: number;
}) {
  return (
    <Tabs defaultValue="overview" className="w-full">
      <TabsList className="h-auto w-full justify-start gap-4 overflow-x-auto rounded-none border-b border-border bg-transparent p-0 no-scrollbar sm:gap-7">
        <TabsTrigger
          value="overview"
          className="h-12 shrink-0 rounded-none border-b-2 border-transparent px-0 pb-0 text-sm font-semibold text-muted-foreground shadow-none hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
        >
          Overview
        </TabsTrigger>
        <TabsTrigger
          value="courts"
          className="h-12 shrink-0 rounded-none border-b-2 border-transparent px-0 pb-0 text-sm font-semibold text-muted-foreground shadow-none hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
        >
          Courts and hours
        </TabsTrigger>
        {BRAND_CONFIG.showPublicRatings ? (
          <TabsTrigger
            value="reviews"
            className="h-12 shrink-0 rounded-none border-b-2 border-transparent px-0 pb-0 text-sm font-semibold text-muted-foreground shadow-none hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
          >
            Reviews{reviewCount > 0 ? ` (${reviewCount})` : ''}
          </TabsTrigger>
        ) : null}
        <TabsTrigger
          value="policies"
          className="h-12 shrink-0 rounded-none border-b-2 border-transparent px-0 pb-0 text-sm font-semibold text-muted-foreground shadow-none hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none"
        >
          Policies
        </TabsTrigger>
      </TabsList>
      <TabsContent value="overview" className="mt-7 animate-fade-up">{overview}</TabsContent>
      <TabsContent value="courts" className="mt-7 animate-fade-up">{courts}</TabsContent>
      {BRAND_CONFIG.showPublicRatings ? (
        <TabsContent value="reviews" className="mt-7 animate-fade-up">{reviews}</TabsContent>
      ) : null}
      <TabsContent value="policies" className="mt-7 animate-fade-up">{policies}</TabsContent>
    </Tabs>
  );
}

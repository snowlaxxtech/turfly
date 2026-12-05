import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { clientKey, rateLimit } from '@/lib/ratelimit';
import { todayInIst } from '@/lib/cash/date';
import {
  aggregateCustomers,
  customersToCsv,
  normalizeCustomerPhone,
} from '@/app/owner/venues/[venueId]/customers/customer-data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const query = z.object({
  venue_id: z.string().uuid(),
});

export async function GET(req: Request) {
  const limited = rateLimit(clientKey(req, 'owner-customers-export'), 5, 60_000);
  if (!limited.ok) {
    return new Response('Too many exports. Try again shortly.', {
      status: 429,
      headers: { 'Retry-After': String(limited.retryAfter) },
    });
  }

  let supabase;
  try {
    supabase = await supabaseServerActionClient();
  } catch {
    return new Response('Server authentication is not configured.', { status: 501 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response('Unauthorized', { status: 401 });

  const parsed = query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return new Response('Invalid query', { status: 400 });
  const venueId = parsed.data.venue_id;

  const permission = await supabase.rpc('has_venue_permission', {
    p_venue_id: venueId,
    p_permission: 'export_data',
  });
  if (permission.error) return new Response('Export permission could not be verified.', { status: 403 });
  if (permission.data !== true) return new Response('Forbidden', { status: 403 });

  const [bookingsRes, suppressionsRes] = await Promise.all([
    supabase
      .from('bookings')
      .select('customer_name, customer_phone, customer_email, starts_at, total_amount_paise, status, public_code')
      .eq('venue_id', venueId)
      .order('starts_at', { ascending: false })
      .limit(5000),
    supabase
      .from('review_suppressions')
      .select('phone_normalized')
      .eq('venue_id', venueId)
      .limit(5000),
  ]);

  if (bookingsRes.error) return new Response('Export could not be prepared.', { status: 500 });

  const suppressed = new Set(
    ((suppressionsRes.data as Array<{ phone_normalized?: string }> | null) || [])
      .map((row) => row.phone_normalized || '')
      .filter(Boolean)
  );
  const customers = aggregateCustomers((bookingsRes.data as any[]) || []).map((customer) => ({
    ...customer,
    reviewOptOut: customer.phone ? suppressed.has(normalizeCustomerPhone(customer.phone) || '') : false,
  }));

  return new Response(customersToCsv(customers), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="turfly-customers-${venueId.slice(0, 8)}-${todayInIst()}.csv"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

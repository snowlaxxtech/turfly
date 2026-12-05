-- Turfly PostgreSQL Schema & Migrations
-- Target: Supabase / PostgreSQL with RLS, exclusion constraints, and deterministic pricing

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- 2. ENUMS & DOMAINS
CREATE TYPE venue_status AS ENUM ('draft', 'pending_review', 'approved', 'rejected', 'suspended');
CREATE TYPE booking_status AS ENUM ('held', 'pending_payment', 'confirmed', 'checked_in', 'completed', 'cancelled_by_customer', 'cancelled_by_venue', 'expired', 'no_show');
CREATE TYPE payment_status AS ENUM ('pending', 'paid', 'failed', 'refunded', 'pay_at_venue');
CREATE TYPE payment_method AS ENUM ('upi', 'card', 'netbanking', 'wallet', 'pay_at_venue');
CREATE TYPE venue_role AS ENUM ('owner', 'manager', 'staff', 'bookings_only');

-- 3. PROFILES & ROLES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.platform_roles (
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('platform_admin', 'support_agent')),
  granted_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (user_id, role)
);

-- 4. VENUES & TENANCY
CREATE TABLE IF NOT EXISTS public.venues (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  status venue_status DEFAULT 'pending_review',
  tagline TEXT,
  about TEXT,
  locality TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  address TEXT NOT NULL,
  google_maps_url TEXT,
  lat NUMERIC(9,6),
  lng NUMERIC(9,6),
  rating NUMERIC(2,1) DEFAULT 5.0,
  review_count INT DEFAULT 0,
  starting_price_paise BIGINT NOT NULL CHECK (starting_price_paise > 0),
  cover_image TEXT NOT NULL,
  gallery_images TEXT[] DEFAULT ARRAY[]::TEXT[],
  public_phone TEXT NOT NULL,
  public_email TEXT,
  cancellation_hours INT DEFAULT 4,
  refund_percentage INT DEFAULT 100,
  rain_policy TEXT,
  timezone TEXT DEFAULT 'Asia/Kolkata',
  verified BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_venues_slug ON public.venues(slug);
CREATE INDEX idx_venues_city_status ON public.venues(city, status);

CREATE TABLE IF NOT EXISTS public.venue_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role venue_role NOT NULL DEFAULT 'staff',
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(venue_id, user_id)
);

-- 5. COURTS & PHYSICAL RESOURCES
CREATE TABLE IF NOT EXISTS public.courts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  supported_sports TEXT[] NOT NULL,
  default_duration_minutes INT NOT NULL DEFAULT 60,
  buffer_minutes INT NOT NULL DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_courts_venue_id ON public.courts(venue_id);

-- 6. OPERATING HOURS
CREATE TABLE IF NOT EXISTS public.operating_hours (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  court_id UUID REFERENCES public.courts(id) ON DELETE CASCADE,
  weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  open_time TIME NOT NULL,
  close_time TIME NOT NULL,
  is_closed BOOLEAN DEFAULT false,
  UNIQUE(venue_id, court_id, weekday)
);

-- 7. DETERMINISTIC PRICING RULES
CREATE TABLE IF NOT EXISTS public.price_rules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  court_id UUID REFERENCES public.courts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  rule_type TEXT NOT NULL CHECK (rule_type IN ('default', 'weekday', 'weekend', 'peak_hours', 'special_date')),
  days_of_week INT[] DEFAULT NULL,
  start_time TIME DEFAULT NULL,
  end_time TIME DEFAULT NULL,
  start_date DATE DEFAULT NULL,
  end_date DATE DEFAULT NULL,
  price_per_hour_paise BIGINT NOT NULL CHECK (price_per_hour_paise > 0),
  priority INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 8. BOOKINGS & INVARIANT EXCLUSION CONSTRAINTS
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  public_code TEXT UNIQUE NOT NULL,
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE RESTRICT,
  court_id UUID NOT NULL REFERENCES public.courts(id) ON DELETE RESTRICT,
  sport_slug TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  time_range TSTZRANGE GENERATED ALWAYS AS (tstzrange(starts_at, ends_at, '[)')) STORED,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT,
  team_size INT DEFAULT 10,
  special_requests TEXT,
  amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
  tax_paise BIGINT DEFAULT 0,
  convenience_fee_paise BIGINT DEFAULT 0,
  total_amount_paise BIGINT NOT NULL CHECK (total_amount_paise >= 0),
  status booking_status NOT NULL DEFAULT 'confirmed',
  payment_status payment_status NOT NULL DEFAULT 'pending',
  payment_method payment_method,
  payment_transaction_id TEXT,
  booking_source TEXT DEFAULT 'marketplace',
  cancellation_reason TEXT,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  CHECK (ends_at > starts_at)
);

-- Database-level Exclusion Constraint: Prevent concurrent overlapping confirmed bookings on the same physical court!
ALTER TABLE public.bookings
  ADD CONSTRAINT exclude_overlapping_court_bookings
  EXCLUDE USING gist (
    court_id WITH =,
    time_range WITH &&
  )
  WHERE (status IN ('confirmed', 'held', 'pending_payment'));

CREATE INDEX idx_bookings_court_starts ON public.bookings(court_id, starts_at);
CREATE INDEX idx_bookings_public_code ON public.bookings(public_code);

-- 9. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_rules ENABLE ROW LEVEL SECURITY;

-- Public can read approved venues
CREATE POLICY "Public read approved venues" ON public.venues
  FOR SELECT USING (status = 'approved');

-- Venue owners/members can manage their venue
CREATE POLICY "Members manage venues" ON public.venues
  FOR ALL USING (
    owner_user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM public.venue_members 
      WHERE venue_id = venues.id AND user_id = auth.uid()
    )
  );

-- Public can read active courts
CREATE POLICY "Public read active courts" ON public.courts
  FOR SELECT USING (is_active = true);

-- Public can read active price rules
CREATE POLICY "Public read price rules" ON public.price_rules
  FOR SELECT USING (is_active = true);

-- Bookings: Customers can read booking by public code or phone, Venue owners can manage all their bookings
CREATE POLICY "Venue members view all venue bookings" ON public.bookings
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.venue_members 
      WHERE venue_id = bookings.venue_id AND user_id = auth.uid()
    )
  );

-- 10. ATOMIC RESERVATION FUNCTION (RPC)
CREATE OR REPLACE FUNCTION public.reserve_slot(
  p_venue_id UUID,
  p_court_id UUID,
  p_sport_slug TEXT,
  p_starts_at TIMESTAMPTZ,
  p_ends_at TIMESTAMPTZ,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_amount_paise BIGINT,
  p_payment_method payment_method
)
RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  v_conflict_count INT;
  v_booking_id UUID;
  v_public_code TEXT;
BEGIN
  -- 1. Check for overlapping reservations
  SELECT count(*)
  INTO v_conflict_count
  FROM public.bookings
  WHERE court_id = p_court_id
    AND status IN ('confirmed', 'held', 'pending_payment')
    AND tstzrange(p_starts_at, p_ends_at, '[)') && time_range;

  IF v_conflict_count > 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Slot is already reserved or held');
  END IF;

  -- 2. Generate random public code TRF-XXXXXX
  v_public_code := 'TRF-' || floor(100000 + random() * 900000)::text;

  -- 3. Insert confirmed booking
  INSERT INTO public.bookings (
    public_code,
    venue_id,
    court_id,
    sport_slug,
    starts_at,
    ends_at,
    customer_name,
    customer_phone,
    amount_paise,
    total_amount_paise,
    status,
    payment_status,
    payment_method
  ) VALUES (
    v_public_code,
    p_venue_id,
    p_court_id,
    p_sport_slug,
    p_starts_at,
    p_ends_at,
    p_customer_name,
    p_customer_phone,
    p_amount_paise,
    p_amount_paise,
    'confirmed',
    CASE WHEN p_payment_method = 'pay_at_venue' THEN 'pay_at_venue'::payment_status ELSE 'paid'::payment_status END,
    p_payment_method
  ) RETURNING id INTO v_booking_id;

  RETURN jsonb_build_object(
    'success', true, 
    'booking_id', v_booking_id, 
    'public_code', v_public_code
  );
END;
$$;

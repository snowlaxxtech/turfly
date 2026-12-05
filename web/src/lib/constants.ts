export const PUBLIC_URLS = {
  home: '/',
  turfs: (f?: { sport?: string; city?: string }) => {
    if (!f?.sport && !f?.city) return '/turfs';
    const qs = new URLSearchParams();
    if (f.sport) qs.set('sport', f.sport);
    if (f.city) qs.set('city', f.city);
    return `/turfs?${qs.toString()}`;
  },
  venue: (slug: string) => `/t/${slug}`,
  myBookings: '/account/bookings',
  guestLookup: '/account/guest-lookup',
  nearbyCities: ['Chennai', 'Bengaluru', 'Hyderabad', 'Mumbai', 'Delhi-NCR'],
};

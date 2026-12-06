export const DEMO_VENUE_CARD = {
  id: 'demo-venue',
  slug: 'turfly-testing-arena',
  name: 'BookTurfly Testing Arena',
  locality: 'Indiranagar',
  city: 'Bengaluru',
  rating: 0,
  review_count: 0,
  verified: false,
  cover_image: '/blog/local-seo-maps-turf.jpg',
  sports: ['football-5', 'box-cricket', 'badminton'],
  starting_price_paise: 50000,
};

export const DEMO_VENUE = {
  name: 'BookTurfly Testing Arena',
  owner: {
    name: 'Ravi Menon',
    role: 'Sample owner profile',
    note: 'This is placeholder content for layout review. It is not a live business or a real booking.',
  },
  locality: 'Indiranagar',
  city: 'Bengaluru',
  address: '100 Feet Road, Indiranagar, Bengaluru 560038',
  tagline: 'A neighbourhood arena for football, box cricket and badminton.',
  about:
    'This sample venue shows how an approved operator appears on BookTurfly. It has three playing areas, evening floodlights and a shared booking calendar. All details on this page are sample data for design review.',
  sports: ['Football 5v5', 'Box cricket', 'Badminton'],
  hours: [
    ['Monday to Friday', '06:00 - 23:00'],
    ['Saturday and Sunday', '06:00 - 00:00'],
  ],
  courts: [
    { name: 'Pitch 01', sport: 'Football 5v5', surface: 'Artificial turf', price: 'Rs. 900 / hour' },
    { name: 'Box 02', sport: 'Box cricket', surface: 'Netted turf', price: 'Rs. 1,100 / hour' },
    { name: 'Court 03', sport: 'Badminton', surface: 'Synthetic indoor', price: 'Rs. 500 / hour' },
  ],
  amenities: ['Floodlights', 'Changing rooms', 'Drinking water', 'Parking', 'Seating', 'First aid'],
  policies: [
    ['Cancellation', 'Free up to 12 hours before the slot'],
    ['Payment', 'Pay at the venue in this preview'],
    ['Rain', 'Venue credit when a covered court cannot be used'],
  ],
};

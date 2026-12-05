export type BookingDockState =
  | { phase: 'browse' }
  | {
      phase: 'selected';
      dateLabel: string;
      timeLabel: string;
      courtLabel: string;
      priceLabel: string;
      ctaLabel?: string;
    }
  | { phase: 'hidden' };

const BROWSE_STATE: BookingDockState = { phase: 'browse' };

let currentState: BookingDockState = BROWSE_STATE;
const listeners = new Set<() => void>();

export function setBookingDockState(next: BookingDockState) {
  currentState = next;
  listeners.forEach((listener) => listener());
}

export function subscribeBookingDock(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getBookingDockState() {
  return currentState;
}

export function getBookingDockServerState(): BookingDockState {
  return BROWSE_STATE;
}

export const bookingStatuses = ['held', 'confirmed', 'picked_up', 'returned', 'completed', 'cancelled', 'expired'] as const

export const bookingStatusLabels: Record<string, string> = {
  held: 'Waiting for payment',
  confirmed: 'Confirmed',
  picked_up: 'Picked up',
  returned: 'Returned',
  completed: 'Completed',
  cancelled: 'Cancelled',
  expired: 'Expired',
}

export const paymentStatusLabels: Record<string, string> = {
  pending: 'Payment pending',
  paid: 'Paid',
  failed: 'Payment failed',
  expired: 'Payment expired',
  refunded: 'Refunded',
}

export const rentalTypeLabels: Record<string, string> = {
  self_drive: 'Self-drive',
  with_driver: 'With a driver',
}

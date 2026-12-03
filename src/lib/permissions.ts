export const staffRoles = ['admin', 'management', 'superadmin']

export const roleLabels: Record<string, string> = {
  admin: 'Admin',
  management: 'Management',
  superadmin: 'Superadmin',
}

export const permissionLabels: Record<string, string> = {
  'car.read': 'View cars',
  'car.write': 'Add and edit cars and photos',
  'driver.read': 'View drivers',
  'driver.write': 'Add and edit drivers',
  'booking.read': 'View bookings',
  'booking.pickup': 'Record a pickup',
  'booking.return': 'Record a return',
  'booking.complete': 'Complete a booking',
  'booking.cancel': 'Cancel a booking',
  'refund.override': 'Override a refund amount',
  'booking.reassign_driver': 'Change the driver of a booking',
  'maintenance.write': 'Block a car for maintenance',
  'driver_block.write': 'Block a driver',
  'report.revenue.read': 'Revenue reports',
  'report.fleet.read': 'Fleet reports',
  'settings.manage': 'Business settings',
  'promotion.manage': 'Promotions, flash sales and their storefront banners',
  'voucher.manage': 'Vouchers and their storefront banners',
  'appearance.manage': 'The colors of the site',
  'permission.manage': 'What each role may do',
  'commission.read': 'View commission',
  'commission.bill': 'Issue commission statements',
  'member.read': 'View member applications and their documents',
  'member.review': 'Approve, reject and revoke members',
}

export function isStaff(role: string): boolean {
  return staffRoles.includes(role)
}

export function describePermission(permission: string): string {
  return permissionLabels[permission] ?? permission
}

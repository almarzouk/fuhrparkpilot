/** Status → badge tone. One colour language across the app. */
import type { Tone } from '@/components/ui';

export const tone: Record<string, Tone> = {
  // vehicles
  active: 'green', workshop: 'amber', decommissioned: 'gray', assigned: 'blue', pool: 'purple',
  // checks / deadlines
  open: 'amber', passed: 'green', failed: 'red', overdue: 'red', due_soon: 'amber', ok: 'green', done: 'green',
  pending_check: 'amber', ended: 'gray', left: 'gray', anonymized: 'gray',
  // bookings
  requested: 'amber', confirmed: 'blue', picked_up: 'purple', returned: 'green', cancelled: 'gray', rejected: 'red',
  // damages
  reported: 'red', assessment: 'amber', repaired: 'green', closed: 'gray', minor: 'gray', medium: 'amber', not_roadworthy: 'red',
  in_progress: 'blue', scheduled: 'blue', passed_with_defects: 'amber',
  // exchange
  soon: 'amber', manual: 'blue', none: 'green',
};

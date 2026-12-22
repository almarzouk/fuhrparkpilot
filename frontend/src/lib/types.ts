export type Role = 'admin' | 'disponent' | 'fahrer' | 'pruefer' | 'controlling';

export interface Me {
  id: number;
  name: string;
  email: string;
  role: Role;
  locale: 'de' | 'en';
  is_demo: boolean;
  tenant: { id: number; name: string };
  driver_id: number | null;
}

export interface Page<T> {
  data: T[];
  meta: { page: number; per_page: number; total: number; last_page: number; sum_cents?: number };
}

export interface Ref {
  id: number;
  name: string;
}

export interface Vehicle {
  id: number;
  plate: string;
  make: string;
  model: string;
  vin?: string;
  vehicle_type: 'pkw' | 'transporter' | 'lkw';
  usage_type: 'assigned' | 'pool';
  required_licence_class: string;
  fuel_type: string;
  first_registration: string | null;
  odometer_km: number;
  status: 'active' | 'workshop' | 'decommissioned';
  notes?: string | null;
  location?: Ref | null;
  cost_center?: { id: number; code: string; name: string } | null;
  driver?: Ref | null;
  next_deadline?: { type: string; due_on: string } | null;
  blockers?: string[];
  leasing?: {
    lessor: string;
    contract_no: string;
    start_date: string;
    end_date: string;
    start_km: number;
    included_km: number;
    monthly_rate_cents: number;
    extra_km_cents: number;
    forecast: { driven_km: number; forecast_km: number; included_km: number; over_km: number; extra_cost_cents: number; progress_percent: number };
  } | null;
}

export interface Licence {
  document_type: 'card' | 'paper';
  issued_on: string;
  expires_on: string | null;
  issuing_country: string;
  restrictions: string | null;
  classes: { class: string; valid_until: string | null }[];
  exchange_deadline: string | null;
  exchange_status: 'none' | 'soon' | 'overdue' | 'manual';
}

export interface Driver {
  id: number;
  personnel_no: string;
  first_name: string;
  last_name: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  status: 'active' | 'left' | 'anonymized';
  left_on: string | null;
  has_login: boolean;
  location?: Ref | null;
  cost_center?: { id: number; code: string } | null;
  licence?: Licence;
  check?: { next_due_on: string | null; overdue: boolean; last_passed_at: string | null };
  blockers?: string[];
  checks?: LicenceCheck[];
  assignments?: { id: number; status: string; starts_on: string; ends_on: string | null; vehicle: { id: number; plate: string; name: string } }[];
}

export interface LicenceCheck {
  id: number;
  driver?: { id: number; name: string; personnel_no: string; location?: string | null };
  due_on: string;
  status: 'open' | 'passed' | 'failed';
  overdue: boolean;
  reason: string;
  performed_at: string | null;
  performed_by?: string | null;
  original_seen: boolean;
  classes_seen: string[] | null;
  expires_on_seen: string | null;
  restrictions_seen: string | null;
  note: string | null;
  reminded_at: string | null;
  escalated_at: string | null;
  events?: { type: string; at: string; actor: string | null }[];
  licence_on_file?: { document_type: string; issued_on: string; expires_on: string | null; restrictions: string | null; classes: string[] } | null;
  self_check?: boolean;
}

export interface Deadline {
  id: number;
  vehicle?: { id: number; plate: string; name: string };
  type: string;
  due_on: string;
  status: 'open' | 'done';
  overdue: boolean;
  done_at: string | null;
  note: string | null;
}

export interface Booking {
  id: number;
  vehicle?: { id: number; plate: string; name: string; odometer_km: number };
  driver?: Ref;
  starts_at: string;
  ends_at: string;
  purpose: string;
  destination: string | null;
  status: 'requested' | 'confirmed' | 'picked_up' | 'returned' | 'cancelled' | 'rejected';
  start_km: number | null;
  end_km: number | null;
  driven_km: number | null;
  protocols?: { type: 'pickup' | 'return'; km: number; fuel_level: number; clean: boolean; damage_noted: boolean; notes: string | null; recorded_at: string }[];
  events?: { type: string; at: string; actor: string | null }[];
}

export interface RepairOrder {
  id: number;
  vehicle?: { id: number; plate: string; name: string };
  damage_id: number | null;
  assignee?: Ref | null;
  workshop_name: string;
  description: string;
  status: 'open' | 'in_progress' | 'done';
  estimated_cost_cents: number | null;
  final_cost_cents: number | null;
  completed_at: string | null;
  created_at: string;
}

export interface Damage {
  id: number;
  vehicle?: { id: number; plate: string; name: string };
  driver?: Ref | null;
  reported_by?: string | null;
  occurred_at: string;
  location_text: string | null;
  description: string;
  severity: 'minor' | 'medium' | 'not_roadworthy';
  status: 'reported' | 'assessment' | 'workshop' | 'repaired' | 'closed';
  third_party: boolean;
  insurance_ref: string | null;
  cost_cents: number | null;
  allowed_transitions: string[];
  created_at: string;
  photos?: { id: number; url: string }[];
  events?: { from: string | null; to: string | null; type: string; note: string | null; at: string; actor: string | null }[];
  repair_orders?: RepairOrder[];
}

export interface Inspection {
  id: number;
  vehicle?: { id: number; plate: string; name: string; vehicle_type: string; odometer_km: number };
  template?: { id: number; name: string; items: { id: number; category: string; label: string }[] | null };
  inspector?: Ref | null;
  scheduled_on: string;
  performed_at: string | null;
  status: 'scheduled' | 'passed' | 'passed_with_defects' | 'failed';
  odometer_km: number | null;
  notes: string | null;
  next_due_on: string | null;
  findings?: { label: string; result: 'ok' | 'defect' | 'severe'; note: string | null }[];
}

export interface Instruction {
  id: number;
  title: string;
  body?: string;
  year: number;
  due_on: string;
  published_at: string | null;
  confirmations?: number;
  drivers?: number;
  confirmed_by_me?: boolean | null;
  confirmed_at?: string | null;
  missing?: { id: number; name: string; personnel_no: string }[];
  confirmed_count?: number;
}

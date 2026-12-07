import type { BaariClient } from './client';
import { call } from './call';
import type { Database } from './database.types';

type Enums = Database['public']['Enums'];
export type Sex = Enums['sex'];
export type EncounterType = Enums['encounter_type'];
export type EncounterStatus = Enums['encounter_status'];
export type ServiceCategory = Enums['service_category'];
export type BillStatus = Enums['bill_status'];
export type PaymentMethod = Enums['payment_method'];
export type MedicineForm = Enums['medicine_form'];
export type StockMovementType = Enums['stock_movement_type'];
export type LabOrderStatus = Enums['lab_order_status'];
export type WardType = Enums['ward_type'];
export type BedStatus = Enums['bed_status'];
export type AdmissionStatus = Enums['admission_status'];
export type DischargeType = Enums['discharge_type'];
export type NursingNoteKind = Enums['nursing_note_kind'];
export type AppointmentStatus = Enums['appointment_status'];
export type SurgeryStatus = Enums['surgery_status'];
export type ClaimStatus = Enums['claim_status'];
export type ShiftKind = Enums['shift_kind'];
export type ErTriage = Enums['er_triage'];
export type ErArrival = Enums['er_arrival'];
export type ErDisposition = Enums['er_disposition'];
export const ER_TRIAGES: ErTriage[] = ['red', 'yellow', 'green'];
export const ER_ARRIVALS: ErArrival[] = ['walk_in', 'ambulance', 'referred', 'police'];
export const ER_DISPOSITIONS: ErDisposition[] = [
  'discharged',
  'admitted',
  'referred',
  'lama',
  'expired',
];

export const CLAIM_STATUSES: readonly ClaimStatus[] = [
  'pre_auth_pending',
  'pre_auth_approved',
  'submitted',
  'query',
  'settled',
  'rejected',
];
export const SHIFT_KINDS: readonly ShiftKind[] = [
  'morning',
  'evening',
  'night',
  'general',
  'on_call',
];

export const SEXES: readonly Sex[] = ['male', 'female', 'other'];
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export const SERVICE_CATEGORIES: readonly ServiceCategory[] = [
  'consultation',
  'procedure',
  'lab',
  'pharmacy',
  'room',
  'nursing',
  'other',
];
export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'cash',
  'upi',
  'card',
  'bank',
  'insurance',
  'other',
];
export const MEDICINE_FORMS: readonly MedicineForm[] = [
  'tablet',
  'capsule',
  'syrup',
  'injection',
  'ointment',
  'drops',
  'inhaler',
  'powder',
  'device',
  'other',
];
export const WARD_TYPES: readonly WardType[] = [
  'general',
  'semi_private',
  'private',
  'icu',
  'nicu',
  'emergency',
  'maternity',
  'pediatric',
  'other',
];
export const DISCHARGE_TYPES: readonly DischargeType[] = [
  'recovered',
  'referred',
  'lama',
  'death',
  'absconded',
  'other',
];

// ---------------------------------------------------------------------------------------------
// Patients and consultations
// ---------------------------------------------------------------------------------------------
export interface Patient {
  id: string;
  organization_id: string;
  registered_clinic_id: string | null;
  uhid: string;
  full_name: string;
  sex: Sex | null;
  date_of_birth: string | null;
  dob_is_estimate: boolean;
  age_years: number | null;
  phone: string | null;
  email: string | null;
  guardian_name: string | null;
  address: string | null;
  city: string | null;
  blood_group: string | null;
  allergies: string | null;
  chronic_conditions: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type PatientInput = Partial<
  Omit<Patient, 'organization_id' | 'uhid' | 'created_at' | 'updated_at' | 'age_years'>
> & { full_name: string; age_years?: number | null };

export interface PatientBrief {
  id: string;
  uhid: string;
  full_name: string;
  sex?: Sex | null;
  age_years?: number | null;
}

export interface Vitals {
  id: string;
  patient_id: string;
  encounter_id: string | null;
  admission_id?: string | null;
  recorded_at: string;
  temperature_c: number | null;
  pulse: number | null;
  respiratory_rate: number | null;
  bp_systolic: number | null;
  bp_diastolic: number | null;
  spo2: number | null;
  weight_kg: number | null;
  height_cm: number | null;
  blood_sugar_mg_dl: number | null;
  pain_score: number | null;
  note: string | null;
}
export type VitalsInput = Partial<
  Omit<Vitals, 'id' | 'patient_id' | 'encounter_id' | 'admission_id' | 'recorded_at'>
>;

export interface PrescriptionItem {
  id?: string;
  medicine_id?: string | null;
  name: string;
  dose?: string | null;
  frequency?: string | null;
  timing?: string | null;
  duration_days?: number | null;
  quantity?: number | null;
  instructions?: string | null;
}

export interface Encounter {
  id: string;
  organization_id: string;
  clinic_id: string;
  patient_id: string;
  doctor_id: string | null;
  doctor_name: string | null;
  token_id: string | null;
  encounter_no: string;
  type: EncounterType;
  status: EncounterStatus;
  chief_complaint: string | null;
  history: string | null;
  examination: string | null;
  diagnosis: string | null;
  notes: string | null;
  advice: string | null;
  follow_up_date: string | null;
  started_at: string;
  completed_at: string | null;
  prescription: PrescriptionItem[];
  vitals: Vitals | null;
  triage: ErTriage | null;
  arrival_mode: ErArrival | null;
  is_mlc: boolean;
  disposition: ErDisposition | null;
  disposition_note: string | null;
}

/** A casualty case on the emergency board. Complaint and note are null for non-clinical staff. */
export interface ErCase {
  id: string;
  encounter_no: string;
  status: EncounterStatus;
  triage: ErTriage | null;
  arrival_mode: ErArrival | null;
  is_mlc: boolean;
  disposition: ErDisposition | null;
  disposition_note: string | null;
  chief_complaint: string | null;
  started_at: string;
  completed_at: string | null;
  doctor_name: string | null;
  patient: {
    id: string;
    uhid: string;
    full_name: string;
    sex: Sex | null;
    age_years: number | null;
    phone: string | null;
  };
}

export interface ErRegistration {
  patient_id?: string;
  full_name?: string;
  sex?: Sex;
  age_years?: number;
  phone?: string;
  triage: ErTriage;
  arrival_mode?: ErArrival;
  is_mlc?: boolean;
  chief_complaint?: string;
  doctor_id?: string;
}

export interface EncounterDetail extends Encounter {
  patient: Patient;
  clinic: { name: string; address_line: string | null; city: string | null; phone: string | null };
  doctor: {
    display_name: string;
    qualification: string | null;
    speciality: string | null;
    registration_number: string | null;
    registration_council: string | null;
  } | null;
  can_write: boolean;
  lab_orders: { id: string; order_no: string; status: LabOrderStatus; tests: string[] }[];
  previous: {
    id: string;
    started_at: string;
    diagnosis: string | null;
    doctor_name: string | null;
    prescription: string[] | null;
  }[];
}

export type EncounterInput = Partial<
  Pick<
    Encounter,
    | 'chief_complaint'
    | 'history'
    | 'examination'
    | 'diagnosis'
    | 'notes'
    | 'advice'
    | 'follow_up_date'
  >
> & { prescription?: PrescriptionItem[] };

export interface EncounterListItem {
  id: string;
  encounter_no: string;
  type: EncounterType;
  status: EncounterStatus;
  started_at: string;
  completed_at: string | null;
  diagnosis: string | null;
  doctor_id: string | null;
  doctor_name: string | null;
  patient: PatientBrief;
  token_no: number | null;
}

export interface PatientChart {
  patient: Patient;
  clinical_access: boolean;
  billing_access: boolean;
  encounters: Encounter[];
  vitals: Vitals[];
  lab_orders: {
    id: string;
    order_no: string;
    status: LabOrderStatus;
    ordered_at: string;
    tests: string[];
  }[];
  admissions: {
    id: string;
    admission_no: string;
    status: AdmissionStatus;
    admitted_at: string;
    discharged_at: string | null;
    final_diagnosis: string | null;
  }[];
  bills: {
    id: string;
    bill_no: string;
    status: BillStatus;
    created_at: string;
    total_paise: number;
    paid_paise: number;
  }[];
}

// ---------------------------------------------------------------------------------------------
// Billing
// ---------------------------------------------------------------------------------------------
export interface Service {
  id: string;
  organization_id: string;
  name: string;
  category: ServiceCategory;
  price_paise: number;
  tax_rate: number;
  is_active: boolean;
}

export interface BillItemInput {
  service_id?: string;
  description?: string;
  category?: ServiceCategory;
  quantity?: number;
  unit_price_paise?: number;
  tax_rate?: number;
}

export interface PaymentInput {
  amount_paise: number;
  method: PaymentMethod;
  reference?: string;
}

export interface BillInput {
  patient_id?: string;
  customer_name?: string;
  encounter_id?: string;
  items: BillItemInput[];
  discount_paise?: number;
  discount_reason?: string;
  notes?: string;
  payment?: PaymentInput;
}

export interface Bill {
  id: string;
  insurer?: string | null;
  tpa?: string | null;
  policy_no?: string | null;
  claim_no?: string | null;
  claim_status?: ClaimStatus | null;
  claim_amount_paise?: number | null;
  approved_paise?: number | null;
  claim_notes?: string | null;
  clinic_id: string;
  bill_no: string;
  status: BillStatus;
  patient_id: string | null;
  customer_name: string | null;
  encounter_id: string | null;
  admission_id: string | null;
  subtotal_paise: number;
  discount_paise: number;
  discount_reason: string | null;
  tax_paise: number;
  total_paise: number;
  paid_paise: number;
  due_paise: number;
  notes: string | null;
  created_at: string;
  finalized_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  patient: (PatientBrief & { phone: string | null }) | null;
  clinic: {
    name: string;
    address_line: string | null;
    city: string | null;
    phone: string | null;
    gstin: string | null;
  };
  items: {
    id: string;
    category: ServiceCategory;
    description: string;
    quantity: number;
    unit_price_paise: number;
    tax_rate: number;
    amount_paise: number;
    tax_paise: number;
    source_type: string | null;
  }[];
  payments: {
    id: string;
    amount_paise: number;
    method: PaymentMethod;
    reference: string | null;
    note: string | null;
    received_at: string;
  }[];
}

export interface BillListItem {
  id: string;
  bill_no: string;
  status: BillStatus;
  created_at: string;
  total_paise: number;
  paid_paise: number;
  due_paise: number;
  patient_name: string;
  uhid: string | null;
  admission_id: string | null;
}

export interface CollectionReport {
  from: string;
  to: string;
  received_paise: number;
  refunded_paise: number;
  by_method: Partial<Record<PaymentMethod, number>>;
  billed_by_category: Partial<Record<ServiceCategory, number>>;
  bills_count: number;
  billed_paise: number;
  outstanding_paise: number;
  by_staff: { name: string; amount_paise: number }[];
}

// ---------------------------------------------------------------------------------------------
// Pharmacy
// ---------------------------------------------------------------------------------------------
export interface Medicine {
  id: string;
  organization_id: string;
  name: string;
  generic_name: string | null;
  form: MedicineForm;
  strength: string | null;
  manufacturer: string | null;
  hsn: string | null;
  tax_rate: number;
  mrp_paise: number | null;
  reorder_level: number;
  is_active: boolean;
  stock: number;
  next_expiry?: string | null;
  batch_mrp_paise?: number | null;
}
export type MedicineInput = Partial<Omit<Medicine, 'organization_id' | 'stock'>> & {
  name: string;
};

export interface Supplier {
  id: string;
  name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  drug_license_no: string | null;
  address: string | null;
  is_active: boolean;
  purchased_paise?: number;
  due_paise?: number;
  last_purchase_at?: string | null;
}
export type SupplierInput = Partial<
  Omit<Supplier, 'purchased_paise' | 'due_paise' | 'last_purchase_at'>
> & { name: string };

export interface PurchaseItem {
  id: string;
  medicine_id: string;
  batch_id: string | null;
  name: string;
  batch_no: string;
  expiry_date: string;
  quantity: number;
  cost_paise: number;
  mrp_paise: number | null;
  amount_paise: number;
}

export interface Purchase {
  id: string;
  supplier_id: string;
  supplier_name: string;
  purchase_no: string;
  invoice_no: string | null;
  invoice_date: string | null;
  total_paise: number;
  paid_paise: number;
  notes: string | null;
  created_at: string;
  created_by_name: string | null;
  item_count: number;
  items: PurchaseItem[] | null;
}

export interface PurchaseInput {
  supplier_id: string;
  invoice_no?: string;
  invoice_date?: string;
  notes?: string;
  paid_paise?: number;
  items: {
    medicine_id: string;
    batch_no: string;
    expiry_date: string;
    quantity: number;
    cost_paise: number;
    mrp_paise?: number;
  }[];
}

export interface StockBatch {
  id: string;
  medicine_id: string;
  batch_no: string;
  expiry_date: string;
  quantity: number;
  cost_paise: number | null;
  mrp_paise: number;
  supplier: string | null;
  received_at: string;
}

export interface MedicineDetail extends Medicine {
  batches: StockBatch[];
  movements: {
    type: StockMovementType;
    quantity: number;
    note: string | null;
    created_at: string;
    batch_no: string | null;
  }[];
}

export interface PharmacyOverview {
  medicines_count: number;
  stock_value_paise: number;
  low_stock: {
    id: string;
    name: string;
    strength: string | null;
    stock: number;
    reorder_level: number;
  }[];
  expiring: {
    batch_id: string;
    medicine: string;
    strength: string | null;
    batch_no: string;
    expiry_date: string;
    quantity: number;
  }[];
  pending_prescriptions: {
    encounter_id: string;
    encounter_no: string;
    completed_at: string;
    doctor_name: string | null;
    patient: PatientBrief;
    items: {
      name: string;
      medicine_id: string | null;
      quantity: number | null;
      frequency: string | null;
      duration_days: number | null;
    }[];
  }[];
}

export interface DispenseInput {
  patient_id?: string;
  customer_name?: string;
  encounter_id?: string;
  items: { medicine_id: string; quantity: number }[];
  discount_paise?: number;
  payment?: PaymentInput;
}

// ---------------------------------------------------------------------------------------------
// Laboratory
// ---------------------------------------------------------------------------------------------
export interface LabParameter {
  name: string;
  unit?: string | null;
  low?: number | null;
  high?: number | null;
  ref_text?: string | null;
}

export interface LabTest {
  id: string;
  organization_id: string;
  name: string;
  code: string | null;
  sample_type: string | null;
  price_paise: number;
  turnaround_hours: number | null;
  parameters: LabParameter[];
  is_active: boolean;
}
export type LabTestInput = Partial<Omit<LabTest, 'organization_id'>> & { name: string };

export interface LabResult {
  name: string;
  value: string | null;
  unit?: string | null;
  ref?: string | null;
  flag?: 'L' | 'H' | null;
}

export interface LabOrder {
  id: string;
  clinic_id: string;
  patient_id: string;
  encounter_id: string | null;
  order_no: string;
  status: LabOrderStatus;
  is_urgent: boolean;
  notes: string | null;
  ordered_at: string;
  collected_at: string | null;
  completed_at: string | null;
  patient: Patient;
  clinic: { name: string; address_line: string | null; city: string | null; phone: string | null };
  doctor_name: string | null;
  ordered_by_name: string | null;
  bill: { id: string; bill_no: string; total_paise: number; paid_paise: number } | null;
  items: {
    id: string;
    name: string;
    is_done: boolean;
    price_paise: number;
    parameters?: LabParameter[];
    results?: LabResult[] | null;
    result_note?: string | null;
    completed_at?: string | null;
  }[];
}

export interface LabOrderListItem {
  id: string;
  order_no: string;
  status: LabOrderStatus;
  is_urgent: boolean;
  ordered_at: string;
  completed_at: string | null;
  patient: PatientBrief;
  tests: string[];
  done: number;
  total: number;
  paid: boolean | null;
}

// ---------------------------------------------------------------------------------------------
// In-patients
// ---------------------------------------------------------------------------------------------
export interface BedBoardWard {
  id: string;
  name: string;
  type: WardType;
  floor: string | null;
  daily_rate_paise: number;
  is_active: boolean;
  beds: {
    id: string;
    label: string;
    status: BedStatus;
    daily_rate_paise: number | null;
    is_active: boolean;
    admission: {
      id: string;
      admission_no: string;
      admitted_at: string;
      patient_name: string;
      uhid: string;
      sex: Sex | null;
      doctor_name: string | null;
    } | null;
  }[];
}

export interface WardInput {
  id?: string;
  name: string;
  type?: WardType;
  floor?: string;
  daily_rate_paise?: number;
  is_active?: boolean;
  add_beds?: number;
  bed_prefix?: string;
}

export interface AdmitInput {
  doctor_id?: string;
  reason?: string;
  provisional_diagnosis?: string;
  attendant_name?: string;
  attendant_phone?: string;
  advance?: PaymentInput;
}

export interface DischargeInput {
  final_diagnosis?: string;
  discharge_type?: DischargeType;
  course?: string;
  treatment?: string;
  condition?: string;
  advice?: string;
  medications?: string;
  follow_up_date?: string;
}

export interface Admission {
  id: string;
  clinic_id: string;
  patient_id: string;
  doctor_id: string | null;
  admission_no: string;
  status: AdmissionStatus;
  admitted_at: string;
  reason: string | null;
  provisional_diagnosis: string | null;
  attendant_name: string | null;
  attendant_phone: string | null;
  final_diagnosis: string | null;
  discharge_type: DischargeType | null;
  discharge_summary?: {
    course?: string;
    treatment?: string;
    condition?: string;
    advice?: string;
    medications?: string;
    follow_up_date?: string;
  } | null;
  discharged_at: string | null;
  patient: Patient;
  clinic: { name: string; address_line: string | null; city: string | null; phone: string | null };
  doctor_name: string | null;
  bed: { id: string; label: string; ward: string; ward_type: WardType } | null;
  stays: {
    bed: string;
    ward: string;
    from_at: string;
    to_at: string | null;
    daily_rate_paise: number;
  }[];
  notes: {
    id: string;
    kind: NursingNoteKind;
    note: string;
    created_at: string;
    by: string | null;
  }[];
  vitals: Vitals[];
  bill: {
    id: string;
    bill_no: string;
    status: BillStatus;
    total_paise: number;
    paid_paise: number;
  } | null;
}

export interface AdmissionListItem {
  id: string;
  admission_no: string;
  status: AdmissionStatus;
  admitted_at: string;
  discharged_at: string | null;
  reason: string | null;
  patient: PatientBrief;
  doctor_name: string | null;
  bed: string | null;
  ward: string | null;
}

export interface HospitalDashboard {
  date: string;
  opd_tokens: number;
  opd_waiting: number;
  beds_total: number;
  beds_occupied: number;
  beds_cleaning: number;
  patients_total?: number;
  patients_new_today?: number;
  consultations_today?: number;
  inpatients?: number;
  admissions_today?: number;
  discharges_today?: number;
  lab_pending?: number;
  lab_completed_today?: number;
  low_stock?: number;
  expiring_soon?: number;
  collected_today_paise?: number;
  billed_today_paise?: number;
  outstanding_paise?: number;
  revenue_7d?: { date: string; amount_paise: number }[];
}

// ---------------------------------------------------------------------------------------------
// Scheduling: appointments and operation theatre
// ---------------------------------------------------------------------------------------------
export interface Appointment {
  id: string;
  clinic_id: string;
  patient_id: string;
  doctor_id: string | null;
  appointment_no: string;
  starts_at: string;
  ends_at: string;
  duration_minutes: number;
  status: AppointmentStatus;
  reason: string | null;
  notes: string | null;
  cancel_reason: string | null;
  encounter_id: string | null;
  doctor_name: string | null;
  patient: PatientBrief & { phone?: string | null };
}
export interface AppointmentInput {
  id?: string;
  patient_id?: string;
  doctor_id?: string | null;
  starts_at: string;
  duration_minutes?: number;
  reason?: string;
  notes?: string;
}

export interface Theatre {
  id: string;
  clinic_id: string;
  name: string;
  is_active: boolean;
}
export interface Surgery {
  id: string;
  clinic_id: string;
  theatre_id: string;
  theatre: string;
  patient_id: string;
  admission_id: string | null;
  admission_no: string | null;
  surgeon_id: string | null;
  surgeon_name: string | null;
  surgery_no: string;
  procedure: string;
  anaesthesia: string | null;
  anaesthetist: string | null;
  assistants: string | null;
  scheduled_at: string;
  ends_at: string;
  duration_minutes: number;
  status: SurgeryStatus;
  started_at: string | null;
  ended_at: string | null;
  pre_op_notes?: string | null;
  operative_notes?: string | null;
  cancel_reason: string | null;
  patient: PatientBrief & { allergies?: string | null; blood_group?: string | null };
}
export interface SurgeryInput {
  id?: string;
  theatre_id: string;
  patient_id?: string;
  admission_id?: string | null;
  surgeon_id?: string | null;
  procedure: string;
  anaesthesia?: string;
  anaesthetist?: string;
  assistants?: string;
  scheduled_at: string;
  duration_minutes?: number;
  pre_op_notes?: string;
}

// ---------------------------------------------------------------------------------------------
// Admin: insurance claims, audit log, duty roster
// ---------------------------------------------------------------------------------------------
export interface InsuranceInput {
  insurer: string;
  tpa?: string;
  policy_no?: string;
  claim_no?: string;
  claim_status?: ClaimStatus | null;
  claim_amount_paise?: number | null;
  approved_paise?: number | null;
  claim_notes?: string;
}
export interface HospitalAnalytics {
  from: string;
  to: string;
  daily: {
    date: string;
    consultations: number;
    new_patients: number;
    admissions: number;
    revenue_paise: number;
  }[];
  totals: {
    consultations: number;
    new_patients: number;
    appointments: number;
    no_shows: number;
    admissions: number;
    discharges: number;
    avg_stay_days: number | null;
    surgeries: number;
    lab_tests: number;
    beds: number;
    occupancy_pct: number | null;
    revenue_paise: number;
  };
  by_doctor: { name: string; consultations: number }[];
  revenue_by_category: Partial<Record<ServiceCategory, number>>;
  top_tests: { name: string; count: number }[];
  /** Null unless the viewer may read clinical data (counts only, no patients). */
  top_diagnoses: { name: string; count: number }[] | null;
}

export interface Claim {
  id: string;
  bill_no: string;
  created_at: string;
  status: BillStatus;
  total_paise: number;
  paid_paise: number;
  insurer: string;
  tpa: string | null;
  policy_no: string | null;
  claim_no: string | null;
  claim_status: ClaimStatus | null;
  claim_amount_paise: number | null;
  approved_paise: number | null;
  claim_updated_at: string | null;
  patient_name: string;
  uhid: string | null;
}
export interface AuditEntry {
  id: number;
  created_at: string;
  action: string;
  entity: string;
  entity_id: string | null;
  actor: string;
}
export interface Roster {
  staff: { profile_id: string; role: Enums['member_role']; name: string | null }[];
  shifts: {
    id: string;
    profile_id: string;
    shift_date: string;
    shift: ShiftKind;
    ward_id: string | null;
    ward: string | null;
    note: string | null;
  }[];
}

/** Hospital operations (patients, OPD, billing, pharmacy, lab, in-patients). */
export function hospitalApi(client: BaariClient) {
  return {
    // Staff
    setMemberRole: (orgId: string, profileId: string, role: Enums['member_role']) =>
      call<null, 'set_member_role'>(client, 'set_member_role', {
        p_org: orgId,
        p_profile: profileId,
        p_role: role,
      }),

    // Patients
    savePatient: (orgId: string, data: PatientInput) =>
      call<Patient, 'save_patient'>(client, 'save_patient', {
        p_org: orgId,
        p_data: data as never,
      }),
    searchPatients: (orgId: string, query: string, limit = 20) =>
      call<Patient[], 'search_patients'>(client, 'search_patients', {
        p_org: orgId,
        p_query: query,
        p_limit: limit,
      }),
    getPatientChart: (patientId: string) =>
      call<PatientChart, 'get_patient_chart'>(client, 'get_patient_chart', {
        p_patient: patientId,
      }),
    patientForToken: (tokenId: string) =>
      call<Patient, 'patient_for_token'>(client, 'patient_for_token', { p_token: tokenId }),

    // Consultations
    startEncounter: (
      clinicId: string,
      patientId: string,
      opts: { doctorId?: string; tokenId?: string; type?: EncounterType } = {},
    ) =>
      call<Encounter, 'start_encounter'>(client, 'start_encounter', {
        p_clinic: clinicId,
        p_patient: patientId,
        p_doctor: opts.doctorId,
        p_token: opts.tokenId,
        p_type: opts.type,
      }),
    getEncounter: (id: string) =>
      call<EncounterDetail, 'get_encounter'>(client, 'get_encounter', { p_id: id }),
    loadHospitalStarter: (clinicId: string) =>
      call<Record<string, number>, 'load_hospital_starter'>(client, 'load_hospital_starter', {
        p_clinic: clinicId,
      }),
    saveEncounter: (id: string, data: EncounterInput, complete = false) =>
      call<Encounter, 'save_encounter'>(client, 'save_encounter', {
        p_id: id,
        p_data: data as never,
        p_complete: complete,
      }),
    setEncounterStatus: (id: string, status: EncounterStatus) =>
      call<Encounter, 'set_encounter_status'>(client, 'set_encounter_status', {
        p_id: id,
        p_status: status,
      }),
    recordVitals: (patientId: string, data: VitalsInput, encounterId?: string) =>
      call<Vitals, 'record_vitals'>(client, 'record_vitals', {
        p_patient: patientId,
        p_data: data as never,
        p_encounter: encounterId,
      }),
    listEncounters: (clinicId: string, date?: string, doctorId?: string) =>
      call<EncounterListItem[], 'list_encounters'>(client, 'list_encounters', {
        p_clinic: clinicId,
        p_date: date,
        p_doctor: doctorId,
      }),

    // Billing
    saveService: (orgId: string, data: Partial<Service> & { name: string; price_paise: number }) =>
      call<Service, 'save_service'>(client, 'save_service', {
        p_org: orgId,
        p_data: data as never,
      }),
    createBill: (clinicId: string, data: BillInput, draft = false) =>
      call<Bill, 'create_bill'>(client, 'create_bill', {
        p_clinic: clinicId,
        p_data: data as never,
        p_draft: draft,
      }),
    addBillItem: (billId: string, item: BillItemInput) =>
      call<Bill, 'add_bill_item'>(client, 'add_bill_item', {
        p_bill: billId,
        p_item: item as never,
      }),
    removeBillItem: (itemId: string) =>
      call<Bill, 'remove_bill_item'>(client, 'remove_bill_item', { p_item: itemId }),
    setBillDiscount: (billId: string, discountPaise: number, reason?: string) =>
      call<Bill, 'set_bill_discount'>(client, 'set_bill_discount', {
        p_bill: billId,
        p_discount_paise: discountPaise,
        p_reason: reason,
      }),
    finalizeBill: (billId: string) =>
      call<Bill, 'finalize_bill'>(client, 'finalize_bill', { p_bill: billId }),
    addBillPayment: (billId: string, payment: PaymentInput, note?: string) =>
      call<Bill, 'add_bill_payment'>(client, 'add_bill_payment', {
        p_bill: billId,
        p_amount_paise: payment.amount_paise,
        p_method: payment.method,
        p_reference: payment.reference,
        p_note: note,
      }),
    cancelBill: (billId: string, reason: string) =>
      call<Bill, 'cancel_bill'>(client, 'cancel_bill', { p_bill: billId, p_reason: reason }),
    getBill: (billId: string) => call<Bill, 'get_bill'>(client, 'get_bill', { p_bill: billId }),
    listBills: (
      clinicId: string,
      opts: { from?: string; to?: string; patientId?: string; unpaidOnly?: boolean } = {},
    ) =>
      call<BillListItem[], 'list_bills'>(client, 'list_bills', {
        p_clinic: clinicId,
        p_from: opts.from,
        p_to: opts.to,
        p_patient: opts.patientId,
        p_unpaid_only: opts.unpaidOnly ?? false,
      }),
    getCollectionReport: (clinicId: string, from?: string, to?: string) =>
      call<CollectionReport, 'get_collection_report'>(client, 'get_collection_report', {
        p_clinic: clinicId,
        p_from: from,
        p_to: to,
      }),

    // Pharmacy
    saveMedicine: (orgId: string, data: MedicineInput) =>
      call<Medicine, 'save_medicine'>(client, 'save_medicine', {
        p_org: orgId,
        p_data: data as never,
      }),
    searchMedicines: (orgId: string, query = '', limit = 50) =>
      call<Medicine[], 'search_medicines'>(client, 'search_medicines', {
        p_org: orgId,
        p_query: query,
        p_limit: limit,
      }),
    receiveStock: (
      medicineId: string,
      data: {
        batch_no: string;
        expiry_date: string;
        quantity: number;
        mrp_paise?: number;
        cost_paise?: number;
        supplier?: string;
      },
    ) =>
      call<StockBatch, 'receive_stock'>(client, 'receive_stock', {
        p_medicine: medicineId,
        p_data: data as never,
      }),
    adjustStock: (batchId: string, delta: number, reason: string, type?: StockMovementType) =>
      call<StockBatch, 'adjust_stock'>(client, 'adjust_stock', {
        p_batch: batchId,
        p_delta: delta,
        p_reason: reason,
        p_type: type,
      }),
    dispenseMedicines: (clinicId: string, data: DispenseInput) =>
      call<{ dispense: { id: string; dispense_no: string }; bill: Bill }, 'dispense_medicines'>(
        client,
        'dispense_medicines',
        { p_clinic: clinicId, p_data: data as never },
      ),
    getPharmacyOverview: (clinicId: string) =>
      call<PharmacyOverview, 'get_pharmacy_overview'>(client, 'get_pharmacy_overview', {
        p_clinic: clinicId,
      }),
    getMedicineDetail: (medicineId: string) =>
      call<MedicineDetail, 'get_medicine_detail'>(client, 'get_medicine_detail', {
        p_medicine: medicineId,
      }),

    // Laboratory
    saveLabTest: (orgId: string, data: LabTestInput) =>
      call<LabTest, 'save_lab_test'>(client, 'save_lab_test', {
        p_org: orgId,
        p_data: data as never,
      }),
    createLabOrder: (
      clinicId: string,
      patientId: string,
      testIds: string[],
      opts: { encounterId?: string; urgent?: boolean; notes?: string; bill?: boolean } = {},
    ) =>
      call<LabOrder, 'create_lab_order'>(client, 'create_lab_order', {
        p_clinic: clinicId,
        p_patient: patientId,
        p_tests: testIds,
        p_encounter: opts.encounterId,
        p_urgent: opts.urgent ?? false,
        p_notes: opts.notes,
        p_bill: opts.bill ?? true,
      }),
    getLabOrder: (orderId: string) =>
      call<LabOrder, 'get_lab_order'>(client, 'get_lab_order', { p_order: orderId }),
    listLabOrders: (
      clinicId: string,
      opts: { status?: LabOrderStatus; date?: string; patientId?: string } = {},
    ) =>
      call<LabOrderListItem[], 'list_lab_orders'>(client, 'list_lab_orders', {
        p_clinic: clinicId,
        p_status: opts.status,
        p_date: opts.date,
        p_patient: opts.patientId,
      }),
    collectLabSample: (orderId: string) =>
      call<LabOrder, 'collect_lab_sample'>(client, 'collect_lab_sample', { p_order: orderId }),
    saveLabResults: (
      itemId: string,
      results: { name: string; value: string }[],
      note?: string,
      done = true,
    ) =>
      call<LabOrder, 'save_lab_results'>(client, 'save_lab_results', {
        p_item: itemId,
        p_results: results as never,
        p_note: note,
        p_done: done,
      }),
    cancelLabOrder: (orderId: string) =>
      call<LabOrder, 'cancel_lab_order'>(client, 'cancel_lab_order', { p_order: orderId }),

    // In-patients
    saveWard: (clinicId: string, data: WardInput) =>
      call<{ id: string }, 'save_ward'>(client, 'save_ward', {
        p_clinic: clinicId,
        p_data: data as never,
      }),
    saveBed: (
      wardId: string,
      data: { id?: string; label: string; daily_rate_paise?: number; is_active?: boolean },
    ) =>
      call<{ id: string }, 'save_bed'>(client, 'save_bed', {
        p_ward: wardId,
        p_data: data as never,
      }),
    setBedStatus: (bedId: string, status: BedStatus) =>
      call<{ id: string }, 'set_bed_status'>(client, 'set_bed_status', {
        p_bed: bedId,
        p_status: status,
      }),
    admitPatient: (clinicId: string, patientId: string, bedId: string, data: AdmitInput = {}) =>
      call<Admission, 'admit_patient'>(client, 'admit_patient', {
        p_clinic: clinicId,
        p_patient: patientId,
        p_bed: bedId,
        p_data: data as never,
      }),
    transferBed: (admissionId: string, bedId: string) =>
      call<Admission, 'transfer_bed'>(client, 'transfer_bed', {
        p_admission: admissionId,
        p_bed: bedId,
      }),
    addNursingNote: (admissionId: string, note: string, kind: NursingNoteKind = 'note') =>
      call<{ id: string }, 'add_nursing_note'>(client, 'add_nursing_note', {
        p_admission: admissionId,
        p_note: note,
        p_kind: kind,
      }),
    recordAdmissionVitals: (admissionId: string, data: VitalsInput) =>
      call<Vitals, 'record_admission_vitals'>(client, 'record_admission_vitals', {
        p_admission: admissionId,
        p_data: data as never,
      }),
    dischargePatient: (admissionId: string, data: DischargeInput, finalizeBill = true) =>
      call<Admission, 'discharge_patient'>(client, 'discharge_patient', {
        p_admission: admissionId,
        p_data: data as never,
        p_finalize_bill: finalizeBill,
      }),
    cancelAdmission: (admissionId: string) =>
      call<Admission, 'cancel_admission'>(client, 'cancel_admission', {
        p_admission: admissionId,
      }),
    getAdmission: (admissionId: string) =>
      call<Admission, 'get_admission'>(client, 'get_admission', { p_admission: admissionId }),
    listAdmissions: (clinicId: string, status: AdmissionStatus | null = 'admitted') =>
      call<AdmissionListItem[], 'list_admissions'>(client, 'list_admissions', {
        p_clinic: clinicId,
        p_status: status ?? undefined,
      }),
    getBedBoard: (clinicId: string) =>
      call<BedBoardWard[], 'get_bed_board'>(client, 'get_bed_board', { p_clinic: clinicId }),

    // Dashboard
    getHospitalDashboard: (clinicId: string) =>
      call<HospitalDashboard, 'get_hospital_dashboard'>(client, 'get_hospital_dashboard', {
        p_clinic: clinicId,
      }),

    // Appointments
    saveAppointment: (clinicId: string, data: AppointmentInput) =>
      call<Appointment, 'save_appointment'>(client, 'save_appointment', {
        p_clinic: clinicId,
        p_data: data as never,
      }),
    setAppointmentStatus: (id: string, status: AppointmentStatus, reason?: string) =>
      call<Appointment, 'set_appointment_status'>(client, 'set_appointment_status', {
        p_id: id,
        p_status: status,
        p_reason: reason,
      }),
    beginAppointment: (id: string) =>
      call<{ encounter_id: string; appointment: Appointment }, 'begin_appointment'>(
        client,
        'begin_appointment',
        { p_id: id },
      ),
    listAppointments: (
      clinicId: string,
      from: string,
      opts: { to?: string; doctorId?: string; patientId?: string } = {},
    ) =>
      call<Appointment[], 'list_appointments'>(client, 'list_appointments', {
        p_clinic: clinicId,
        p_from: from,
        p_to: opts.to,
        p_doctor: opts.doctorId,
        p_patient: opts.patientId,
      }),

    // Operation theatre
    saveTheatre: (clinicId: string, data: { id?: string; name: string; is_active?: boolean }) =>
      call<Theatre, 'save_theatre'>(client, 'save_theatre', {
        p_clinic: clinicId,
        p_data: data as never,
      }),
    saveSurgery: (clinicId: string, data: SurgeryInput) =>
      call<Surgery, 'save_surgery'>(client, 'save_surgery', {
        p_clinic: clinicId,
        p_data: data as never,
      }),
    setSurgeryStatus: (id: string, status: SurgeryStatus, notes?: string) =>
      call<Surgery, 'set_surgery_status'>(client, 'set_surgery_status', {
        p_id: id,
        p_status: status,
        p_notes: notes,
      }),
    getSurgery: (id: string) => call<Surgery, 'get_surgery'>(client, 'get_surgery', { p_id: id }),
    listSurgeries: (clinicId: string, from: string, to?: string) =>
      call<{ theatres: Theatre[]; surgeries: Surgery[] }, 'list_surgeries'>(
        client,
        'list_surgeries',
        { p_clinic: clinicId, p_from: from, p_to: to },
      ),

    // Insurance, audit, roster
    setBillInsurance: (billId: string, data: InsuranceInput) =>
      call<Bill, 'set_bill_insurance'>(client, 'set_bill_insurance', {
        p_bill: billId,
        p_data: data as never,
      }),
    saveSupplier: (orgId: string, data: SupplierInput) =>
      call<Supplier, 'save_supplier'>(client, 'save_supplier', {
        p_org: orgId,
        p_data: data as never,
      }),
    listSuppliers: (orgId: string) =>
      call<Supplier[], 'list_suppliers'>(client, 'list_suppliers', { p_org: orgId }),
    createPurchase: (orgId: string, data: PurchaseInput) =>
      call<Purchase, 'create_purchase'>(client, 'create_purchase', {
        p_org: orgId,
        p_data: data as never,
      }),
    listPurchases: (orgId: string, opts: { supplierId?: string; unpaidOnly?: boolean } = {}) =>
      call<Purchase[], 'list_purchases'>(client, 'list_purchases', {
        p_org: orgId,
        p_supplier: opts.supplierId,
        p_unpaid_only: opts.unpaidOnly ?? false,
      }),
    getPurchase: (id: string) =>
      call<Purchase, 'get_purchase'>(client, 'get_purchase', { p_id: id }),
    payPurchase: (id: string, amountPaise: number) =>
      call<Purchase, 'pay_purchase'>(client, 'pay_purchase', {
        p_id: id,
        p_amount_paise: amountPaise,
      }),
    registerEmergency: (clinicId: string, data: ErRegistration) =>
      call<ErCase, 'register_emergency'>(client, 'register_emergency', {
        p_clinic: clinicId,
        p_data: data as never,
      }),
    listEmergency: (clinicId: string) =>
      call<ErCase[], 'list_emergency'>(client, 'list_emergency', { p_clinic: clinicId }),
    setEmergencyTriage: (id: string, triage: ErTriage, doctorId?: string) =>
      call<ErCase, 'set_emergency_triage'>(client, 'set_emergency_triage', {
        p_id: id,
        p_triage: triage,
        p_doctor: doctorId,
      }),
    closeEmergency: (id: string, disposition: ErDisposition, note?: string) =>
      call<ErCase, 'close_emergency'>(client, 'close_emergency', {
        p_id: id,
        p_disposition: disposition,
        p_note: note,
      }),
    getHospitalAnalytics: (clinicId: string, from: string, to: string) =>
      call<HospitalAnalytics, 'get_hospital_analytics'>(client, 'get_hospital_analytics', {
        p_clinic: clinicId,
        p_from: from,
        p_to: to,
      }),
    listClaims: (clinicId: string, status?: ClaimStatus) =>
      call<Claim[], 'list_claims'>(client, 'list_claims', { p_clinic: clinicId, p_status: status }),
    listAuditLogs: (orgId: string, before?: number) =>
      call<AuditEntry[], 'list_audit_logs'>(client, 'list_audit_logs', {
        p_org: orgId,
        p_before: before,
      }),
    saveShift: (
      clinicId: string,
      data: {
        profile_id: string;
        shift_date: string;
        shift: ShiftKind;
        ward_id?: string;
        note?: string;
      },
    ) =>
      call<{ id: string }, 'save_shift'>(client, 'save_shift', {
        p_clinic: clinicId,
        p_data: data as never,
      }),
    deleteShift: (id: string) => call<null, 'delete_shift'>(client, 'delete_shift', { p_id: id }),
    listShifts: (clinicId: string, from: string, to: string) =>
      call<Roster, 'list_shifts'>(client, 'list_shifts', {
        p_clinic: clinicId,
        p_from: from,
        p_to: to,
      }),
  };
}

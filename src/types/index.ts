export type Role = "customer" | "provider" | "admin" | "support";

export type ProviderStatus = "pending" | "approved" | "rejected" | "suspended";

export type OrderStatus =
  | "pending_payment"
  | "searching_provider"
  | "provider_assigned"
  | "pickup_scheduled"
  | "provider_en_route"
  | "clothes_collected"
  | "received_at_facility"
  | "washing"
  | "drying"
  | "ironing"
  | "quality_inspection"
  | "ready_for_delivery"
  | "out_for_delivery"
  | "delivered"
  | "completed"
  | "cancelled"
  | "disputed"
  | "refund_pending"
  | "refunded";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Pending payment",
  searching_provider: "Searching for provider",
  provider_assigned: "Provider assigned",
  pickup_scheduled: "Pickup scheduled",
  provider_en_route: "Provider on the way",
  clothes_collected: "Clothes collected",
  received_at_facility: "Received at laundry",
  washing: "Washing",
  drying: "Drying",
  ironing: "Ironing",
  quality_inspection: "Quality check",
  ready_for_delivery: "Ready for delivery",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled",
  disputed: "Disputed",
  refund_pending: "Refund pending",
  refunded: "Refunded",
};

export interface Profile {
  id: string;
  role: Role;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  avatar_url: string | null;
  is_suspended: boolean;
  created_at: string;
}

export interface Address {
  id: string;
  user_id: string;
  label: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  is_default: boolean;
}

export interface ProviderProfile {
  id: string;
  user_id: string;
  business_name: string;
  description: string | null;
  logo_url: string | null;
  address_line: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  service_radius_km: number;
  status: ProviderStatus;
  is_online: boolean;
  accepts_pickup: boolean;
  accepts_delivery: boolean;
  rating_avg: number;
  rating_count: number;
}

export interface ServiceItem {
  id: string;
  provider_id: string;
  name: string;
  category: string;
  pricing_type: "per_item" | "per_kg" | "package";
  price: number;
  turnaround_hours: number;
  is_active: boolean;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id: string;
  provider_id: string | null;
  status: OrderStatus;
  pickup_address_id: string;
  delivery_address_id: string;
  pickup_schedule: string | null;
  subtotal: number;
  delivery_fee: number;
  discount: number;
  commission_amount: number;
  provider_earning: number;
  total: number;
  payment_method: "online" | "cash_on_delivery";
  payment_status: "unpaid" | "pending" | "paid" | "failed" | "refunded";
  notes: string | null;
  created_at: string;
}

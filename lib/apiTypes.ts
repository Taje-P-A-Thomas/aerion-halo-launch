// Shapes the API sends to the page. Shared by the server modules and the browser code.

import type { FinishId } from "./store";

export type Role = "customer" | "owner" | "demo";
export type User = { id: string; email: string; name: string; role: Role };

export type StockStatus = "available" | "low" | "sold_out";
export type FinishStock = {
  id: FinishId;
  name: string;
  price: number;
  total: number;
  /** Units spoken for: sold before this site plus active reservations. */
  reserved: number;
  remaining: number;
  status: StockStatus;
};

export type DepositStatus = "none" | "paid" | "unverified";
export type ReservationStatus = "active" | "cancelled";

export type ReservationView = {
  code: string;
  finish: FinishId;
  finishName: string;
  qty: number;
  stereo: boolean;
  units: number;
  unitPrice: number;
  total: number;
  depositDue: number;
  depositStatus: DepositStatus;
  depositPaid: number;
  paypalOrderId: string | null;
  status: ReservationStatus;
  email: string;
  createdAt: string;
  cancelledAt: string | null;
};

export type FinishTotals = FinishStock & {
  active: number;
  cancelled: number;
  value: number;
  depositsPaid: number;
  waitlist: number;
};

export type OwnerSummary = {
  finishes: FinishTotals[];
  totals: { active: number; value: number; depositsPaid: number; waitlist: number; remaining: number };
  readOnly: boolean;
};

export type OwnerPage = { reservations: ReservationView[]; page: number; pages: number; total: number };

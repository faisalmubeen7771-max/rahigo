import type { Timestamp } from 'firebase/firestore';

export type Language = 'en' | 'ur';
export type UserRole = 'customer' | 'rider' | 'owner';
export type VerificationStatus = 'unverified' | 'pending' | 'verified';
export type ServiceType = 'bike_ride' | 'pick_drop' | 'express_parcel';
export type OrderStatus =
  | 'searching'
  | 'accepted'
  | 'arriving'
  | 'picked_up'
  | 'completed'
  | 'cancelled';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface UserAccount {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  role: UserRole;
  verificationStatus: VerificationStatus;
  cnicLast4?: string;
  licenseNumber?: string;
  vehicleModel?: string;
  vehiclePlate?: string;
  riderCode?: string;
  walletBalancePkr: number;
  totalEarnedPkr: number;
  totalCommissionPaidPkr: number;
  xp: number;
  streakDays: number;
  completedTrips: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PublicProfile {
  uid: string;
  displayName: string;
  photoUrl?: string;
  role: UserRole;
  riderCode?: string;
  vehicleModel?: string;
  vehiclePlate?: string;
  verified: boolean;
  isOnline: boolean;
  xp: number;
  streakDays: number;
  completedTrips: number;
  rating: number;
  currentLat?: number;
  currentLng?: number;
  updatedAt?: Timestamp;
}

export interface RideOrder {
  id: string;
  orderCode: string;
  serviceType: ServiceType;
  customerId: string;
  customerName: string;
  riderId: string | null;
  riderName: string | null;
  riderVehicle: string | null;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  dropoffAddress: string;
  dropoffLat: number;
  dropoffLng: number;
  parcelNote?: string;
  distanceKm: number;
  durationMin: number;
  farePkr: number;
  commissionRate: number;
  commissionPkr: number;
  riderNetPkr: number;
  otpCode: string;
  status: OrderStatus;
  customerRating: number | null;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AccountConnection {
  id: string;
  customerId: string;
  customerName: string;
  riderId: string;
  riderName: string;
  riderCode: string;
  status: 'connected' | 'paused';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CommissionEntry {
  id: string;
  orderId: string;
  orderCode: string;
  riderId: string;
  riderName: string;
  customerId: string;
  farePkr: number;
  commissionRate: number;
  commissionPkr: number;
  riderNetPkr: number;
  settled: boolean;
  createdAt?: Timestamp;
}

export interface PlatformConfig {
  commissionRate: number;
  baseFarePkr: number;
  perKmRatePkr: number;
  parcelBasePkr: number;
  weeklyPrizePoolPkr: number;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export const OWNER_EMAIL = 'faisalmubeen7771@gmail.com';

export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  commissionRate: 12,
  baseFarePkr: 65,
  perKmRatePkr: 30,
  parcelBasePkr: 95,
  weeklyPrizePoolPkr: 25000,
  updatedBy: OWNER_EMAIL,
};

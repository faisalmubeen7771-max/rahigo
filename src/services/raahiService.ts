import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_PLATFORM_CONFIG,
  OWNER_EMAIL,
  type LatLngPoint,
  type OrderStatus,
  type PlatformConfig,
  type PublicProfile,
  type RideOrder,
  type ServiceType,
  type UserAccount,
  type UserRole,
  type VerificationStatus,
} from '../types';

export function isOwnerEmail(email?: string | null): boolean {
  return email?.toLowerCase() === OWNER_EMAIL.toLowerCase();
}

export function generateRiderCode(uid: string, isOwner: boolean): string {
  if (isOwner) return 'RG-0001';
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase();
  return `RG-${clean || '1001'}`;
}

export async function ensureUserAccount(firebaseUser: User): Promise<UserAccount> {
  const uid = firebaseUser.uid;
  const userRef = doc(db, 'users', uid);
  const publicRef = doc(db, 'publicProfiles', uid);
  const isOwner = isOwnerEmail(firebaseUser.email) && firebaseUser.emailVerified;

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const existing = snap.data() as UserAccount;
      // Ensure public profile also exists
      const pubSnap = await getDoc(publicRef);
      if (!pubSnap.exists()) {
        await setDoc(publicRef, {
          uid,
          displayName: existing.displayName,
          photoUrl: firebaseUser.photoURL ?? '',
          role: existing.role,
          riderCode: existing.riderCode ?? generateRiderCode(uid, isOwner),
          vehicleModel: existing.vehicleModel ?? 'Honda CD-70',
          vehiclePlate: existing.vehiclePlate ?? 'Pending',
          verified: existing.verificationStatus === 'verified',
          isOnline: false,
          xp: existing.xp ?? 0,
          streakDays: existing.streakDays ?? 0,
          completedTrips: existing.completedTrips ?? 0,
          rating: 5.0,
          currentLat: 31.5204,
          currentLng: 74.3587,
          updatedAt: serverTimestamp(),
        });
      }
      return existing;
    }

    const riderCode = generateRiderCode(uid, isOwner);
    const displayName =
      firebaseUser.displayName?.trim().slice(0, 80) ||
      firebaseUser.email?.split('@')[0] ||
      'RaahiGo Member';

    const newAccountPayload = {
      uid,
      displayName,
      email: firebaseUser.email ?? '',
      phone: '',
      role: (isOwner ? 'owner' : 'customer') as UserRole,
      verificationStatus: (isOwner ? 'verified' : 'unverified') as VerificationStatus,
      cnicLast4: isOwner ? '7771' : '',
      licenseNumber: isOwner ? 'PK-LHR-9901' : '',
      vehicleModel: isOwner ? 'Honda CG-125' : 'Honda CD-70',
      vehiclePlate: isOwner ? 'LEB-7771' : '',
      riderCode,
      walletBalancePkr: isOwner ? 1850 : 0,
      totalEarnedPkr: isOwner ? 2100 : 0,
      totalCommissionPaidPkr: isOwner ? 250 : 0,
      xp: isOwner ? 1250 : 0,
      streakDays: isOwner ? 7 : 0,
      completedTrips: isOwner ? 8 : 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, newAccountPayload);

    await setDoc(publicRef, {
      uid,
      displayName,
      photoUrl: firebaseUser.photoURL ?? '',
      role: isOwner ? 'owner' : 'customer',
      riderCode,
      vehicleModel: isOwner ? 'Honda CG-125' : 'Honda CD-70',
      vehiclePlate: isOwner ? 'LEB-7771' : '',
      verified: isOwner,
      isOnline: isOwner,
      xp: isOwner ? 1250 : 0,
      streakDays: isOwner ? 7 : 0,
      completedTrips: isOwner ? 8 : 0,
      rating: 5.0,
      currentLat: 31.5204,
      currentLng: 74.3587,
      updatedAt: serverTimestamp(),
    });

    if (isOwner) {
      const cfgRef = doc(db, 'platformSettings', 'config');
      const cfgSnap = await getDoc(cfgRef);
      if (!cfgSnap.exists()) {
        await setDoc(cfgRef, {
          ...DEFAULT_PLATFORM_CONFIG,
          updatedBy: firebaseUser.email ?? OWNER_EMAIL,
          updatedAt: serverTimestamp(),
        });
      }
    }

    const createdSnap = await getDoc(userRef);
    return createdSnap.data() as UserAccount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export function calculateFareBreakdown(
  serviceType: ServiceType,
  distanceKm: number,
  config: PlatformConfig
) {
  const base =
    serviceType === 'bike_ride'
      ? config.baseFarePkr
      : serviceType === 'pick_drop'
        ? config.parcelBasePkr
        : config.parcelBasePkr + 45;
  const grossFare = Math.max(base, Math.round(base + distanceKm * config.perKmRatePkr));
  const commissionPkr = Math.round((grossFare * config.commissionRate) / 100);
  const riderNetPkr = Math.max(0, grossFare - commissionPkr);
  return {
    farePkr: grossFare,
    commissionRate: config.commissionRate,
    commissionPkr,
    riderNetPkr,
  };
}

export async function createRideOrder(params: {
  customer: UserAccount;
  serviceType: ServiceType;
  pickupAddress: string;
  pickupPoint: LatLngPoint;
  dropoffAddress: string;
  dropoffPoint: LatLngPoint;
  parcelNote?: string;
  distanceKm: number;
  durationMin: number;
  config: PlatformConfig;
}): Promise<string> {
  const orderRef = doc(collection(db, 'orders'));
  const orderCode = `RG${Math.floor(100000 + Math.random() * 900000)}`;
  const otpCode = String(Math.floor(1000 + Math.random() * 9000));
  const pricing = calculateFareBreakdown(params.serviceType, params.distanceKm, params.config);

  try {
    await setDoc(orderRef, {
      orderCode,
      serviceType: params.serviceType,
      customerId: params.customer.uid,
      customerName: params.customer.displayName.slice(0, 80),
      riderId: null,
      riderName: null,
      riderVehicle: null,
      pickupAddress: params.pickupAddress.trim().slice(0, 240),
      pickupLat: params.pickupPoint.lat,
      pickupLng: params.pickupPoint.lng,
      dropoffAddress: params.dropoffAddress.trim().slice(0, 240),
      dropoffLat: params.dropoffPoint.lat,
      dropoffLng: params.dropoffPoint.lng,
      parcelNote: (params.parcelNote ?? '').trim().slice(0, 240),
      distanceKm: params.distanceKm,
      durationMin: params.durationMin,
      farePkr: pricing.farePkr,
      commissionRate: pricing.commissionRate,
      commissionPkr: pricing.commissionPkr,
      riderNetPkr: pricing.riderNetPkr,
      otpCode,
      status: 'searching',
      customerRating: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return orderRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderRef.id}`);
  }
}

export async function acceptRideOrder(orderId: string, rider: UserAccount): Promise<void> {
  const orderRef = doc(db, 'orders', orderId);
  try {
    await updateDoc(orderRef, {
      riderId: rider.uid,
      riderName: rider.displayName.slice(0, 80),
      riderVehicle: `${rider.vehicleModel || 'Motorbike'} (${rider.vehiclePlate || rider.riderCode || 'Verified'})`.slice(0, 80),
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function advanceRideOrderStatus(
  order: RideOrder,
  nextStatus: OrderStatus,
  rider: UserAccount
): Promise<void> {
  const orderRef = doc(db, 'orders', order.id);
  try {
    await updateDoc(orderRef, {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });

    if (nextStatus === 'completed') {
      const xpGain = order.serviceType === 'express_parcel' ? 250 : 150;
      const ledgerRef = doc(db, 'commissionLedger', order.id);
      await setDoc(ledgerRef, {
        orderId: order.id,
        orderCode: order.orderCode,
        riderId: rider.uid,
        riderName: rider.displayName.slice(0, 80),
        customerId: order.customerId,
        farePkr: order.farePkr,
        commissionRate: order.commissionRate,
        commissionPkr: order.commissionPkr,
        riderNetPkr: order.riderNetPkr,
        settled: false,
        createdAt: serverTimestamp(),
      });

      const userRef = doc(db, 'users', rider.uid);
      await updateDoc(userRef, {
        walletBalancePkr: increment(order.riderNetPkr),
        totalEarnedPkr: increment(order.riderNetPkr),
        totalCommissionPaidPkr: increment(order.commissionPkr),
        xp: increment(xpGain),
        completedTrips: increment(1),
        streakDays: Math.max(1, rider.streakDays),
        updatedAt: serverTimestamp(),
      });

      const pubRef = doc(db, 'publicProfiles', rider.uid);
      await updateDoc(pubRef, {
        xp: increment(xpGain),
        completedTrips: increment(1),
        streakDays: Math.max(1, rider.streakDays),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function cancelRideOrder(orderId: string): Promise<void> {
  const orderRef = doc(db, 'orders', orderId);
  try {
    await updateDoc(orderRef, {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function rateRideOrder(orderId: string, rating: number): Promise<void> {
  const orderRef = doc(db, 'orders', orderId);
  try {
    await updateDoc(orderRef, {
      customerRating: rating,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function connectCustomerToRider(
  customer: UserAccount,
  riderCodeInput: string
): Promise<{ ok: boolean; message: string }> {
  const cleanCode = riderCodeInput.trim().toUpperCase();
  if (!cleanCode) {
    return { ok: false, message: 'Enter a valid Rider Code.' };
  }

  try {
    const q = query(
      collection(db, 'publicProfiles'),
      where('role', 'in', ['rider', 'owner']),
      limit(50)
    );
    const snap = await getDocs(q);
    const matchDoc = snap.docs.find(
      (d) => (d.data().riderCode as string | undefined)?.toUpperCase() === cleanCode
    );

    if (!matchDoc) {
      return { ok: false, message: `No rider found with code ${cleanCode}.` };
    }

    const rider = matchDoc.data() as PublicProfile;
    const connId = `${customer.uid}_${rider.uid}`.slice(0, 120);
    const connRef = doc(db, 'connections', connId);
    const existing = await getDoc(connRef);

    if (existing.exists()) {
      await updateDoc(connRef, {
        status: 'connected',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(connRef, {
        customerId: customer.uid,
        customerName: customer.displayName.slice(0, 80),
        riderId: rider.uid,
        riderName: rider.displayName.slice(0, 80),
        riderCode: rider.riderCode || cleanCode,
        status: 'connected',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return { ok: true, message: `Connected with ${rider.displayName} (${cleanCode}).` };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'connections');
  }
}

export async function submitVerificationDocs(
  uid: string,
  currentAccount: UserAccount,
  payload: {
    displayName: string;
    phone: string;
    role: 'customer' | 'rider';
    cnicLast4: string;
    licenseNumber: string;
    vehicleModel: string;
    vehiclePlate: string;
  }
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const pubRef = doc(db, 'publicProfiles', uid);
  const isOwner = currentAccount.role === 'owner';

  try {
    await updateDoc(userRef, {
      displayName: payload.displayName.trim().slice(0, 80) || currentAccount.displayName,
      phone: payload.phone.trim().slice(0, 24),
      role: isOwner ? 'owner' : payload.role,
      verificationStatus: isOwner ? 'verified' : 'pending',
      cnicLast4: payload.cnicLast4.trim().slice(0, 8),
      licenseNumber: payload.licenseNumber.trim().slice(0, 40),
      vehicleModel: payload.vehicleModel.trim().slice(0, 60),
      vehiclePlate: payload.vehiclePlate.trim().slice(0, 24),
      updatedAt: serverTimestamp(),
    });

    await updateDoc(pubRef, {
      displayName: payload.displayName.trim().slice(0, 80) || currentAccount.displayName,
      role: isOwner ? 'owner' : payload.role,
      vehicleModel: payload.vehicleModel.trim().slice(0, 60),
      vehiclePlate: payload.vehiclePlate.trim().slice(0, 24),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function toggleRiderDutyStatus(
  uid: string,
  isOnline: boolean,
  coords?: LatLngPoint
): Promise<void> {
  const pubRef = doc(db, 'publicProfiles', uid);
  try {
    await updateDoc(pubRef, {
      isOnline,
      ...(coords ? { currentLat: coords.lat, currentLng: coords.lng } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publicProfiles/${uid}`);
  }
}

export async function adminUpdateVerification(
  targetUid: string,
  verificationStatus: VerificationStatus
): Promise<void> {
  const userRef = doc(db, 'users', targetUid);
  const pubRef = doc(db, 'publicProfiles', targetUid);
  try {
    await updateDoc(userRef, {
      verificationStatus,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(pubRef, {
      verified: verificationStatus === 'verified',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function adminSavePlatformConfig(
  config: Omit<PlatformConfig, 'updatedAt' | 'updatedBy'>,
  adminEmail: string
): Promise<void> {
  const cfgRef = doc(db, 'platformSettings', 'config');
  try {
    await setDoc(cfgRef, {
      ...config,
      updatedBy: adminEmail.slice(0, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'platformSettings/config');
  }
}

export async function adminSettleCommission(entryId: string): Promise<void> {
  const ledgerRef = doc(db, 'commissionLedger', entryId);
  try {
    await updateDoc(ledgerRef, {
      settled: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `commissionLedger/${entryId}`);
  }
}

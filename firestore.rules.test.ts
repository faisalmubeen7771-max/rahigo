/**
 * Payload-First Security Test Suite for RaahiGo Firestore Rules.
 * Verifies the "Dirty Dozen" adversarial attack payloads are denied.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read on private user PII',
    collection: '/users/user_1',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Authenticated non-owner read on another user PII',
    collection: '/users/user_2',
    operation: 'get',
    auth: { uid: 'user_1', email: 'rider@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Privilege self-escalation to owner & verified on create',
    collection: '/users/user_1',
    operation: 'create',
    auth: { uid: 'user_1', email: 'attacker@example.com', email_verified: true },
    payload: { role: 'owner', verificationStatus: 'verified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection (isAdmin: true) on update',
    collection: '/users/user_1',
    operation: 'update',
    auth: { uid: 'user_1', email: 'attacker@example.com', email_verified: true },
    payload: { isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Backdated client timestamp on order create',
    collection: '/orders/order_1',
    operation: 'create',
    auth: { uid: 'cust_1', email: 'cust@example.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Spoofed customerId on order create',
    collection: '/orders/order_2',
    operation: 'create',
    auth: { uid: 'attacker_1', email: 'attacker@example.com', email_verified: true },
    payload: { customerId: 'victim_1', status: 'searching' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'State shortcutting searching -> completed by customer',
    collection: '/orders/order_1',
    operation: 'update',
    auth: { uid: 'cust_1', email: 'cust@example.com', email_verified: true },
    payload: { status: 'completed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Fare tampering during rider accept',
    collection: '/orders/order_1',
    operation: 'update',
    auth: { uid: 'rider_1', email: 'rider@example.com', email_verified: true },
    payload: { status: 'accepted', riderId: 'rider_1', farePkr: 99999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Reopening completed terminal order back to searching',
    collection: '/orders/order_done',
    operation: 'update',
    auth: { uid: 'rider_1', email: 'rider@example.com', email_verified: true },
    payload: { status: 'searching' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Non-admin modifying global commissionRate',
    collection: '/platformSettings/config',
    operation: 'update',
    auth: { uid: 'rider_1', email: 'rider@example.com', email_verified: true },
    payload: { commissionRate: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Admin email spoofing with email_verified=false',
    collection: '/platformSettings/config',
    operation: 'update',
    auth: { uid: 'spoof_1', email: 'faisalmubeen7771@gmail.com', email_verified: false },
    payload: { commissionRate: 5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Oversized 200-char document ID poisoning',
    collection: `/orders/${'a'.repeat(200)}`,
    operation: 'create',
    auth: { uid: 'cust_1', email: 'cust@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];

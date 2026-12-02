import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UserRole } from '../../iam/domain/model/value-object/user-role';
import { AuthStorage } from '../../iam/infrastructure/auth-storage';
import { Payment } from '../domain/model/payment.entity';
import { Plan } from '../domain/model/plan.entity';
import { Subscription } from '../domain/model/subscription.entity';
import { PaymentStatus } from '../domain/model/value-object/payment-status';
import { SubscriptionStatus } from '../domain/model/value-object/subscription-status';
import { SubscriptionsAndPaymentApi } from '../infrastructure/subscriptions-and-payment-api';
import { SubscriptionStore } from './subscription.store';

describe('SubscriptionStore', () => {
  const samplePlans = [
    new Plan({ id: 1, name: 'Explorer', priceAmount: 29, priceCurrency: 'USD' }),
    new Plan({ id: 2, name: 'Pro Trekker', priceAmount: 79, priceCurrency: 'USD' }),
  ];

  const sampleSubscription = new Subscription({
    id: 2,
    agencyId: 2,
    planId: 1,
    status: SubscriptionStatus.ACTIVE,
    activatedAt: '2026-08-15T09:30:00.000Z',
  });

  const samplePayment = new Payment({
    id: 2,
    agencyId: 2,
    planId: 1,
    amount: 29,
    currency: 'USD',
    status: PaymentStatus.PAID,
    requestedAt: '2026-08-15T09:20:00.000Z',
  });

  function createApiMock() {
    return {
      getPlans: vi.fn(() => of(samplePlans)),
      getSubscriptions: vi.fn(() => of([sampleSubscription])),
      getPayments: vi.fn(() => of([samplePayment])),
      createPayment: vi.fn((p: Payment) =>
        of(
          new Payment({
            id: 10,
            agencyId: p.agencyId,
            planId: p.planId,
            amount: p.amount,
            currency: p.currency,
            status: p.status,
            requestedAt: p.requestedAt,
          }),
        ),
      ),
      confirmPayment: vi.fn((id: number) =>
        of(
          new Payment({
            id,
            agencyId: 4,
            planId: 2,
            amount: 79,
            currency: 'USD',
            status: PaymentStatus.PAID,
            requestedAt: '2026-12-01T20:00:00.000Z',
          }),
        ),
      ),
      changeSubscriptionPlan: vi.fn((subId: number, planId: number) =>
        of(
          new Subscription({
            id: subId,
            agencyId: 2,
            planId,
            status: SubscriptionStatus.ACTIVE,
            activatedAt: '2026-08-15T09:30:00.000Z',
          }),
        ),
      ),
      cancelSubscription: vi.fn((subId: number) =>
        of(
          new Subscription({
            id: subId,
            agencyId: 2,
            planId: 1,
            status: SubscriptionStatus.CANCELLED,
            activatedAt: '2026-08-15T09:30:00.000Z',
          }),
        ),
      ),
    };
  }

  afterEach(() => {
    AuthStorage.clear();
  });

  it('does not issue API requests without a JWT session and reloads when signing in', () => {
    const apiMock = createApiMock();
    TestBed.configureTestingModule({
      providers: [
        SubscriptionStore,
        { provide: SubscriptionsAndPaymentApi, useValue: apiMock },
      ],
    });

    const store = TestBed.inject(SubscriptionStore);
    TestBed.flushEffects();

    expect(apiMock.getPlans).not.toHaveBeenCalled();
    expect(store.plans()).toEqual([]);

    AuthStorage.save({
      id: 2,
      username: 'maria.huaman@tourmate.pe',
      token: 'jwt-token-maria',
      roles: [UserRole.AGENCY_OWNER],
    });
    TestBed.flushEffects();

    expect(apiMock.getPlans).toHaveBeenCalledTimes(1);
    expect(apiMock.getSubscriptions).toHaveBeenCalledTimes(1);
    expect(apiMock.getPayments).toHaveBeenCalledTimes(1);
    expect(store.plans().length).toBe(2);
    expect(store.currentSubscription()?.planId).toBe(1);
  });

  it('changes plan via plan-changes endpoint and confirms payment for active agency subscription', () => {
    AuthStorage.save({
      id: 2,
      username: 'maria.huaman@tourmate.pe',
      token: 'jwt-token-maria',
      roles: [UserRole.AGENCY_OWNER],
    });
    const apiMock = createApiMock();

    TestBed.configureTestingModule({
      providers: [
        SubscriptionStore,
        { provide: SubscriptionsAndPaymentApi, useValue: apiMock },
      ],
    });

    const store = TestBed.inject(SubscriptionStore);
    TestBed.flushEffects();

    store.subscribeToPlan(samplePlans[1]);

    expect(apiMock.changeSubscriptionPlan).toHaveBeenCalledWith(2, 2);
    expect(apiMock.createPayment).toHaveBeenCalledTimes(1);
    expect(apiMock.confirmPayment).toHaveBeenCalledWith(10);
    expect(store.currentSubscription()?.planId).toBe(2);
  });

  it('surfaces backend error message when plan change fails', () => {
    AuthStorage.save({
      id: 2,
      username: 'maria.huaman@tourmate.pe',
      token: 'jwt-token-maria',
      roles: [UserRole.AGENCY_OWNER],
    });
    const apiMock = createApiMock();
    apiMock.changeSubscriptionPlan.mockReturnValue(
      throwError(() => new Error('Failed to change subscription plan: Quota exceeded')),
    );

    TestBed.configureTestingModule({
      providers: [
        SubscriptionStore,
        { provide: SubscriptionsAndPaymentApi, useValue: apiMock },
      ],
    });

    const store = TestBed.inject(SubscriptionStore);
    TestBed.flushEffects();

    store.subscribeToPlan(samplePlans[1]);

    expect(store.error()).toContain('Quota exceeded');
    expect(store.loading()).toBe(false);
  });

  it('creates and confirms payment to activate subscription when agency has no active plan', () => {
    AuthStorage.save({
      id: 4,
      username: 'rosa.flores@tourmate.pe',
      token: 'jwt-token-rosa',
      roles: [UserRole.AGENCY_OWNER],
    });
    const apiMock = createApiMock();

    TestBed.configureTestingModule({
      providers: [
        SubscriptionStore,
        { provide: SubscriptionsAndPaymentApi, useValue: apiMock },
      ],
    });

    const store = TestBed.inject(SubscriptionStore);
    TestBed.flushEffects();

    store.subscribeToPlan(samplePlans[1]);

    expect(apiMock.changeSubscriptionPlan).not.toHaveBeenCalled();
    expect(apiMock.createPayment).toHaveBeenCalledTimes(1);
    expect(apiMock.confirmPayment).toHaveBeenCalledWith(10);
    expect(apiMock.getSubscriptions).toHaveBeenCalledTimes(2);
  });

  it('cancels active subscription via POST /cancel endpoint', () => {
    AuthStorage.save({
      id: 2,
      username: 'maria.huaman@tourmate.pe',
      token: 'jwt-token-maria',
      roles: [UserRole.AGENCY_OWNER],
    });
    const apiMock = createApiMock();

    TestBed.configureTestingModule({
      providers: [
        SubscriptionStore,
        { provide: SubscriptionsAndPaymentApi, useValue: apiMock },
      ],
    });

    const store = TestBed.inject(SubscriptionStore);
    TestBed.flushEffects();

    store.cancelSubscription('pause');

    expect(apiMock.cancelSubscription).toHaveBeenCalledWith(2, 'pause');
    expect(store.currentSubscription()?.status).toBe(SubscriptionStatus.CANCELLED);
  });
});

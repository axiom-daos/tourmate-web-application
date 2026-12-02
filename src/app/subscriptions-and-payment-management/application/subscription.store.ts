import { computed, DestroyRef, effect, inject, Injectable, Signal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, retry, switchMap } from 'rxjs';
import { AuthStorage } from '../../iam/infrastructure/auth-storage';
import { SubscriptionsAndPaymentApi } from '../infrastructure/subscriptions-and-payment-api';
import { Plan } from '../domain/model/plan.entity';
import { Subscription } from '../domain/model/subscription.entity';
import { Payment } from '../domain/model/payment.entity';
import { SubscriptionStatus } from '../domain/model/value-object/subscription-status';
import { PaymentStatus } from '../domain/model/value-object/payment-status';

/**
 * Holds subscription and payment application state and coordinates behavior.
 */
@Injectable({
  providedIn: 'root',
})
export class SubscriptionStore {
  private readonly api = inject(SubscriptionsAndPaymentApi);
  private readonly destroyRef = inject(DestroyRef);

  // Resolves agency identifier dynamically from active IAM session (defaults to 1 in demo mode)
  readonly currentAgencyId: Signal<number> = computed(() => AuthStorage.session()?.id ?? 1);
  readonly currentAgencyUsername: Signal<string | null> = computed(
    () => AuthStorage.session()?.username ?? null,
  );

  // Core signals
  private readonly plansSignal = signal<Plan[]>([]);
  readonly plans: Signal<Plan[]> = this.plansSignal.asReadonly();

  private readonly subscriptionsSignal = signal<Subscription[]>([]);
  readonly subscriptions: Signal<Subscription[]> = this.subscriptionsSignal.asReadonly();

  private readonly paymentsSignal = signal<Payment[]>([]);
  readonly payments: Signal<Payment[]> = this.paymentsSignal.asReadonly();

  private readonly loadingSignal = signal<boolean>(false);
  readonly loading: Signal<boolean> = this.loadingSignal.asReadonly();

  private readonly errorSignal = signal<string | null>(null);
  readonly error: Signal<string | null> = this.errorSignal.asReadonly();

  // Computed state
  readonly currentSubscription: Signal<Subscription | undefined> = computed(() => {
    const agencyId = this.currentAgencyId();
    const subs = this.subscriptions().filter((s) => s.agencyId === agencyId);
    return subs.find((s) => s.status === SubscriptionStatus.ACTIVE) ?? subs[0];
  });

  readonly currentPlan: Signal<Plan | undefined> = computed(() => {
    const sub = this.currentSubscription();
    if (!sub) return undefined;
    return this.plans().find((p) => p.id === sub.planId);
  });

  readonly currentAgencyPayments: Signal<Payment[]> = computed(() => {
    const agencyId = this.currentAgencyId();
    return this.payments()
      .filter((p) => p.agencyId === agencyId)
      .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
  });

  /**
   * Computed signal calculating total expenditure made by the current agency.
   */
  readonly totalAgencyExpenditure: Signal<number> = computed(() => {
    return this.currentAgencyPayments().reduce((total, p) => total + (p.amount || 0), 0);
  });

  /**
   * Computed signal estimating next renewal date (30 days from activation).
   */
  readonly nextRenewalDate: Signal<string | null> = computed(() => {
    const sub = this.currentSubscription();
    if (!sub || sub.status !== SubscriptionStatus.ACTIVE || !sub.activatedAt) {
      return null;
    }
    const activation = new Date(sub.activatedAt);
    if (isNaN(activation.getTime())) {
      return null;
    }
    const renewal = new Date(activation);
    renewal.setDate(renewal.getDate() + 30);
    return renewal.toISOString();
  });

  private pendingLoads = 0;
  private lastLoadedToken: string | null = null;

  constructor() {
    effect(() => {
      const token = AuthStorage.session()?.token ?? null;
      if (!token) {
        this.lastLoadedToken = null;
        this.plansSignal.set([]);
        this.subscriptionsSignal.set([]);
        this.paymentsSignal.set([]);
        this.errorSignal.set(null);
        this.loadingSignal.set(false);
        return;
      }

      if (token !== this.lastLoadedToken) {
        this.lastLoadedToken = token;
        this.loadAll();
      }
    });
  }

  /**
   * Loads all initial data (plans, subscriptions, payments).
   */
  loadAll(): void {
    this.loadPlans();
    this.loadSubscriptions();
    this.loadPayments();
  }

  private beginLoad(): void {
    this.pendingLoads += 1;
    this.loadingSignal.set(true);
    this.errorSignal.set(null);
  }

  private endLoad(): void {
    this.pendingLoads = Math.max(0, this.pendingLoads - 1);
    if (this.pendingLoads === 0) {
      this.loadingSignal.set(false);
    }
  }

  /**
   * Loads all available subscription plans.
   */
  loadPlans(): void {
    this.beginLoad();
    this.api
      .getPlans()
      .pipe(
        finalize(() => this.endLoad()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (plans) => {
          this.plansSignal.set(plans);
        },
        error: (err) => {
          this.errorSignal.set(this.formatError(err, 'Failed to load plans'));
        },
      });
  }

  /**
   * Loads all subscriptions.
   */
  loadSubscriptions(): void {
    this.beginLoad();
    this.api
      .getSubscriptions()
      .pipe(
        finalize(() => this.endLoad()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (subs) => {
          this.subscriptionsSignal.set(subs);
        },
        error: (err) => {
          this.errorSignal.set(this.formatError(err, 'Failed to load subscriptions'));
        },
      });
  }

  /**
   * Loads all payments history.
   */
  loadPayments(): void {
    this.beginLoad();
    this.api
      .getPayments()
      .pipe(
        finalize(() => this.endLoad()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (payments) => {
          this.paymentsSignal.set(payments);
        },
        error: (err) => {
          this.errorSignal.set(this.formatError(err, 'Failed to load payments'));
        },
      });
  }

  /**
   * Subscribes or upgrades/downgrades to a new plan using backend non-CRUD domain endpoints.
   *
   * - When an active subscription exists on another plan, calls POST /subscriptions/{id}/plan-changes
   *   (enforcing tour quota via Tour Management ACL) and then records & confirms the payment.
   * - When no active subscription exists, creates a pending payment and confirms it via
   *   POST /payments/{id}/confirmations so PaymentCompletedEvent automatically activates the subscription.
   *
   * @param plan
   */
  subscribeToPlan(plan: Plan): void {
    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    const agencyId = this.currentAgencyId();
    const existingSub = this.currentSubscription();

    if (existingSub && existingSub.status === SubscriptionStatus.ACTIVE) {
      if (existingSub.planId === plan.id) {
        this.loadingSignal.set(false);
        return;
      }

      this.api
        .changeSubscriptionPlan(existingSub.id, plan.id)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (updated) => {
            this.subscriptionsSignal.update((subs) =>
              subs.map((s) => (s.id === updated.id ? updated : s)),
            );
            this.recordAndConfirmPayment(agencyId, plan.id, plan.priceAmount, plan.priceCurrency, false);
          },
          error: (err) => {
            this.errorSignal.set(this.formatError(err, 'Failed to change subscription plan'));
            this.loadingSignal.set(false);
          },
        });
    } else {
      // Create pending payment -> confirm -> backend PaymentCompletedEvent activates subscription
      this.recordAndConfirmPayment(agencyId, plan.id, plan.priceAmount, plan.priceCurrency, true);
    }
  }

  /**
   * Cancels the active subscription via POST /subscriptions/{id}/cancel.
   * @param reason Optional feedback reason for cancellation.
   */
  cancelSubscription(reason?: string): void {
    const sub = this.currentSubscription();
    if (!sub) return;

    this.loadingSignal.set(true);
    this.errorSignal.set(null);

    this.api
      .cancelSubscription(sub.id, reason)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.subscriptionsSignal.update((subs) =>
            subs.map((s) => (s.id === updated.id ? updated : s)),
          );
          this.loadingSignal.set(false);
        },
        error: (err) => {
          this.errorSignal.set(this.formatError(err, 'Failed to cancel subscription'));
          this.loadingSignal.set(false);
        },
      });
  }

  /**
   * Records a pending payment and confirms it via POST /payments/{id}/confirmations.
   * @private
   */
  private recordAndConfirmPayment(
    agencyId: number,
    planId: number,
    amount: number,
    currency: string,
    reloadSubscriptionsAfterConfirm: boolean,
  ): void {
    const newPayment = new Payment({
      id: Date.now(),
      agencyId,
      planId,
      amount,
      currency,
      status: PaymentStatus.PENDING,
      requestedAt: new Date().toISOString(),
    });

    this.api
      .createPayment(newPayment)
      .pipe(
        retry(1),
        switchMap((created) => this.api.confirmPayment(created.id)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (confirmed) => {
          this.paymentsSignal.update((payments) => [...payments, confirmed]);
          if (reloadSubscriptionsAfterConfirm) {
            this.loadSubscriptions();
          } else {
            this.loadingSignal.set(false);
          }
        },
        error: (err) => {
          this.errorSignal.set(this.formatError(err, 'Failed to confirm payment'));
          this.loadingSignal.set(false);
        },
      });
  }

  /**
   * Formats error message gracefully.
   * @private
   */
  private formatError(error: unknown, fallback: string): string {
    if (error instanceof Error) {
      return error.message.includes('Resource not found')
        ? `${fallback}: Not found`
        : error.message;
    }
    return fallback;
  }
}

import { BaseApiEndpoint } from '../../shared/infrastructure/base-api-endpoint';
import { Payment } from '../domain/model/payment.entity';
import { PaymentResource, PaymentsResponse } from './payment-response';
import { PaymentAssembler } from './payment-assembler';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { Observable, catchError, map, throwError } from 'rxjs';

/**
 * Endpoint client for Payment CRUD operations.
 */
export class PaymentsApiEndpoint extends BaseApiEndpoint<
  Payment,
  PaymentResource,
  PaymentsResponse,
  PaymentAssembler
> {
  constructor(http: HttpClient) {
    super(
      http,
      `${environment.tourmateProviderApiBaseUrl}${environment.tourmateProviderPaymentsEndpointPath}`,
      new PaymentAssembler(),
    );
  }

  override create(payment: Payment): Observable<Payment> {
    const payload = {
      agencyId: Number(payment.agencyId),
      planId: Number(payment.planId),
      amount: Number(payment.amount),
      currency: payment.currency || 'USD',
      transactionReference: `REC-${Date.now().toString().slice(-6)}`,
      status: payment.status.toString(),
      requestedAt: payment.requestedAt || new Date().toISOString(),
    };
    return this.http.post<PaymentResource>(this.endpointUrl, payload).pipe(
      map((created) => this.assembler.toEntityFromResource(created)),
      catchError(this.handleError('Failed to record payment')),
    );
  }

  confirm(paymentId: number): Observable<Payment> {
    const url = `${this.endpointUrl}/${paymentId}/confirmations`;
    return this.http.post<PaymentResource>(url, {}).pipe(
      map((confirmed) => this.assembler.toEntityFromResource(confirmed)),
      catchError(this.handleBackendError('Failed to confirm payment')),
    );
  }

  getByAgencyId(agencyId: number): Observable<Payment[]> {
    const url = `${this.endpointUrl}?agencyId=${agencyId}`;
    return this.http.get<PaymentsResponse | PaymentResource[]>(url).pipe(
      map((response) => {
        if (Array.isArray(response)) {
          return response.map((resource) => this.assembler.toEntityFromResource(resource));
        }
        return this.assembler.toEntitiesFromResponse(response);
      }),
      catchError(this.handleError('Failed to fetch payments by agency')),
    );
  }

  private handleBackendError(operation: string) {
    return (error: HttpErrorResponse): Observable<never> => {
      const detail =
        typeof error.error === 'object' && error.error !== null
          ? error.error.detail || error.error.message
          : null;
      if (detail) {
        return throwError(() => new Error(`${operation}: ${detail}`));
      }
      return this.handleError(operation)(error);
    };
  }
}

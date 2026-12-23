import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Api, Page, Query } from '../api/api';
import { AdminBooking, AdminOrder, Shipment } from '../models/admin';

/** Bookings, orders and parcels, as staff follow them. */
@Injectable({ providedIn: 'root' })
export class OperationsService {
  private readonly api = inject(Api);

  bookings(query: Query): Observable<Page<AdminBooking>> {
    return this.api.page<AdminBooking>('/admin/reservations', query);
  }

  booking(id: string): Observable<AdminBooking> {
    return this.api.get<AdminBooking>(`/admin/reservations/${id}`);
  }

  /** Any active booking; the client is refunded in full. */
  cancelBooking(id: string, reason: string): Observable<AdminBooking> {
    return this.api.post<AdminBooking>(`/admin/reservations/${id}/cancel`, { reason });
  }

  /** Money back on a closed booking that was charged. */
  refundBooking(id: string, amount: number, reason: string): Observable<AdminBooking> {
    return this.api.post<AdminBooking>(`/admin/reservations/${id}/refund`, { amount, reason });
  }

  orders(query: Query): Observable<Page<AdminOrder>> {
    return this.api.page<AdminOrder>('/admin/orders', query);
  }

  order(id: string): Observable<AdminOrder> {
    return this.api.get<AdminOrder>(`/admin/orders/${id}`);
  }

  /** Before it ships; everything is refunded unless `refundAmount` says less. */
  cancelOrder(id: string, reason: string, refundAmount: number | null): Observable<AdminOrder> {
    return this.api.post<AdminOrder>(`/admin/orders/${id}/cancel`, refundAmount === null ? { reason } : { reason, refundAmount });
  }

  /** A damaged or lost parcel. */
  refundOrder(id: string, amount: number, reason: string): Observable<AdminOrder> {
    return this.api.post<AdminOrder>(`/admin/orders/${id}/refund`, { amount, reason });
  }

  shipments(query: Query): Observable<Page<Shipment>> {
    return this.api.page<Shipment>('/admin/shipments', query);
  }

  shipment(id: string): Observable<Shipment> {
    return this.api.get<Shipment>(`/admin/shipments/${id}`);
  }

  /** Asks the carrier now instead of waiting for the next tracking run. */
  refreshShipment(id: string): Observable<Shipment> {
    return this.api.post<Shipment>(`/admin/shipments/${id}/refresh`);
  }
}

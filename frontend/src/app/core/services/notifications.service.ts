import { Injectable, inject, signal } from '@angular/core';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from '@microsoft/signalr';
import { AuthService } from '../auth/auth.service';
import { TenantNotificationEvent } from '../models/api.models';

export interface NotificationToast {
  id: string;
  type: string;
  title: string;
  message: string;
  entityId: string | null;
  occurredAt: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly authService = inject(AuthService);

  private hubConnection: HubConnection | null = null;
  private toastCounter = 0;

  private readonly _connected = signal(false);
  private readonly _toasts = signal<NotificationToast[]>([]);
  private readonly _history = signal<NotificationToast[]>([]);
  private readonly _latestEvent = signal<TenantNotificationEvent | null>(null);

  readonly connected = this._connected.asReadonly();
  readonly toasts = this._toasts.asReadonly();
  readonly history = this._history.asReadonly();
  readonly latestEvent = this._latestEvent.asReadonly();

  connect(): void {
    if (!this.authService.isAuthenticated()) {
      return;
    }

    if (
      this.hubConnection &&
      (this.hubConnection.state === HubConnectionState.Connected ||
        this.hubConnection.state === HubConnectionState.Connecting ||
        this.hubConnection.state === HubConnectionState.Reconnecting)
    ) {
      return;
    }

    this.hubConnection = new HubConnectionBuilder()
      .withUrl('/hubs/notifications', {
        accessTokenFactory: () => this.authService.getAccessToken() ?? '',
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(LogLevel.Warning)
      .build();

    this.hubConnection.on('TenantNotification', (event: TenantNotificationEvent) => {
      this._latestEvent.set(event);
      this.pushToast(event);
    });

    this.hubConnection.onreconnecting(() => {
      this._connected.set(false);
    });

    this.hubConnection.onreconnected(() => {
      this._connected.set(true);
    });

    this.hubConnection.onclose(() => {
      this._connected.set(false);
    });

    void this.hubConnection
      .start()
      .then(() => {
        this._connected.set(true);
      })
      .catch(() => {
        this._connected.set(false);
      });
  }

  disconnect(): void {
    if (!this.hubConnection) {
      this._connected.set(false);
      return;
    }

    const conn = this.hubConnection;
    this.hubConnection = null;
    this._connected.set(false);
    void conn.stop().catch(() => {
      // Ignore disconnect errors during logout/navigation
    });
  }

  notifyLocal(title: string, message: string, type = 'Info'): void {
    this.pushToast({
      type,
      title,
      message,
      entityId: null,
      occurredAt: new Date().toISOString(),
    });
  }

  dismissToast(id: string): void {
    this._toasts.update((items) => items.filter((t) => t.id !== id));
  }

  private pushToast(event: TenantNotificationEvent): void {
    this.toastCounter += 1;
    const toast: NotificationToast = {
      id: `toast-${Date.now()}-${this.toastCounter}`,
      type: event.type,
      title: event.title,
      message: event.message,
      entityId: event.entityId,
      occurredAt: event.occurredAt,
    };

    this._toasts.update((items) => [toast, ...items].slice(0, 5));
    this._history.update((items) => [toast, ...items].slice(0, 20));

    setTimeout(() => {
      this.dismissToast(toast.id);
    }, 8000);
  }
}

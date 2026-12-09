import { HttpErrorResponse } from '@angular/common/http';

export type UserRole = 'TenantAdmin' | 'Staff';
export type QuoteStatus = 'Draft' | 'Sent' | 'Accepted' | 'Rejected' | 'Expired' | 'Converted';
export type InvoiceStatus = 'Draft' | 'Issued' | 'PartiallyPaid' | 'Paid' | 'Overdue' | 'Cancelled';
export type PaymentMethod = 'BankTransfer' | 'Check' | 'Cash' | 'Card' | 'Other';
export type ReminderLevel = 'Friendly' | 'Formal' | 'FinalNotice';
export type ReminderStatus = 'Draft' | 'Sent' | 'Failed';

export interface AuthUser {
  id: string;
  tenantId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  role: UserRole;
}

export interface AuthTenantSummary {
  id: string;
  name: string;
  defaultCurrency: string;
  defaultVatRate: number;
  logoUrl?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  user: AuthUser;
  tenant: AuthTenantSummary;
}

export interface CurrentUserResponse {
  user: AuthUser;
  tenant: AuthTenantSummary;
}

export interface RegisterTenantRequest {
  companyName: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  defaultCurrency: string;
  defaultVatRate: number;
  taxId?: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TenantProfile {
  id: string;
  name: string;
  legalName: string | null;
  taxId: string | null;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  defaultCurrency: string;
  defaultVatRate: number;
  quotePrefix: string;
  invoicePrefix: string;
  defaultPaymentTermsDays: number;
  stampDutyAmount: number;
  bankDetails: string | null;
  legalFooterNote: string | null;
  logoUrl: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateTenantProfileRequest {
  name: string;
  legalName: string | null;
  taxId: string | null;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  defaultCurrency: string;
  defaultVatRate: number;
  quotePrefix: string;
  invoicePrefix: string;
  defaultPaymentTermsDays: number;
  stampDutyAmount: number;
  bankDetails: string | null;
  legalFooterNote: string | null;
}

export interface TeamUser {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface CreateTeamUserRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface AuditLogEntry {
  id: string;
  userId: string | null;
  action: string;
  entityName: string;
  entityId: string | null;
  detailsJson: string | null;
  occurredAt: string;
}

export interface Client {
  id: string;
  companyName: string;
  contactName: string | null;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  taxNumber: string | null;
  defaultPaymentTermsDays: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateClientRequest {
  companyName: string;
  email: string;
  contactName?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  taxNumber?: string | null;
  defaultPaymentTermsDays?: number | null;
  notes?: string | null;
}

export interface CatalogItem {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  unit: string;
  unitPrice: number;
  defaultVatRate: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCatalogItemRequest {
  name: string;
  unitPrice: number;
  defaultVatRate?: number | null;
  code?: string | null;
  description?: string | null;
  unit: string;
}

export interface UpdateCatalogItemRequest {
  name: string;
  unitPrice: number;
  defaultVatRate: number;
  code?: string | null;
  description?: string | null;
  unit: string;
  isActive: boolean;
}

export interface DocumentLineInput {
  catalogItemId?: string | null;
  description?: string | null;
  quantity: number;
  unitPrice?: number | null;
  vatRate?: number | null;
  discountRate: number;
  unit?: string | null;
}

export interface QuoteItem {
  id: string;
  catalogItemId: string | null;
  lineOrder: number;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discountRate: number;
  vatRate: number;
  lineDiscountAmount: number;
  lineSubtotal: number;
  lineVatAmount: number;
  lineTotal: number;
}

export interface QuoteSummary {
  id: string;
  clientId: string;
  clientName: string;
  quoteNumber: string;
  status: QuoteStatus;
  issueDate: string;
  validUntil: string;
  currency: string;
  subtotalAmount: number;
  vatAmount: number;
  totalAmount: number;
  convertedInvoiceId: string | null;
  createdAt: string;
}

export interface QuoteDetail {
  id: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  quoteNumber: string;
  status: QuoteStatus;
  issueDate: string;
  validUntil: string;
  currency: string;
  subtotalAmount: number;
  discountAmount: number;
  vatAmount: number;
  totalAmount: number;
  notes: string | null;
  termsAndConditions: string | null;
  publicToken: string | null;
  publicTokenExpiresAt: string | null;
  acceptedAt: string | null;
  acceptedByName: string | null;
  convertedInvoiceId: string | null;
  items: QuoteItem[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateQuoteRequest {
  clientId: string;
  issueDate?: string | null;
  validUntil?: string | null;
  currency?: string | null;
  notes?: string | null;
  termsAndConditions?: string | null;
  items: DocumentLineInput[];
}

export interface UpdateQuoteRequest {
  clientId: string;
  issueDate: string;
  validUntil: string;
  currency: string;
  notes?: string | null;
  termsAndConditions?: string | null;
  items: DocumentLineInput[];
}

export interface InvoiceItem {
  id: string;
  catalogItemId: string | null;
  lineOrder: number;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discountRate: number;
  vatRate: number;
  lineDiscountAmount: number;
  lineSubtotal: number;
  lineVatAmount: number;
  lineTotal: number;
}

export interface Payment {
  id: string;
  invoiceId: string;
  invoiceNumber: string | null;
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  reference: string | null;
  notes: string | null;
  recordedByUserId: string | null;
  createdAt: string;
}

export interface InvoiceSummary {
  id: string;
  clientId: string;
  clientName: string;
  sourceQuoteId: string | null;
  invoiceNumber: string;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  currency: string;
  subtotalAmount: number;
  vatAmount: number;
  stampDutyAmount: number;
  totalAmount: number;
  amountPaid: number;
  remainingAmount: number;
  isLocked: boolean;
  createdAt: string;
}

export interface InvoiceDetail {
  id: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  sourceQuoteId: string | null;
  invoiceNumber: string;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  currency: string;
  subtotalAmount: number;
  discountAmount: number;
  vatAmount: number;
  stampDutyAmount: number;
  totalAmount: number;
  amountPaid: number;
  remainingAmount: number;
  notes: string | null;
  publicToken: string | null;
  lockedAt: string | null;
  isLocked: boolean;
  items: InvoiceItem[];
  payments: Payment[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateInvoiceRequest {
  clientId: string;
  issueDate?: string | null;
  dueDate?: string | null;
  currency?: string | null;
  stampDutyAmount?: number | null;
  notes?: string | null;
  issueImmediately: boolean;
  items: DocumentLineInput[];
}

export interface UpdateInvoiceRequest {
  clientId: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  stampDutyAmount: number;
  notes?: string | null;
  items: DocumentLineInput[];
}

export interface RecordPaymentRequest {
  amount: number;
  paymentDate?: string | null;
  method: PaymentMethod;
  reference?: string | null;
  notes?: string | null;
}

export interface Reminder {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  clientName: string;
  level: ReminderLevel;
  daysOverdue: number;
  channel: string;
  recipientEmail: string;
  subject: string;
  generatedContent: string;
  isAiGenerated: boolean;
  status: ReminderStatus;
  sentAt: string | null;
  sentByUserId: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OverdueScanSummary {
  invoicesMarkedOverdue: number;
  remindersDrafted: number;
  quotesMarkedExpired: number;
  scanDate: string;
}

export interface MonthlyRevenuePoint {
  year: number;
  month: number;
  label: string;
  invoicedAmount: number;
  collectedAmount: number;
}

export interface VatRateBreakdown {
  vatRate: number;
  taxableBaseHt: number;
  vatAmount: number;
  totalTtc: number;
  lineCount: number;
}

export interface VatSummary {
  fromDate: string;
  toDate: string;
  currency: string;
  invoicesCount: number;
  totalHt: number;
  totalDiscount: number;
  totalVat: number;
  totalStampDuty: number;
  totalTtc: number;
  totalCollectedInPeriod: number;
  byVatRate: VatRateBreakdown[];
}

export interface DashboardMetrics {
  currency: string;
  totalInvoiced: number;
  totalCollected: number;
  totalOutstanding: number;
  totalOverdueAmount: number;
  clientsCount: number;
  catalogItemsCount: number;
  draftQuotesCount: number;
  sentQuotesCount: number;
  acceptedQuotesCount: number;
  convertedQuotesCount: number;
  quoteConversionRatePercent: number;
  draftInvoicesCount: number;
  issuedInvoicesCount: number;
  partiallyPaidInvoicesCount: number;
  overdueInvoicesCount: number;
  paidInvoicesCount: number;
  pendingReminderDraftsCount: number;
  sentRemindersCount: number;
  monthlyRevenue: MonthlyRevenuePoint[];
  recentInvoices: InvoiceSummary[];
  urgentOverdueInvoices: InvoiceSummary[];
}

export interface TreasuryActionItem {
  title: string;
  description: string;
  priority: 'High' | 'Medium' | 'Normal' | string;
  targetRoute: string;
}

export interface TreasuryAiInsights {
  healthScore: number;
  healthLabel: string;
  summary: string;
  keyInsights: string[];
  priorityActions: TreasuryActionItem[];
  isAiGenerated: boolean;
  providerUsed: string;
  generatedAt: string;
}

export interface PublicCompany {
  name: string;
  legalName: string | null;
  taxId: string | null;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  bankDetails: string | null;
  legalFooterNote: string | null;
  logoUrl: string | null;
}

export interface PublicClient {
  companyName: string;
  contactName: string | null;
  email: string;
  address: string | null;
  city: string | null;
  country: string | null;
  taxNumber: string | null;
}

export interface PublicLineItem {
  lineOrder: number;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  discountRate: number;
  vatRate: number;
  lineSubtotal: number;
  lineVatAmount: number;
  lineTotal: number;
}

export interface PublicQuote {
  quoteNumber: string;
  status: QuoteStatus;
  issueDate: string;
  validUntil: string;
  currency: string;
  subtotalAmount: number;
  discountAmount: number;
  vatAmount: number;
  totalAmount: number;
  notes: string | null;
  termsAndConditions: string | null;
  acceptedAt: string | null;
  acceptedByName: string | null;
  canRespond: boolean;
  company: PublicCompany;
  client: PublicClient;
  items: PublicLineItem[];
}

export interface PublicInvoice {
  invoiceNumber: string;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  currency: string;
  subtotalAmount: number;
  discountAmount: number;
  vatAmount: number;
  stampDutyAmount: number;
  totalAmount: number;
  amountPaid: number;
  remainingAmount: number;
  notes: string | null;
  company: PublicCompany;
  client: PublicClient;
  items: PublicLineItem[];
}

export interface TenantNotificationEvent {
  type: string;
  title: string;
  message: string;
  entityId: string | null;
  occurredAt: string;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface ProblemDetails {
  title?: string;
  detail?: string;
  status?: number;
  errors?: Record<string, string[]>;
}

export function extractApiErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Impossible de contacter le serveur API Facturio. Vérifiez que le backend .NET est démarré.';
    }

    const body = err.error as ProblemDetails | null;
    if (body?.errors) {
      const messages = Object.values(body.errors).flat().filter(Boolean);
      if (messages.length > 0) {
        return messages.join(' ');
      }
    }

    if (body?.detail) {
      return body.detail;
    }

    if (body?.title) {
      return body.title;
    }
  }

  return 'Une erreur inattendue est survenue.';
}

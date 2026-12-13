export type Role = 'company_admin' | 'salon_owner' | 'staff';
export type QueueStatus = 'waiting' | 'called' | 'in_service' | 'completed' | 'cancelled' | 'no_show';
export interface PublicSalon { slug: string; name: string; city: string; branding: Record<string, unknown>; }
export interface JoinQueueResult { ticketCode: string; ticketToken: string; position: number; waitMin: number; waitMax: number; }
export const ERROR_CODES = ['SALON_NOT_FOUND','SALON_CLOSED','SUBSCRIPTION_INACTIVE','DUPLICATE_ACTIVE_BOOKING','TERMS_REQUIRED','ENTRY_NOT_WAITING','WRONG_BARBER','FORBIDDEN'] as const;

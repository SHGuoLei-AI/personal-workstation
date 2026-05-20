// ── Email ──
export interface EmailAccount {
  id: string;
  name: string;
  email: string;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
  useTls: boolean;
}

export interface EmailFolder {
  id: number;
  accountId: string;
  name: string;
  path: string;
  delim: string;
  flags: string;
  subscribed: boolean;
}

export interface EmailMessage {
  id: string;
  accountId: string;
  folderId: number;
  uid: number;
  subject: string;
  fromName: string;
  fromAddr: string;
  toList: string;
  date: string;
  size: number;
  flags: string;
  textBody?: string;
  htmlBody?: string;
  hasAttachments: boolean;
}

// ── Schedule ──
export interface ScheduleEvent {
  id: number;
  title: string;
  description: string;
  event_date: string;
  event_time: string;
  start_datetime: string;
  end_datetime: string;
  all_day: boolean;
  location: string;
  color: string;
  completed: boolean;
  created_at: string;
  updated_at: string;
}

// ── Wishlist ──
export interface WishlistItem {
  id: number;
  title: string;
  description: string;
  url: string;
  priority: number;
  status: 'pending' | 'planning' | 'in_progress' | 'completed' | 'cancelled';
  estimated_cost: number;
  category: string;
  created_at: string;
  updated_at: string;
}

// ── Bank Card ──
export interface BankCard {
  id: number;
  bank: string;
  card_name: string;
  status: string;
  physical_card: string;
  chip_type: string;
  location: string;
  branch: string;
  organization: string;
  card_category: string;
  credit_limit: string;
  repayment: string;
  level: string;
  currency: string;
  card_number: string;
  apply_date: string;
  valid_period: string;
  fee: string;
  related_account: string;
  notes: string;
  display_order: number;
  created_at: string;
  updated_at: string;
}

// ── Agent ──
export interface AgentSession {
  id: string;
  createdAt: string;
  messageCount: number;
  title?: string;
}

export interface AgentChunk {
  sessionId: string;
  chunk: {
    type: 'text' | 'tool_use' | 'tool_result';
    text?: string;
    toolName?: string;
    toolInput?: Record<string, unknown>;
    toolResult?: string;
  };
}

// ── Service Status ──
export type ServiceStatus = 'stopped' | 'starting' | 'running' | 'error';

export interface ServiceState {
  email: ServiceStatus;
  wendy: ServiceStatus;
  pa: ServiceStatus;
}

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
  refreshInterval: number; // seconds, 0 = disabled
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

export interface AttachmentMeta {
  filename: string;
  contentType: string;
  size: number;
}

export interface EmailMessage {
  id: string;
  account_id: string;
  folder_id: number;
  uid: number;
  subject: string;
  from_name: string;
  from_addr: string;
  to_list: string;
  date: string;
  size: number;
  flags: string;
  text_body?: string;
  html_body?: string;
  has_attachments: boolean;
  attachments?: AttachmentMeta[];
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
  calendar: ServiceStatus;
}

// ── Mail Sync ──
export interface MailSyncProgress {
  accountId: string;
  folderPath: string;
  phase: 'folder-list' | 'headers' | 'fetch-body' | 'body-done' | 'syncing' | 'complete';
  current: number;
  total: number;
}

export interface MailAccountConfig {
  name: string;
  email: string;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
  useTls: boolean;
  authType: 'password' | 'oauth2';
  password?: string;
  accessToken?: string;
  refreshInterval?: number;
}

export interface MailQuery {
  folderId?: number;
  accountId?: string;
  search?: string;
  unreadOnly?: boolean;
  limit?: number;
  offset?: number;
  sortBy?: 'date' | 'from' | 'subject';
  sortOrder?: 'asc' | 'desc';
}

export type ColdStoreGranularity = 'year' | 'quarter' | 'month';

export interface ColdStoreFile {
  fileName: string;
  accountId: string;
  year: number;
  quarter: number;
  month: number;
  startDate: string;
  endDate: string;
  messageCount: number;
  totalSize: number;
  path: string;
  createdAt: string;
}

export interface ColdStoreStats {
  totalFiles: number;
  totalMessages: number;
  totalSize: number;
  oldestDate: string;
  newestDate: string;
}

export interface MailStats {
  accountId?: string;
  total: number;
  unread: number;
  coldTotal: number;
  coldSize: number;
}

export interface MailSearchResult {
  source: 'hot' | 'cold';
  messageId: string;
  subject: string;
  fromName: string;
  fromAddr: string;
  date: string;
  snippet: string;
}

export interface AgentMailTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export type MailToolName =
  | 'list_mail'
  | 'get_mail'
  | 'list_accounts'
  | 'mail_stats'
  | 'cold_search'
  | 'archive_mail'
  | 'delete_mail'
  | 'send_mail';

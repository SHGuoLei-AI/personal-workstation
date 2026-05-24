import { MailService } from './mail-service';
import type { AgentMailTool, MailToolName } from '../../shared/types';

// ── Tool definitions ──

export const MAIL_TOOLS: AgentMailTool[] = [
  {
    name: 'list_accounts',
    description: '列出所有已配置的邮件账户，包含名称、邮箱地址和未读邮件数量。',
    inputSchema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'list_mail',
    description: '搜索或列出邮件。可按账户、文件夹、未读状态筛选，支持关键词搜索和分页。',
    inputSchema: {
      type: 'object',
      properties: {
        accountId: { type: 'string', description: '账户ID' },
        folderId: { type: 'number', description: '文件夹ID' },
        search: { type: 'string', description: '搜索关键词（搜索主题、发件人、正文）' },
        unreadOnly: { type: 'boolean', description: '仅显示未读邮件' },
        limit: { type: 'number', description: '返回数量，默认50' },
        offset: { type: 'number', description: '分页偏移' },
        sortBy: { type: 'string', enum: ['date', 'from', 'subject'], description: '排序字段' },
        sortOrder: { type: 'string', enum: ['asc', 'desc'], description: '排序方向' },
      },
      required: [],
    },
  },
  {
    name: 'get_mail',
    description: '获取单封邮件的完整内容，包括发件人、收件人、主题、正文（HTML/纯文本）和附件信息。',
    inputSchema: {
      type: 'object',
      properties: {
        messageId: { type: 'string', description: '邮件ID' },
      },
      required: ['messageId'],
    },
  },
  {
    name: 'mail_stats',
    description: '获取邮件统计信息：热数据总数、未读数、冷数据邮件总数和占用空间。',
    inputSchema: {
      type: 'object',
      properties: {
        accountId: { type: 'string', description: '账户ID（可选，不传则统计全部账户）' },
      },
      required: [],
    },
  },
  {
    name: 'cold_search',
    description: '在冷数据（已归档的历史邮件）中搜索。冷数据是按年/季度/月存储的只读历史邮件。',
    inputSchema: {
      type: 'object',
      properties: {
        accountId: { type: 'string', description: '账户ID（必填）' },
        search: { type: 'string', description: '搜索关键词' },
        limit: { type: 'number', description: '返回数量上限，默认50' },
      },
      required: ['accountId'],
    },
  },
  {
    name: 'archive_mail',
    description: '归档指定的邮件。⚠️ 此操作需要用户确认。',
    inputSchema: {
      type: 'object',
      properties: {
        accountId: { type: 'string', description: '账户ID' },
        messageIds: { type: 'array', items: { type: 'string' }, description: '要归档的邮件ID列表' },
      },
      required: ['accountId', 'messageIds'],
    },
  },
  {
    name: 'delete_mail',
    description: '删除指定的邮件。⚠️ 此操作不可逆，需要用户确认。',
    inputSchema: {
      type: 'object',
      properties: {
        accountId: { type: 'string', description: '账户ID' },
        messageIds: { type: 'array', items: { type: 'string' }, description: '要删除的邮件ID列表' },
      },
      required: ['accountId', 'messageIds'],
    },
  },
  {
    name: 'send_mail',
    description: '发送邮件。⚠️ 此操作需要用户确认后才能执行。',
    inputSchema: {
      type: 'object',
      properties: {
        accountId: { type: 'string', description: '发送账户ID' },
        to: { type: 'string', description: '收件人邮箱' },
        subject: { type: 'string', description: '邮件主题' },
        body: { type: 'string', description: '邮件正文（纯文本）' },
        cc: { type: 'string', description: '抄送（可选）' },
      },
      required: ['accountId', 'to', 'subject', 'body'],
    },
  },
];

const WRITE_TOOLS: MailToolName[] = ['archive_mail', 'delete_mail', 'send_mail'];

// ── Tool execution ──

export interface ToolCallResult {
  success: boolean;
  data?: unknown;
  error?: string;
  needsConfirm?: boolean;
  confirmTool?: MailToolName;
  confirmArgs?: Record<string, unknown>;
  confirmSummary?: string;
}

export function executeMailTool(name: string, args: Record<string, unknown>): ToolCallResult {
  // Validate tool name
  const tool = MAIL_TOOLS.find((t) => t.name === name);
  if (!tool) {
    return { success: false, error: `未知的邮件工具: ${name}` };
  }

  // Write tools return a confirmation request instead of executing directly
  if (WRITE_TOOLS.includes(name as MailToolName)) {
    return {
      success: true,
      needsConfirm: true,
      confirmTool: name as MailToolName,
      confirmArgs: args,
      confirmSummary: formatConfirmSummary(name as MailToolName, args),
    };
  }

  // Read tools execute immediately
  return executeReadTool(name as MailToolName, args);
}

function executeReadTool(name: MailToolName, args: Record<string, unknown>): ToolCallResult {
  const svc = MailService.getInstance();

  switch (name) {
    case 'list_accounts': {
      const accounts = svc.listAccounts();
      return { success: true, data: accounts };
    }

    case 'list_mail': {
      const result = svc.listMessages({
        accountId: args.accountId as string | undefined,
        folderId: args.folderId as number | undefined,
        search: args.search as string | undefined,
        unreadOnly: args.unreadOnly as boolean | undefined,
        limit: (args.limit as number) || 50,
        offset: (args.offset as number) || 0,
        sortBy: (args.sortBy as 'date' | 'from' | 'subject') || 'date',
        sortOrder: (args.sortOrder as 'asc' | 'desc') || 'desc',
      });
      return { success: true, data: result };
    }

    case 'get_mail': {
      const msg = svc.getMessage(args.messageId as string);
      if (!msg) return { success: false, error: `邮件 ${args.messageId} 未找到` };
      return { success: true, data: msg };
    }

    case 'mail_stats': {
      const stats = svc.getStats(args.accountId as string | undefined);
      return { success: true, data: stats };
    }

    case 'cold_search': {
      const results = svc.coldQuery(args.accountId as string, args.search as string | undefined, (args.limit as number) || 50);
      return { success: true, data: results };
    }

    default:
      return { success: false, error: `只读工具 ${name} 未实现` };
  }
}

// ── Confirm & execute write tool ──

export function executeConfirmedTool(name: string, args: Record<string, unknown>): ToolCallResult {
  const svc = MailService.getInstance();

  switch (name as MailToolName) {
    case 'archive_mail': {
      const result = svc.archiveMessages(args.accountId as string, args.messageIds as string[]);
      return { success: true, data: result };
    }

    case 'delete_mail': {
      const result = svc.deleteMessages(args.accountId as string, args.messageIds as string[]);
      return { success: true, data: result };
    }

    case 'send_mail':
      // sendMessage is async, but this is a sync wrapper for the tool layer
      // The actual async call happens in the IPC handler
      return { success: false, error: 'send_mail 需要异步执行，请通过 sendMail IPC 调用' };

    default:
      return { success: false, error: `写工具 ${name} 未实现` };
  }
}

// ── Helpers ──

function formatConfirmSummary(name: MailToolName, args: Record<string, unknown>): string {
  switch (name) {
    case 'archive_mail': {
      const count = (args.messageIds as string[])?.length || 0;
      return `归档 ${count} 封邮件`;
    }
    case 'delete_mail': {
      const count = (args.messageIds as string[])?.length || 0;
      return `删除 ${count} 封邮件`;
    }
    case 'send_mail':
      return `发送邮件给 ${args.to}：${args.subject}`;
    default:
      return `执行 ${name}`;
  }
}

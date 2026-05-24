export const IPC = {
  // App
  APP_PING: 'app:ping',
  APP_SERVICE_STATUS: 'app:service-status',
  APP_CHECK_SERVICE_HEALTH: 'app:check-service-health',

  // Mail
  MAIL_ADD_ACCOUNT: 'mail:add-account',
  MAIL_REMOVE_ACCOUNT: 'mail:remove-account',
  MAIL_UPDATE_ACCOUNT: 'mail:update-account',
  MAIL_LIST_ACCOUNTS: 'mail:list-accounts',
  MAIL_LIST_FOLDERS: 'mail:list-folders',
  MAIL_LIST_MESSAGES: 'mail:list-messages',
  MAIL_GET_MESSAGE: 'mail:get-message',
  MAIL_SEND: 'mail:send',
  MAIL_SYNC_ACCOUNT: 'mail:sync-account',
  MAIL_ARCHIVE_MESSAGES: 'mail:archive-messages',
  MAIL_DELETE_MESSAGES: 'mail:delete-messages',
  MAIL_MARK_READ: 'mail:mark-read',
  MAIL_SYNC_PROGRESS: 'mail:sync-progress',
  MAIL_NEW_MAIL: 'mail:new-mail',
  MAIL_COLD_STORE: 'mail:cold-store',
  MAIL_COLD_QUERY: 'mail:cold-query',
  MAIL_COLD_COUNT: 'mail:cold-count',
  MAIL_COLD_FILE_LIST: 'mail:cold-file-list',
  MAIL_COLD_FILE_DELETE: 'mail:cold-file-delete',
  MAIL_COLD_FILE_BACKUP: 'mail:cold-file-backup',
  MAIL_COLD_FILE_RESTORE: 'mail:cold-file-restore',
  MAIL_COLD_FILE_STATS: 'mail:cold-file-stats',
  MAIL_GET_STATS: 'mail:get-stats',
  MAIL_SEARCH: 'mail:search',
  MAIL_RESET_DATA: 'mail:reset-data',

  // Agent (Wendy)
  AGENT_START_SESSION: 'agent:start-session',
  AGENT_SEND_MESSAGE: 'agent:send-message',
  AGENT_LIST_SESSIONS: 'agent:list-sessions',
  AGENT_CHUNK: 'agent:chunk',
  AGENT_STATUS: 'agent:status',
  AGENT_TOOL_LIST: 'agent:tool-list',
  AGENT_TOOL_CALL: 'agent:tool-call',
  AGENT_TOOL_CONFIRM: 'agent:tool-confirm',

  // PA
  PA_GET_SCHEDULE: 'pa:get-schedule',
  PA_CREATE_SCHEDULE: 'pa:create-schedule',
  PA_UPDATE_SCHEDULE: 'pa:update-schedule',
  PA_DELETE_SCHEDULE: 'pa:delete-schedule',
  PA_GET_WISHLIST: 'pa:get-wishlist',
  PA_CREATE_WISHLIST: 'pa:create-wishlist',
  PA_UPDATE_WISHLIST: 'pa:update-wishlist',
  PA_DELETE_WISHLIST: 'pa:delete-wishlist',
  PA_GET_CARDS: 'pa:get-cards',
  PA_GET_CARD: 'pa:get-card',
  PA_CREATE_CARD: 'pa:create-card',
  PA_UPDATE_CARD: 'pa:update-card',
  PA_DELETE_CARD: 'pa:delete-card',

  // Bridge
  BRIDGE_SEND: 'bridge:send',
  BRIDGE_CHECK: 'bridge:check',
  BRIDGE_REPLY: 'bridge:reply',

  // Settings
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',

  // Calendar (CalDAV)
  CALENDAR_GET_EVENTS: 'calendar:get-events',
  CALENDAR_CREATE_EVENT: 'calendar:create-event',
  CALENDAR_UPDATE_EVENT: 'calendar:update-event',
  CALENDAR_DELETE_EVENT: 'calendar:delete-event',

  // Unified
  SEARCH_ALL: 'search:all',
} as const;

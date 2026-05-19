export const IPC = {
  // App
  APP_PING: 'app:ping',
  APP_SERVICE_STATUS: 'app:service-status',

  // Mail
  MAIL_ADD_ACCOUNT: 'mail:add-account',
  MAIL_LIST_ACCOUNTS: 'mail:list-accounts',
  MAIL_LIST_FOLDERS: 'mail:list-folders',
  MAIL_LIST_MESSAGES: 'mail:list-messages',
  MAIL_GET_MESSAGE: 'mail:get-message',
  MAIL_SEND: 'mail:send',
  MAIL_NEW_MESSAGE: 'mail:new-message',

  // Agent (Wendy)
  AGENT_START_SESSION: 'agent:start-session',
  AGENT_SEND_MESSAGE: 'agent:send-message',
  AGENT_LIST_SESSIONS: 'agent:list-sessions',
  AGENT_CHUNK: 'agent:chunk',
  AGENT_STATUS: 'agent:status',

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

  // Unified
  SEARCH_ALL: 'search:all',
} as const;

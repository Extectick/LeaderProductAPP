export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    VERIFY: '/auth/verify',
    RESEND: '/auth/resend',
    TOKEN: '/auth/token',
    LOGOUT: '/auth/logout',
    METHODS: '/auth/methods',
    CREDENTIALS: '/auth/credentials',
    TELEGRAM_INIT: '/auth/telegram/init',
    TELEGRAM_CONTACT: '/auth/telegram/contact',
    TELEGRAM_CONTACT_STATUS: '/auth/telegram/contact-status',
    TELEGRAM_SIGN_IN: '/auth/telegram/sign-in',
    TELEGRAM_LINK: '/auth/telegram/link',
    TELEGRAM_QR_START: '/auth/telegram/qr/start',
    TELEGRAM_QR_STATUS: '/auth/telegram/qr/status',
    TELEGRAM_QR_CANCEL: '/auth/telegram/qr/cancel',
    MAX_INIT: '/auth/max/init',
    MAX_CONTACT: '/auth/max/contact',
    MAX_CONTACT_STATUS: '/auth/max/contact-status',
    MAX_SIGN_IN: '/auth/max/sign-in',
    MAX_LINK: '/auth/max/link',
    MAX_QR_START: '/auth/max/qr/start',
    MAX_QR_STATUS: '/auth/max/qr/status',
    MAX_QR_CANCEL: '/auth/max/qr/cancel',
  },
  PASSWORD_RESET: {
    REQUEST: '/password-reset/request',
    VERIFY: '/password-reset/verify',
    CHANGE: '/password-reset/change',
  },
  USERS: {
    PROFILE: '/users/profile',
    CURRENT_PROFILE: '/users/me/current-profile',
    DEVICE_TOKENS: '/users/device-tokens',
    PRESENCE_PING: '/users/me/presence/ping',
    PRESENCE: (ids: number[]) => `/users/presence?ids=${ids.join(',')}`,
    PROFILE_AVATAR: (type: 'client' | 'supplier' | 'employee') =>
      `/users/me/profiles/${type}/avatar`,
    // ? функция, формирующая корректный путь /users/:userId/profile
    PROFILE_BY_ID: (userId: number) => `/users/${userId}/profile`,
    DEPARTMENTS: '/users/departments',
    DEPARTMENT_BY_ID: (id: number) => `/users/departments/${id}`,
    ACTIVE_DEPARTMENT: '/users/me/active-department',
    USER_ACTIVE_DEPARTMENT: (userId: number) => `/users/${userId}/active-department`,
    PROFILES: {
      CLIENT: '/users/profiles/client',
      SUPPLIER: '/users/profiles/supplier',
      EMPLOYEE: '/users/profiles/employee'
    },
    PERMISSIONS: '/users/permissions',
    PERMISSION_GROUPS: '/users/permission-groups',
    PERMISSION_GROUP_BY_ID: (groupId: number) => `/users/permission-groups/${groupId}`,
    PERMISSION_MOVE_GROUP: (permissionId: number) => `/users/permissions/${permissionId}/group`,
    ROLES: '/users/roles',
    ROLE_BY_ID: (roleId: number) => `/users/roles/${roleId}`,
    ROLE_PERMISSIONS: (roleId: number) => `/users/roles/${roleId}/permissions`,
    USER_ROLE: (userId: number) => `/users/${userId}/role`,
    USERS: (search?: string) => `/users${search ? `?search=${encodeURIComponent(search)}` : ''}`,
    ADMIN_LIST: '/users/admin/list',
    USER_ADMIN_UPDATE: (userId: number) => `/users/${userId}`,
    USER_PROFILE_UPDATE: (userId: number, type: 'client' | 'supplier' | 'employee') =>
      `/users/${userId}/profiles/${type}`,
    USER_EMPLOYEE_MODERATION: (userId: number) => `/users/${userId}/employee-moderation`,
    USER_ADMIN_PASSWORD: (userId: number) => `/users/${userId}/password`,
    DEPARTMENT_USERS: (departmentId: number) => `/users/departments/${departmentId}/users`,
    PHONE_VERIFICATION_START: '/users/me/phone/verification/start',
    PHONE_VERIFICATION_STATUS: (sessionId: string) => `/users/me/phone/verification/${encodeURIComponent(sessionId)}`,
    PHONE_VERIFICATION_CANCEL: (sessionId: string) => `/users/me/phone/verification/${encodeURIComponent(sessionId)}/cancel`,
    EMAIL_CHANGE_START: '/users/me/email/change/start',
    EMAIL_CHANGE_STATUS: (sessionId: string) => `/users/me/email/change/${encodeURIComponent(sessionId)}`,
    EMAIL_CHANGE_RESEND: (sessionId: string) => `/users/me/email/change/${encodeURIComponent(sessionId)}/resend`,
    EMAIL_CHANGE_VERIFY: (sessionId: string) => `/users/me/email/change/${encodeURIComponent(sessionId)}/verify`,
    EMAIL_CHANGE_CANCEL: (sessionId: string) => `/users/me/email/change/${encodeURIComponent(sessionId)}/cancel`,
  },
  QR: {
    CREATE: '/qr',
    GET_ALL: '/qr',
    GET_BY_ID: (id: string) => `/qr/${id}`,
    UPDATE: (id: string) => `/qr/${id}`,
    ANALYTICS: (id: string) => `/qr/${id}/analytics`,
    STATS: '/qr/stats'
  },
  TRACKING: {
    SAVE_POINTS: '/tracking/points',
    USER_ROUTES: (userId: number) => `/tracking/users/${userId}/routes`,
    ROUTE_POINTS: (routeId: number) => `/tracking/routes/${routeId}/points`,
    DAILY_STATS: '/tracking/stats/daily',
    ADMIN_USER_ROUTES_WITH_POINTS: (userId: number) =>
      `/tracking/admin/users/${userId}/routes-with-points`,
  },
  STOCK_BALANCES: {
    META: '/stock-balances/meta',
    TREE: '/stock-balances/tree',
    CHILDREN: '/stock-balances/children',
  },
  CLIENT_ORDERS: {
    LIST: '/api/client-orders',
    SHIPMENT_DAYS: '/api/client-orders/shipment-days',
    DIAGNOSTIC: (id: string) => `/api/client-orders/diagnostics/${encodeURIComponent(id)}`,
    BY_CLIENT_ID: (clientOrderId: string) =>
      `/api/client-orders/by-client-id/${encodeURIComponent(clientOrderId)}`,
    OFFLINE_MANIFEST: '/api/client-orders/offline/manifest',
    OFFLINE_SNAPSHOT: (entity: string) =>
      `/api/client-orders/offline/${encodeURIComponent(entity)}/snapshot`,
    OFFLINE_CHANGES: (entity: string) =>
      `/api/client-orders/offline/${encodeURIComponent(entity)}/changes`,
    TODAY_SUMMARY: '/api/client-orders/today-summary',
    DETAIL: (guid: string) => `/api/client-orders/${encodeURIComponent(guid)}`,
    SETTINGS: '/api/client-orders/settings',
    DEFAULTS: '/api/client-orders/defaults',
    REFERENCE_DATA: '/api/client-orders/reference-data',
    REFERENCE_DETAILS: (kind: string, guid: string) =>
      `/api/client-orders/reference-details/${encodeURIComponent(kind)}/${encodeURIComponent(guid)}`,
    COUNTERPARTIES: '/api/client-orders/counterparties',
    AGREEMENTS: '/api/client-orders/agreements',
    CONTRACTS: '/api/client-orders/contracts',
    WAREHOUSES: '/api/client-orders/warehouses',
    DELIVERY_ADDRESSES: '/api/client-orders/delivery-addresses',
    PRICE_TYPES: '/api/client-orders/price-types',
    PRODUCTS: '/api/client-orders/products',
    PRODUCTS_BATCH: '/api/client-orders/products/batch',
    DELETE: (guid: string) => `/api/client-orders/${encodeURIComponent(guid)}`,
    SUBMIT: (guid: string) => `/api/client-orders/${encodeURIComponent(guid)}/submit`,
    UNQUEUE: (guid: string) => `/api/client-orders/${encodeURIComponent(guid)}/unqueue`,
    RESTORE: (guid: string) => `/api/client-orders/${encodeURIComponent(guid)}/restore`,
    COPY: (guid: string) => `/api/client-orders/${encodeURIComponent(guid)}/copy`,
    CANCEL: (guid: string) => `/api/client-orders/${encodeURIComponent(guid)}/cancel`,
    INVOICE_STATUSES: '/api/client-orders/invoice-statuses',
    INVOICES: (guid: string) => `/api/client-orders/${encodeURIComponent(guid)}/invoices`,
    INVOICE_REQUEST: (guid: string) => `/api/client-orders/${encodeURIComponent(guid)}/invoices/request`,
    INVOICE_DOWNLOAD: (guid: string, invoiceId: string) =>
      `/api/client-orders/${encodeURIComponent(guid)}/invoices/${encodeURIComponent(invoiceId)}/download`,
  },
  CATALOG: {
    MANIFEST: '/api/catalog/manifest',
    SNAPSHOT: '/api/catalog/snapshot',
    CHANGES: '/api/catalog/changes',
  },
  ONEC_LP_APP: {
    PING: '/api/1c/lp-app/ping',
    USERS: '/api/1c/lp-app/users',
    PHYSICAL_PERSONS: '/api/1c/lp-app/physical-persons',
    DEPARTURE_POINT_SETTINGS: '/api/1c/lp-app/departure-point-settings',
    TRANSPORT_TASKS: '/api/1c/lp-app/transport-tasks',
    TRANSPORT_TASK: (taskGuid: string) =>
      `/api/1c/lp-app/transport-tasks/${encodeURIComponent(taskGuid)}`,
    ROUTE_ORDER: (taskGuid: string) =>
      `/api/1c/lp-app/transport-tasks/${encodeURIComponent(taskGuid)}/route-order`,
    TO_LOADING: (taskGuid: string) =>
      `/api/1c/lp-app/transport-tasks/${encodeURIComponent(taskGuid)}/to-loading`,
  },
  UPDATES: {
    CHECK: '/updates/check',
  },
  NOTIFICATIONS: {
    SETTINGS:    '/notifications/settings',
    APPEAL_MUTE: (appealId: number) => `/notifications/appeals/${appealId}/mute`,
  },
  SERVICES: {
    LIST: '/services',
    ADMIN: '/services/admin',
    ADMIN_CREATE: '/services/admin',
    DEPARTMENT_ACCESS_CATALOG: (departmentId: number, roleId?: number | null) =>
      `/services/departments/${departmentId}/access-catalog${roleId ? `?roleId=${roleId}` : ''}`,
    SERVICE_BY_ID: (serviceId: number) => `/services/${serviceId}`,
    ACCESS_PREVIEW: (serviceId: number, userId: number) =>
      `/services/${serviceId}/access-preview?userId=${userId}`,
    ACCESS_MATRIX: (
      serviceId: number,
      query?: { page?: number; limit?: number; search?: string; roleId?: number | null; departmentId?: number | null }
    ) => {
      const params = new URLSearchParams();
      if (query?.page) params.set('page', String(query.page));
      if (query?.limit) params.set('limit', String(query.limit));
      if (query?.search?.trim()) params.set('search', query.search.trim());
      if (query?.roleId) params.set('roleId', String(query.roleId));
      if (query?.departmentId) params.set('departmentId', String(query.departmentId));
      const suffix = params.toString() ? `?${params.toString()}` : '';
      return `/services/${serviceId}/access-matrix${suffix}`;
    },
    ACCESS_RULES: (serviceId: number) => `/services/${serviceId}/access-rules`,
    USER_ACCESS: (serviceId: number) => `/services/${serviceId}/user-access`,
    USER_ACCESS_BY_USER: (serviceId: number, userId: number) =>
      `/services/${serviceId}/user-access/${userId}`,
    DEPARTMENT_ROLE_ACCESS: (serviceId: number) => `/services/${serviceId}/department-role-access`,
    DEPARTMENT_ROLE_ACCESS_BY_TARGET: (serviceId: number, departmentId: number, roleId: number) =>
      `/services/${serviceId}/department-role-access/${departmentId}/${roleId}`,
    ROLE_ACCESS: (serviceId: number) => `/services/${serviceId}/role-access`,
    ROLE_ACCESS_BY_ROLE: (serviceId: number, roleId: number) =>
      `/services/${serviceId}/role-access/${roleId}`,
    DEPARTMENT_ACCESS: (serviceId: number) => `/services/${serviceId}/department-access`,
    DEPARTMENT_ACCESS_BY_DEPARTMENT: (serviceId: number, departmentId: number) =>
      `/services/${serviceId}/department-access/${departmentId}`,
  },
  HOME: {
    DASHBOARD: '/home/dashboard',
  },
};

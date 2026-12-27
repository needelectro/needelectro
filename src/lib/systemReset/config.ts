export type ResetOperationType =
  | 'ACCOUNTING_RESET'
  | 'SALES_HISTORY_RESET'
  | 'PURCHASE_HISTORY_RESET'
  | 'EXPENSE_HISTORY_RESET'
  | 'INVENTORY_RESET'
  | 'COMPLETE_BUSINESS_RESET';

export type TableActionMode = 'DELETE_ALL' | 'DELETE_FILTERED' | 'ZERO_FIELDS';

export interface TableResetRule {
  /** Prisma delegate name (camelCase) */
  model: string;
  /** Human-readable & PostgreSQL schema model name */
  tableName: string;
  action: TableActionMode;
  /** Human-readable description of what happens to this table */
  description: string;
  /** Optional filter description for DELETE_FILTERED */
  filterDescription?: string;
  /** Optional fields zeroed for ZERO_FIELDS */
  zeroFields?: Record<string, number>;
  /** Foreign-key dependency note */
  dependencyNote: string;
}

export interface ResetOperationDefinition {
  type: ResetOperationType;
  title: string;
  shortTitle: string;
  severity: 'HIGH' | 'CRITICAL';
  description: string;
  confirmationPhrase: string;
  tableRules: TableResetRule[];
  relatedStorageObjects: string[];
  warnings: string[];
  /** Explicit list of financial columns summarized in Excel backup verification */
  financialSummaryLabel: string;
}

/**
 * HARD-CODED BACKEND SAFEGUARD:
 * Models that MUST NEVER have records deleted by any reset operation.
 * Any attempt to call deleteMany on these models throws ProtectedTableViolationError.
 */
export const PROTECTED_MODELS = new Set<string>([
  'product',
  'productCategory',
  'brand',
  'part',
  'user',
  'customerProfile',
  'address',
  'sellerProfile',
  'technicianProfile',
  'technicianSkill',
  'technicianServiceArea',
  'availabilitySlot',
  'systemSetting',
  'branch',
  'serviceCategory',
  'service',
  'serviceArea',
  'trainingCourse',
  'banner',
  'promotion',
  'resetLog',
  'resetBackup',
  'auditLog',
]);

export const PROTECTED_DATA_CATEGORIES = [
  {
    key: 'products',
    label: 'Products & Product IDs',
    models: ['Product', 'Part'],
    details: 'All product IDs, SKUs, names, descriptions, specifications, selling/purchase prices, and catalogue relationships remain intact.',
  },
  {
    key: 'media',
    label: 'Product Images & Storage Files',
    models: ['Product.images', 'public/'],
    details: 'Product gallery images, brand logos, category visuals, and static storage assets are never deleted or altered.',
  },
  {
    key: 'taxonomy',
    label: 'Product Categories & Brands',
    models: ['ProductCategory', 'Brand'],
    details: 'Storefront category hierarchy, slugs, sort order, and brand catalogue remain untouched.',
  },
  {
    key: 'customers',
    label: 'Customer Profiles & Addresses',
    models: ['CustomerProfile', 'Address'],
    details: 'Registered customer accounts, contact numbers, and saved delivery addresses are preserved.',
  },
  {
    key: 'suppliers',
    label: 'Supplier, Seller & Technician Profiles',
    models: ['SellerProfile', 'TechnicianProfile', 'TechnicianSkill', 'TechnicianServiceArea'],
    details: 'Merchant supplier profiles, technician credentials, skills, and service areas remain intact.',
  },
  {
    key: 'admins',
    label: 'Admin Accounts & User Permissions',
    models: ['User'],
    details: 'All administrator, staff, customer, and technician login accounts and RBAC permissions are preserved.',
  },
  {
    key: 'settings',
    label: 'Website Settings & App Configurations',
    models: ['SystemSetting', 'Branch', 'ServiceCategory', 'Service', 'ServiceArea', 'Banner', 'Promotion', 'TrainingCourse'],
    details: 'Brand identity, delivery fees, commission rates, branches, services catalogue, CMS banners, and configurations are never removed.',
  },
  {
    key: 'audit',
    label: 'Reset Logs, Backups & Audit Trail',
    models: ['ResetLog', 'ResetBackup', 'AuditLog'],
    details: 'Permanent reset audit history and verified Excel backups cannot be removed through the reset interface.',
  },
] as const;

export class ProtectedTableViolationError extends Error {
  public readonly modelName: string;
  constructor(modelName: string) {
    super(`SECURITY BLOCK: Attempted deletion on protected table "${modelName}". Operation aborted.`);
    this.name = 'ProtectedTableViolationError';
    this.modelName = modelName;
  }
}

export function assertNotProtectedModel(modelName: string): void {
  if (PROTECTED_MODELS.has(modelName)) {
    throw new ProtectedTableViolationError(modelName);
  }
}

/**
 * COMPLETE RESET DEPENDENCY MAP (PostgreSQL FK-Ordered)
 * Every rule list is strictly ordered child-before-parent so foreign keys are never violated
 * and foreign-key constraints NEVER need to be disabled.
 */
export const RESET_OPERATIONS: Record<ResetOperationType, ResetOperationDefinition> = {
  ACCOUNTING_RESET: {
    type: 'ACCOUNTING_RESET',
    title: 'Accounting Reset',
    shortTitle: 'Accounting',
    severity: 'HIGH',
    description:
      'Permanently clears financial ledger entries including service payments, invoices, EMI accounts & installments, technician earnings, wallet transactions, and payout requests, and resets transactional wallet balances to 0.',
    confirmationPhrase: 'RESET ACCOUNTING DATA',
    financialSummaryLabel: 'Service Invoices, Payments, EMI Financing, Technician Earnings & Payouts',
    tableRules: [
      {
        model: 'servicePayment',
        tableName: 'ServicePayment',
        action: 'DELETE_ALL',
        description: 'Delete all service payment transaction records',
        dependencyNote: 'Child of ServiceInvoice & Booking — deleted before ServiceInvoice',
      },
      {
        model: 'serviceInvoice',
        tableName: 'ServiceInvoice',
        action: 'DELETE_ALL',
        description: 'Delete all generated service invoices (unlinks ServiceWarranty.invoiceId safely)',
        dependencyNote: 'Parent of ServicePayment; ServiceWarranty.invoiceId uses ON DELETE SET NULL',
      },
      {
        model: 'emiInstallment',
        tableName: 'EmiInstallment',
        action: 'DELETE_ALL',
        description: 'Delete all EMI installment payment schedule records',
        dependencyNote: 'Child of EmiAccount — deleted before EmiAccount',
      },
      {
        model: 'emiAccount',
        tableName: 'EmiAccount',
        action: 'DELETE_ALL',
        description: 'Delete all customer EMI financing accounts',
        dependencyNote: 'References CustomerProfile & Product (both preserved)',
      },
      {
        model: 'technicianEarnings',
        tableName: 'TechnicianEarnings',
        action: 'DELETE_ALL',
        description: 'Delete all technician job commission & earnings ledger entries',
        dependencyNote: 'References TechnicianProfile & Booking (both preserved)',
      },
      {
        model: 'walletTransaction',
        tableName: 'WalletTransaction',
        action: 'DELETE_ALL',
        description: 'Delete all technician wallet credit/debit ledger transactions',
        dependencyNote: 'References TechnicianProfile (preserved)',
      },
      {
        model: 'payoutRequest',
        tableName: 'PayoutRequest',
        action: 'DELETE_ALL',
        description: 'Delete all technician payout & withdrawal requests',
        dependencyNote: 'References TechnicianProfile (preserved)',
      },
      {
        model: 'technicianProfile',
        tableName: 'TechnicianProfile',
        action: 'ZERO_FIELDS',
        zeroFields: { walletBalance: 0, totalWithdrawn: 0 },
        description: 'Reset technician walletBalance and totalWithdrawn to 0 (profiles preserved)',
        dependencyNote: 'UPDATE only — TechnicianProfile rows are NEVER deleted',
      },
      {
        model: 'sellerProfile',
        tableName: 'SellerProfile',
        action: 'ZERO_FIELDS',
        zeroFields: { walletBalance: 0, totalEarned: 0 },
        description: 'Reset merchant seller walletBalance and totalEarned to 0 (profiles preserved)',
        dependencyNote: 'UPDATE only — SellerProfile rows are NEVER deleted',
      },
    ],
    relatedStorageObjects: [
      'No product images or media files are deleted.',
      'Generated financial Excel backup will be archived in reset_backups.',
    ],
    warnings: [
      'All service invoices, payment receipts, EMI schedules, wallet ledgers, and payout history will be permanently erased.',
      'Technician and merchant seller wallet balances will be reset to ৳0.00.',
      'Existing Orders, Bookings, Products, Customers, Suppliers, and Settings remain untouched.',
    ],
  },

  SALES_HISTORY_RESET: {
    type: 'SALES_HISTORY_RESET',
    title: 'Sales History Reset',
    shortTitle: 'Sales History',
    severity: 'HIGH',
    description:
      'Permanently clears all product sales orders, marketplace sub-orders, service sales bookings, quotes, invoices, payments, warranties, EMI sales, device registrations, warranty claims, and sale-linked stock movements.',
    confirmationPhrase: 'RESET SALES HISTORY',
    financialSummaryLabel: 'Product Orders, Sub-Orders, Service Bookings, Invoices & EMI Sales',
    tableRules: [
      {
        model: 'orderItem',
        tableName: 'OrderItem',
        action: 'DELETE_ALL',
        description: 'Delete all product order line items',
        dependencyNote: 'Child of Order & SubOrder — deleted first',
      },
      {
        model: 'subOrder',
        tableName: 'SubOrder',
        action: 'DELETE_ALL',
        description: 'Delete all marketplace seller sub-orders',
        dependencyNote: 'Child of Order — deleted before Order',
      },
      {
        model: 'order',
        tableName: 'Order',
        action: 'DELETE_ALL',
        description: 'Delete all product sales orders',
        dependencyNote: 'References CustomerProfile & Address (both preserved)',
      },
      {
        model: 'servicePayment',
        tableName: 'ServicePayment',
        action: 'DELETE_ALL',
        description: 'Delete all service booking payment records',
        dependencyNote: 'Child of ServiceInvoice & Booking',
      },
      {
        model: 'serviceWarranty',
        tableName: 'ServiceWarranty',
        action: 'DELETE_ALL',
        description: 'Delete all service workmanship warranties linked to bookings',
        dependencyNote: 'Child of ServiceInvoice & Booking',
      },
      {
        model: 'serviceInvoice',
        tableName: 'ServiceInvoice',
        action: 'DELETE_ALL',
        description: 'Delete all service invoices linked to bookings',
        dependencyNote: 'Child of Booking — deleted after ServicePayment & ServiceWarranty',
      },
      {
        model: 'quote',
        tableName: 'Quote',
        action: 'DELETE_ALL',
        description: 'Delete all service job quotes',
        dependencyNote: 'Child of Booking',
      },
      {
        model: 'jobAssignment',
        tableName: 'JobAssignment',
        action: 'DELETE_ALL',
        description: 'Delete all technician job dispatch assignments',
        dependencyNote: 'Child of Booking & TechnicianProfile',
      },
      {
        model: 'bookingPart',
        tableName: 'BookingPart',
        action: 'DELETE_ALL',
        description: 'Delete all spare parts line items attached to bookings',
        dependencyNote: 'Child of Booking & Part (Part preserved)',
      },
      {
        model: 'bookingTimeline',
        tableName: 'BookingTimeline',
        action: 'DELETE_ALL',
        description: 'Delete all booking status audit timeline entries',
        dependencyNote: 'Child of Booking',
      },
      {
        model: 'technicianEarnings',
        tableName: 'TechnicianEarnings',
        action: 'DELETE_ALL',
        description: 'Delete all booking-linked technician earnings records',
        dependencyNote: 'Non-cascading FK to Booking — MUST be deleted before Booking',
      },
      {
        model: 'dispute',
        tableName: 'Dispute',
        action: 'DELETE_ALL',
        description: 'Delete all booking disputes',
        dependencyNote: 'Non-cascading FK to Booking — MUST be deleted before Booking',
      },
      {
        model: 'review',
        tableName: 'Review',
        action: 'DELETE_FILTERED',
        filterDescription: 'Reviews linked to service bookings (bookingId IS NOT NULL)',
        description: 'Delete reviews attached to service bookings to satisfy FK constraints',
        dependencyNote: 'Non-cascading optional FK to Booking — deleted before Booking',
      },
      {
        model: 'booking',
        tableName: 'Booking',
        action: 'DELETE_ALL',
        description: 'Delete all service sales bookings',
        dependencyNote: 'Parent of Booking children — deleted after all 10 child tables',
      },
      {
        model: 'emiInstallment',
        tableName: 'EmiInstallment',
        action: 'DELETE_ALL',
        description: 'Delete all EMI sale installment schedules',
        dependencyNote: 'Child of EmiAccount',
      },
      {
        model: 'emiAccount',
        tableName: 'EmiAccount',
        action: 'DELETE_ALL',
        description: 'Delete all EMI product financing accounts',
        dependencyNote: 'Parent of EmiInstallment',
      },
      {
        model: 'warrantyClaim',
        tableName: 'WarrantyClaim',
        action: 'DELETE_ALL',
        description: 'Delete all product warranty claims',
        dependencyNote: 'Child of DeviceRegistration — deleted before DeviceRegistration',
      },
      {
        model: 'deviceRegistration',
        tableName: 'DeviceRegistration',
        action: 'DELETE_ALL',
        description: 'Delete all post-sale customer device registrations',
        dependencyNote: 'References CustomerProfile & Product (both preserved)',
      },
      {
        model: 'stockMovement',
        tableName: 'StockMovement',
        action: 'DELETE_FILTERED',
        filterDescription: "reason IN ('SALE', 'RETURN') OR referenceType IN ('ORDER', 'RETURN')",
        description: 'Delete sales and return stock movement entries',
        dependencyNote: 'References Product (preserved)',
      },
      {
        model: 'technicianProfile',
        tableName: 'TechnicianProfile',
        action: 'ZERO_FIELDS',
        zeroFields: { totalCompletedJobs: 0 },
        description: 'Reset technician totalCompletedJobs counter to 0 (profiles preserved)',
        dependencyNote: 'UPDATE only — TechnicianProfile rows are NEVER deleted',
      },
    ],
    relatedStorageObjects: [
      'Booking media references (beforePhotos/afterPhotos/mediaUrls) are cleared from DB; external/uploaded files are NOT auto-purged to prevent accidental data loss.',
      'Product images in public/ and Product.images are strictly protected.',
    ],
    warnings: [
      'All customer product orders, sub-orders, service bookings, invoices, and warranty claims will be permanently removed.',
      'Customer profiles, addresses, products, prices, and inventory stock quantities remain intact.',
    ],
  },

  PURCHASE_HISTORY_RESET: {
    type: 'PURCHASE_HISTORY_RESET',
    title: 'Purchase History Reset',
    shortTitle: 'Purchase History',
    severity: 'HIGH',
    description:
      'Permanently clears stock procurement & purchase movement history (PURCHASE / PURCHASE_ORDER stock movements) and serialized stock intake records without altering products, supplier profiles, or product prices.',
    confirmationPhrase: 'RESET PURCHASE HISTORY',
    financialSummaryLabel: 'Stock Purchase Movements & Serialized Procurement Intake',
    tableRules: [
      {
        model: 'stockMovement',
        tableName: 'StockMovement',
        action: 'DELETE_FILTERED',
        filterDescription: "reason = 'PURCHASE' OR referenceType = 'PURCHASE_ORDER'",
        description: 'Delete all purchase/procurement stock intake movement records',
        dependencyNote: 'References Product (preserved)',
      },
      {
        model: 'productSerial',
        tableName: 'ProductSerial',
        action: 'DELETE_ALL',
        description: 'Delete all serialized stock intake tracking records',
        dependencyNote: 'References Product (preserved)',
      },
    ],
    relatedStorageObjects: [
      'No storage files or product images are affected.',
    ],
    warnings: [
      'All stock purchase ledger movements and product serial intake records will be permanently removed.',
      'Products, product selling/purchase prices, current stock levels, and supplier/seller profiles are strictly preserved.',
    ],
  },

  EXPENSE_HISTORY_RESET: {
    type: 'EXPENSE_HISTORY_RESET',
    title: 'Expense History Reset',
    shortTitle: 'Expense History',
    severity: 'HIGH',
    description:
      'Permanently clears operational disbursement and loss history including technician payout requests, withdrawal/commission/bonus/adjustment wallet outflows, and inventory damage loss movements.',
    confirmationPhrase: 'RESET EXPENSE HISTORY',
    financialSummaryLabel: 'Technician Payouts, Wallet Outflows & Inventory Damage Losses',
    tableRules: [
      {
        model: 'payoutRequest',
        tableName: 'PayoutRequest',
        action: 'DELETE_ALL',
        description: 'Delete all technician payout disbursement requests and settlement logs',
        dependencyNote: 'References TechnicianProfile (preserved)',
      },
      {
        model: 'walletTransaction',
        tableName: 'WalletTransaction',
        action: 'DELETE_FILTERED',
        filterDescription: "type IN ('WITHDRAWAL', 'COMMISSION', 'BONUS', 'ADJUSTMENT')",
        description: 'Delete all payout, commission, bonus, and adjustment outflow wallet entries',
        dependencyNote: 'References TechnicianProfile (preserved)',
      },
      {
        model: 'stockMovement',
        tableName: 'StockMovement',
        action: 'DELETE_FILTERED',
        filterDescription: "reason = 'DAMAGE'",
        description: 'Delete inventory damage and shrinkage loss movement records',
        dependencyNote: 'References Product (preserved)',
      },
      {
        model: 'technicianProfile',
        tableName: 'TechnicianProfile',
        action: 'ZERO_FIELDS',
        zeroFields: { totalWithdrawn: 0 },
        description: 'Reset technician totalWithdrawn counter to 0 (profiles preserved)',
        dependencyNote: 'UPDATE only — TechnicianProfile rows are NEVER deleted',
      },
    ],
    relatedStorageObjects: [
      'No storage files or product images are affected.',
    ],
    warnings: [
      'All payout disbursement records, wallet outflows, and inventory damage entries will be permanently erased.',
      'Technician profiles, supplier profiles, products, and website settings remain untouched.',
    ],
  },

  INVENTORY_RESET: {
    type: 'INVENTORY_RESET',
    title: 'Inventory Reset',
    shortTitle: 'Inventory',
    severity: 'HIGH',
    description:
      'Sets stock quantities to 0 for all existing products and spare parts and clears stock movement history and serial numbers — WITHOUT deleting any products or altering product IDs, images, categories, brands, or prices.',
    confirmationPhrase: 'RESET INVENTORY STOCK',
    financialSummaryLabel: 'Inventory Stock Valuation Snapshot & Stock Movement Ledger',
    tableRules: [
      {
        model: 'stockMovement',
        tableName: 'StockMovement',
        action: 'DELETE_ALL',
        description: 'Delete all stock movement ledger history',
        dependencyNote: 'References Product (preserved)',
      },
      {
        model: 'productSerial',
        tableName: 'ProductSerial',
        action: 'DELETE_ALL',
        description: 'Delete all product serial stock tracking records',
        dependencyNote: 'References Product (preserved)',
      },
      {
        model: 'product',
        tableName: 'Product',
        action: 'ZERO_FIELDS',
        zeroFields: { stock: 0 },
        description: 'Set Product.stock = 0 for all products (ZERO product deletions)',
        dependencyNote: 'UPDATE only — Product IDs, names, descriptions, images, categories, brands, and prices are 100% preserved',
      },
      {
        model: 'part',
        tableName: 'Part',
        action: 'ZERO_FIELDS',
        zeroFields: { stock: 0 },
        description: 'Set Part.stock = 0 for all spare parts (ZERO part deletions)',
        dependencyNote: 'UPDATE only — Part IDs, SKUs, names, and prices are 100% preserved',
      },
    ],
    relatedStorageObjects: [
      'All product images and storage files are strictly preserved.',
    ],
    warnings: [
      'Every product and spare part will immediately have stock quantity set to 0 (Out of Stock) on the storefront.',
      'All historical StockMovement and ProductSerial records will be permanently deleted.',
      'Product records, IDs, SKUs, images, categories, brands, and selling/purchase prices are NEVER deleted.',
    ],
  },

  COMPLETE_BUSINESS_RESET: {
    type: 'COMPLETE_BUSINESS_RESET',
    title: 'Complete Business Reset',
    shortTitle: 'Complete Reset',
    severity: 'CRITICAL',
    description:
      'Permanently resets ALL transactional business data (Accounting, Sales, Purchases, Expenses, Inventory stock quantities, Leads, Reviews, Support Tickets, Notifications, and Training Applications) while 100% preserving the product catalogue, customer/supplier/admin accounts, permissions, settings, and reset audit logs.',
    confirmationPhrase: 'RESET COMPLETE BUSINESS DATA',
    financialSummaryLabel: 'Full Store Financial, Sales, Accounting, Expense & Inventory Snapshot',
    tableRules: [
      { model: 'orderItem', tableName: 'OrderItem', action: 'DELETE_ALL', description: 'Delete all order line items', dependencyNote: 'Child of Order & SubOrder' },
      { model: 'subOrder', tableName: 'SubOrder', action: 'DELETE_ALL', description: 'Delete all marketplace sub-orders', dependencyNote: 'Child of Order' },
      { model: 'order', tableName: 'Order', action: 'DELETE_ALL', description: 'Delete all sales orders', dependencyNote: 'Parent of OrderItem & SubOrder' },
      { model: 'servicePayment', tableName: 'ServicePayment', action: 'DELETE_ALL', description: 'Delete all service payments', dependencyNote: 'Child of ServiceInvoice & Booking' },
      { model: 'serviceWarranty', tableName: 'ServiceWarranty', action: 'DELETE_ALL', description: 'Delete all service warranties', dependencyNote: 'Child of ServiceInvoice & Booking' },
      { model: 'serviceInvoice', tableName: 'ServiceInvoice', action: 'DELETE_ALL', description: 'Delete all service invoices', dependencyNote: 'Child of Booking' },
      { model: 'quote', tableName: 'Quote', action: 'DELETE_ALL', description: 'Delete all service quotes', dependencyNote: 'Child of Booking' },
      { model: 'jobAssignment', tableName: 'JobAssignment', action: 'DELETE_ALL', description: 'Delete all job assignments', dependencyNote: 'Child of Booking' },
      { model: 'bookingPart', tableName: 'BookingPart', action: 'DELETE_ALL', description: 'Delete all booking parts', dependencyNote: 'Child of Booking & Part' },
      { model: 'bookingTimeline', tableName: 'BookingTimeline', action: 'DELETE_ALL', description: 'Delete all booking timelines', dependencyNote: 'Child of Booking' },
      { model: 'technicianEarnings', tableName: 'TechnicianEarnings', action: 'DELETE_ALL', description: 'Delete all technician earnings', dependencyNote: 'Non-cascading FK to Booking' },
      { model: 'dispute', tableName: 'Dispute', action: 'DELETE_ALL', description: 'Delete all booking disputes', dependencyNote: 'Non-cascading FK to Booking' },
      { model: 'review', tableName: 'Review', action: 'DELETE_ALL', description: 'Delete all customer reviews', dependencyNote: 'Non-cascading optional FK to Booking & Product' },
      { model: 'booking', tableName: 'Booking', action: 'DELETE_ALL', description: 'Delete all service bookings', dependencyNote: 'Parent of all booking child tables' },
      { model: 'emiInstallment', tableName: 'EmiInstallment', action: 'DELETE_ALL', description: 'Delete all EMI installments', dependencyNote: 'Child of EmiAccount' },
      { model: 'emiAccount', tableName: 'EmiAccount', action: 'DELETE_ALL', description: 'Delete all EMI accounts', dependencyNote: 'Parent of EmiInstallment' },
      { model: 'warrantyClaim', tableName: 'WarrantyClaim', action: 'DELETE_ALL', description: 'Delete all warranty claims', dependencyNote: 'Child of DeviceRegistration' },
      { model: 'deviceRegistration', tableName: 'DeviceRegistration', action: 'DELETE_ALL', description: 'Delete all device registrations', dependencyNote: 'Parent of WarrantyClaim' },
      { model: 'walletTransaction', tableName: 'WalletTransaction', action: 'DELETE_ALL', description: 'Delete all wallet transactions', dependencyNote: 'References TechnicianProfile' },
      { model: 'payoutRequest', tableName: 'PayoutRequest', action: 'DELETE_ALL', description: 'Delete all payout requests', dependencyNote: 'References TechnicianProfile' },
      { model: 'stockMovement', tableName: 'StockMovement', action: 'DELETE_ALL', description: 'Delete all stock movements', dependencyNote: 'References Product' },
      { model: 'productSerial', tableName: 'ProductSerial', action: 'DELETE_ALL', description: 'Delete all product serial numbers', dependencyNote: 'References Product' },
      { model: 'supportTicket', tableName: 'SupportTicket', action: 'DELETE_ALL', description: 'Delete all support tickets', dependencyNote: 'References User (preserved)' },
      { model: 'notification', tableName: 'Notification', action: 'DELETE_ALL', description: 'Delete all user notifications', dependencyNote: 'References User (preserved)' },
      { model: 'digitalSolutionLead', tableName: 'DigitalSolutionLead', action: 'DELETE_ALL', description: 'Delete all digital solution inquiry leads', dependencyNote: 'Standalone transactional table' },
      { model: 'erpLead', tableName: 'ErpLead', action: 'DELETE_ALL', description: 'Delete all ERP software inquiry leads', dependencyNote: 'Standalone transactional table' },
      { model: 'trainingApplication', tableName: 'TrainingApplication', action: 'DELETE_ALL', description: 'Delete all training academy applications', dependencyNote: 'References TrainingCourse (preserved)' },
      {
        model: 'product',
        tableName: 'Product',
        action: 'ZERO_FIELDS',
        zeroFields: { stock: 0 },
        description: 'Reset Product.stock = 0 across all products (ZERO product deletions)',
        dependencyNote: 'UPDATE only — Product catalogue 100% preserved',
      },
      {
        model: 'part',
        tableName: 'Part',
        action: 'ZERO_FIELDS',
        zeroFields: { stock: 0 },
        description: 'Reset Part.stock = 0 across all spare parts (ZERO part deletions)',
        dependencyNote: 'UPDATE only — Parts catalogue 100% preserved',
      },
      {
        model: 'technicianProfile',
        tableName: 'TechnicianProfile',
        action: 'ZERO_FIELDS',
        zeroFields: { walletBalance: 0, totalWithdrawn: 0, totalCompletedJobs: 0, totalReviews: 0 },
        description: 'Reset technician transactional counters and wallet balances to 0',
        dependencyNote: 'UPDATE only — Technician profiles preserved',
      },
      {
        model: 'sellerProfile',
        tableName: 'SellerProfile',
        action: 'ZERO_FIELDS',
        zeroFields: { walletBalance: 0, totalEarned: 0 },
        description: 'Reset seller wallet balances and totalEarned to 0',
        dependencyNote: 'UPDATE only — Seller/supplier profiles preserved',
      },
      {
        model: 'promotion',
        tableName: 'Promotion',
        action: 'ZERO_FIELDS',
        zeroFields: { usageCount: 0 },
        description: 'Reset promotion code usage counters to 0',
        dependencyNote: 'UPDATE only — Promotion definitions preserved',
      },
    ],
    relatedStorageObjects: [
      'Booking media URLs and transactional references are cleared from DB.',
      'All Product images, Brand logos, Category images, CMS Banners, and public/ storage files remain 100% protected.',
    ],
    warnings: [
      'CRITICAL OPERATION: Permanently wipes ALL transactional history across orders, bookings, accounting, inventory movements, payouts, leads, reviews, and tickets.',
      'All Product and Part stock quantities will be set to 0.',
      'Products, product IDs, images, categories, brands, prices, customers, suppliers, admins, permissions, website settings, and reset audit logs remain 100% intact.',
    ],
  },
};

export const RESET_OPERATION_LIST: ResetOperationDefinition[] = [
  RESET_OPERATIONS.ACCOUNTING_RESET,
  RESET_OPERATIONS.SALES_HISTORY_RESET,
  RESET_OPERATIONS.PURCHASE_HISTORY_RESET,
  RESET_OPERATIONS.EXPENSE_HISTORY_RESET,
  RESET_OPERATIONS.INVENTORY_RESET,
  RESET_OPERATIONS.COMPLETE_BUSINESS_RESET,
];

export function isValidResetType(value: unknown): value is ResetOperationType {
  return typeof value === 'string' && value in RESET_OPERATIONS;
}

/**
 * Returns the Prisma `where` clause for filtered table rules.
 * Used identically during preview counting, Excel backup export, deletion execution, and post-reset verification.
 */
export function getRuleWhereClause(
  resetType: ResetOperationType,
  model: string
): Record<string, any> | undefined {
  if (resetType === 'SALES_HISTORY_RESET') {
    if (model === 'review') {
      return { bookingId: { not: null } };
    }
    if (model === 'stockMovement') {
      return {
        OR: [
          { reason: { in: ['SALE', 'RETURN'] } },
          { referenceType: { in: ['ORDER', 'RETURN'] } },
        ],
      };
    }
  }

  if (resetType === 'PURCHASE_HISTORY_RESET') {
    if (model === 'stockMovement') {
      return {
        OR: [
          { reason: 'PURCHASE' },
          { referenceType: 'PURCHASE_ORDER' },
        ],
      };
    }
  }

  if (resetType === 'EXPENSE_HISTORY_RESET') {
    if (model === 'walletTransaction') {
      return {
        type: { in: ['WITHDRAWAL', 'COMMISSION', 'BONUS', 'ADJUSTMENT'] },
      };
    }
    if (model === 'stockMovement') {
      return { reason: 'DAMAGE' };
    }
  }

  return undefined;
}

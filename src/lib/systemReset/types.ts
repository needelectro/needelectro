export type ResetOperationType =
  | 'ACCOUNTING_RESET'
  | 'SALES_HISTORY_RESET'
  | 'PURCHASE_HISTORY_RESET'
  | 'EXPENSE_HISTORY_RESET'
  | 'INVENTORY_RESET'
  | 'COMPLETE_BUSINESS_RESET';

export type ResetStepAction =
  | 'DELETE_ROWS'
  | 'UNLINK_FK'
  | 'ZERO_STOCK'
  | 'ZERO_BALANCES';

export interface ResetStepDefinition {
  stepKey: string;
  table: string;
  prismaModel: string;
  action: ResetStepAction;
  description: string;
  filterDescription?: string;
  dependsOn: string[];
  amountFields?: string[];
}

export interface StorageObjectImpact {
  source: string;
  field: string;
  status: 'PRESERVED' | 'REFERENCE_CLEARED';
  notes: string;
}

export interface ResetOperationDefinition {
  type: ResetOperationType;
  title: string;
  shortTitle: string;
  severity: 'HIGH' | 'CRITICAL';
  description: string;
  confirmationPhrase: string;
  affectedTables: string[];
  modifiedOnlyTables: string[];
  steps: ResetStepDefinition[];
  dependencies: string[];
  warnings: string[];
  storageImpacts: StorageObjectImpact[];
}

export interface BackupVerificationResult {
  verified: boolean;
  verifiedAt: string;
  checksumSha256: string;
  expectedTotalRecords: number;
  verifiedTotalRecords: number;
  expectedSheets: string[];
  verifiedSheets: string[];
  perTableComparison: Record<
    string,
    {
      expectedRows: number;
      exportedRows: number;
      reParsedRows: number;
      matched: boolean;
      financialTotals: Record<string, number>;
    }
  >;
  errors: string[];
}

export interface BackupSummary {
  id: string;
  backupCode: string;
  resetType: ResetOperationType;
  fileName: string;
  fileSizeBytes: number;
  checksumSha256: string;
  status: 'PENDING' | 'VERIFIED' | 'FAILED';
  totalRecords: number;
  recordCounts: Record<string, number>;
  totals: Record<string, Record<string, number>>;
  verification: BackupVerificationResult | null;
  isProtectedLastBackup: boolean;
  createdById: string;
  createdByEmail: string | null;
  createdAt: string;
}

export interface ResetPreviewPayload {
  resetType: ResetOperationType;
  definition: Omit<ResetOperationDefinition, 'steps'> & {
    stepSummary: Array<{
      stepKey: string;
      table: string;
      action: ResetStepAction;
      description: string;
      filterDescription?: string;
      dependsOn: string[];
    }>;
  };
  generatedAt: string;
  affectedTableCounts: Array<{
    table: string;
    action: ResetStepAction;
    estimatedRecords: number;
    filterDescription?: string;
    financialTotals?: Record<string, number>;
  }>;
  totalEstimatedDeletions: number;
  totalEstimatedZeroUpdates: number;
  preservedTableCounts: Array<{
    table: string;
    category: string;
    recordCount: number;
    protectionNote: string;
  }>;
  totalPreservedRecords: number;
  storageObjects: Array<
    StorageObjectImpact & {
      estimatedObjectCount: number;
    }
  >;
  latestVerifiedBackup: BackupSummary | null;
  activeLock: ResetLockStatus;
  canExecute: boolean;
  blockingReasons: string[];
}

export interface ResetLockStatus {
  isLocked: boolean;
  resetId: string | null;
  resetType: string | null;
  lockedById: string | null;
  lockedAt: string | null;
  expiresAt: string | null;
}

export interface ResetProgressState {
  completedSteps: string[];
  currentStep: string | null;
  batchSize: number;
  deletedSoFar: Record<string, number>;
  updatedSoFar: Record<string, number>;
  resumedCount: number;
  lastCheckpointAt: string;
}

export interface PostResetVerificationResult {
  passed: boolean;
  verifiedAt: string;
  remainingAffectedCounts: Record<string, number>;
  zeroStockVerified?: {
    productsWithNonZeroStock: number;
    partsWithNonZeroStock: number;
  };
  protectedDataIntegrity: Record<
    string,
    {
      beforeCount: number;
      afterCount: number;
      intact: boolean;
    }
  >;
  failures: string[];
}

export interface ResetExecutionReport {
  id: string;
  resetCode: string;
  idempotencyKey: string;
  resetType: ResetOperationType;
  adminId: string;
  adminEmail: string | null;
  adminRole: string | null;
  backupId: string | null;
  backupReference: string | null;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'PARTIAL';
  affectedTables: string[];
  deletedCounts: Record<string, number>;
  preservedCounts: Record<string, number>;
  progressState: ResetProgressState | null;
  verification: PostResetVerificationResult | null;
  errorDetails: string | null;
  startedAt: string;
  completedAt: string | null;
  createdAt: string;
}

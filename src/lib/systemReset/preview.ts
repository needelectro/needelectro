import { prisma as defaultPrisma } from '@/lib/prisma';
import { PROTECTED_DATA_MANIFEST, RESET_OPERATIONS } from './dependencyMap';
import { getLatestVerifiedBackup } from './backup';
import { getActiveResetLock } from './lock';
import { countStepRecords } from './queryHelpers';
import { ResetOperationType, ResetPreviewPayload } from './types';

export async function buildResetPreview(
  resetType: ResetOperationType,
  db: any = defaultPrisma
): Promise<ResetPreviewPayload> {
  const def = RESET_OPERATIONS[resetType];
  if (!def) {
    throw new Error(`Unsupported reset operation type: ${resetType}`);
  }

  // 1. Compute live affected counts per step
  const affectedTableCounts: ResetPreviewPayload['affectedTableCounts'] = [];
  let totalEstimatedDeletions = 0;
  let totalEstimatedZeroUpdates = 0;

  for (const step of def.steps) {
    const count = await countStepRecords(db, step);
    if (step.action === 'DELETE_ROWS') {
      totalEstimatedDeletions += count;
    } else if (step.action === 'ZERO_STOCK' || step.action === 'ZERO_BALANCES') {
      totalEstimatedZeroUpdates += count;
    }
    affectedTableCounts.push({
      table: step.table,
      action: step.action,
      estimatedRecords: count,
      filterDescription: step.filterDescription,
    });
  }

  // 2. Compute live preserved record counts across all protected tables
  const preservedTableCounts = await Promise.all(
    PROTECTED_DATA_MANIFEST.map(async (item) => {
      const delegate = db[item.prismaModel];
      const recordCount = delegate ? await delegate.count() : 0;
      return {
        table: item.table,
        category: item.category,
        recordCount,
        protectionNote: item.protectionNote,
      };
    })
  );

  const totalPreservedRecords = preservedTableCounts.reduce(
    (sum, item) => sum + item.recordCount,
    0
  );

  // 3. Estimate related storage object references
  const storageObjects = await Promise.all(
    def.storageImpacts.map(async (impact) => {
      let estimatedObjectCount = 0;
      try {
        if (impact.source.startsWith('Product.images')) {
          estimatedObjectCount = await db.product.count({
            where: { images: { not: '' } },
          });
        } else if (impact.source.startsWith('Booking.mediaUrls')) {
          estimatedObjectCount = await db.booking.count({
            where: {
              OR: [
                { mediaUrls: { not: null } },
                { beforePhotos: { not: null } },
                { afterPhotos: { not: null } },
              ],
            },
          });
        } else if (impact.source.startsWith('TechnicianProfile')) {
          estimatedObjectCount = await db.technicianProfile.count({
            where: {
              OR: [
                { profilePhotoUrl: { not: null } },
                { nidCardUrl: { not: null } },
              ],
            },
          });
        }
      } catch {
        estimatedObjectCount = 0;
      }
      return {
        ...impact,
        estimatedObjectCount,
      };
    })
  );

  // 4. Check latest verified backup and active concurrency lock
  const [latestVerifiedBackup, activeLock] = await Promise.all([
    getLatestVerifiedBackup(resetType, db),
    getActiveResetLock(db),
  ]);

  const blockingReasons: string[] = [];
  if (!latestVerifiedBackup) {
    blockingReasons.push(
      'No verified Excel (.xlsx) backup exists for this reset operation. Generate and verify a backup first.'
    );
  }
  if (activeLock.isLocked) {
    blockingReasons.push(
      `Another system reset (${activeLock.resetType}) is currently locked and in progress.`
    );
  }

  const { steps, ...defRest } = def;

  return {
    resetType,
    definition: {
      ...defRest,
      stepSummary: steps.map((s) => ({
        stepKey: s.stepKey,
        table: s.table,
        action: s.action,
        description: s.description,
        filterDescription: s.filterDescription,
        dependsOn: s.dependsOn,
      })),
    },
    generatedAt: new Date().toISOString(),
    affectedTableCounts,
    totalEstimatedDeletions,
    totalEstimatedZeroUpdates,
    preservedTableCounts,
    totalPreservedRecords,
    storageObjects,
    latestVerifiedBackup,
    activeLock,
    canExecute: blockingReasons.length === 0,
    blockingReasons,
  };
}

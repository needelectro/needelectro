'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { fastFetch } from '@/lib/fastFetch';

export interface ErpBranch {
  id: string;
  name: string;
  slug?: string;
  district?: string;
  upazila?: string;
  isHeadquarters?: boolean;
}

const FALLBACK_BRANCHES: ErpBranch[] = [
  { id: 'all', name: 'All Branches (Consolidated)', isHeadquarters: false },
  { id: 'hq-moulvibazar', name: 'Moulvibazar Headquarters', district: 'Moulvibazar', isHeadquarters: true },
];

interface BranchContextValue {
  branches: ErpBranch[];
  selectedBranchId: string;
  selectedBranchName: string;
  selectedBranch: ErpBranch;
  setSelectedBranchId: (id: string) => void;
  setSelectedBranchByName: (name: string) => void;
  loading: boolean;
}

const STORAGE_KEY = 'ne_erp_selected_branch_v1';

const BranchContext = createContext<BranchContextValue>({
  branches: FALLBACK_BRANCHES,
  selectedBranchId: 'all',
  selectedBranchName: 'All Branches (Consolidated)',
  selectedBranch: FALLBACK_BRANCHES[0],
  setSelectedBranchId: () => {},
  setSelectedBranchByName: () => {},
  loading: false,
});

export function BranchProvider({ children }: { children: React.ReactNode }) {
  const [branches, setBranches] = useState<ErpBranch[]>(FALLBACK_BRANCHES);
  const [selectedBranchId, setSelectedBranchIdState] = useState<string>('all');
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) setSelectedBranchIdState(saved);
      } catch {}
    }

    let active = true;
    const loadBranches = async () => {
      setLoading(true);
      try {
        const data = await fastFetch<{ success?: boolean; branches?: ErpBranch[] }>('/api/v1/branches', {
          ttlMs: 300000, // 5 min cache
          timeoutMs: 6000,
        });
        if (active && data?.branches && Array.isArray(data.branches) && data.branches.length > 0) {
          const allOption: ErpBranch = {
            id: 'all',
            name: 'All Branches (Consolidated)',
            isHeadquarters: false,
          };
          const merged = [allOption, ...data.branches];
          setBranches(merged);

          setSelectedBranchIdState((current) => {
            if (merged.some((b) => b.id === current)) return current;
            return 'all';
          });
        }
      } catch {
        // Keep fallback silently
      } finally {
        if (active) setLoading(false);
      }
    };

    loadBranches();
    return () => {
      active = false;
    };
  }, []);

  const setSelectedBranchId = useCallback((id: string) => {
    setSelectedBranchIdState(id);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, id);
      } catch {}
    }
  }, []);

  const setSelectedBranchByName = useCallback(
    (name: string) => {
      const found = branches.find((b) => b.name === name);
      if (found) {
        setSelectedBranchId(found.id);
      }
    },
    [branches, setSelectedBranchId]
  );

  const selectedBranch = branches.find((b) => b.id === selectedBranchId) || branches[0];

  return (
    <BranchContext.Provider
      value={{
        branches,
        selectedBranchId: selectedBranch.id,
        selectedBranchName: selectedBranch.name,
        selectedBranch,
        setSelectedBranchId,
        setSelectedBranchByName,
        loading,
      }}
    >
      {children}
    </BranchContext.Provider>
  );
}

export function useBranch() {
  return useContext(BranchContext);
}

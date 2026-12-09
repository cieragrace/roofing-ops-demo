"use client";

// The demo's in-session actions. State lives in the in-browser SQLite database
// (see src/lib/db); these actions run real SQL against it and every
// `useQuery` refreshes. Nothing is persisted: a refresh gives a fresh demo.

import { useMemo } from "react";
import type { Database } from "sql.js";
import type { DocType, PermissionId, RoleId } from "@/data/types";
import { useDemoDb } from "@/lib/db/DemoDbProvider";
import {
  logInventoryMove,
  markDocumentReceived,
  markInvoicePaid,
  receiveMaterialOrder,
  recordCount,
  saveMaterialOrder,
  togglePermission,
  type CountResult,
  type MaterialOrderDraft,
  type MoveInput,
  type ReceiveResult,
} from "@/lib/db/queries";

export interface DemoStore {
  /** UPDATE invoices SET status = 'paid', paid_date = <demo today>. No-op if already paid. */
  markInvoicePaid: (id: string) => void;
  /** INSERT (or renew by UPDATE) the contractor's document of this type, received today; expires in a year (W-9: never). */
  markDocumentReceived: (contractorId: string, docType: DocType) => void;
  /** INSERT or DELETE one role_permissions row. */
  togglePermission: (role: RoleId, permission: PermissionId) => void;
  /** INSERT one draft material order with its lines. Returns the new order id. */
  saveMaterialOrder: (draft: MaterialOrderDraft) => string;
  /** INSERT a pull or return with its lines; stock updates through a trigger. Returns the move id. Throws if a pull exceeds stock. */
  logInventoryMove: (input: MoveInput) => string;
  /** INSERT an `adjustment` move for a counted quantity. Throws when the count matches stock. */
  recordCount: (input: { itemId: string; counted: number; note?: string }) => CountResult;
  /** Mark an order delivered and INSERT a `receive` move for its stocked lines. Idempotent. */
  receiveMaterialOrder: (orderId: string) => ReceiveResult;
}

export function useDemoStore(): DemoStore {
  const { write } = useDemoDb();
  return useMemo(() => {
    /** Runs a write and hands back what it returned. Errors propagate to the caller. */
    const writeResult = <T,>(fn: (db: Database) => T): T => {
      let result: T | undefined;
      write((db) => {
        result = fn(db);
      });
      return result as T;
    };
    return {
      markInvoicePaid: (id) => write((db) => markInvoicePaid(db, id)),
      markDocumentReceived: (contractorId, docType) => write((db) => markDocumentReceived(db, contractorId, docType)),
      togglePermission: (role, permission) => write((db) => togglePermission(db, role, permission)),
      saveMaterialOrder: (draft) => {
        let id = "";
        write((db) => {
          id = saveMaterialOrder(db, draft);
        });
        return id;
      },
      logInventoryMove: (input) => writeResult((db) => logInventoryMove(db, input)),
      recordCount: (input) => writeResult((db) => recordCount(db, input)),
      receiveMaterialOrder: (orderId) => writeResult((db) => receiveMaterialOrder(db, orderId)),
    };
  }, [write]);
}

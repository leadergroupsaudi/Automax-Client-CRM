import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { useEoTransitions, platformKeys } from "../../hooks/useEoRecords";
import { PlatformTransitionModal } from "./PlatformTransitionModal";
import { PlatformFieldValue } from "./PlatformFieldValue";
import type {
  PlatformFieldDefinition,
  PlatformRecord,
} from "../../types/platformRecord";

export const EO_ASSIGNMENT_TYPE_KEY = "platform_assignment";

interface PlatformAssignmentReceiptProps {
  assignment: PlatformRecord;
  receiptDate: unknown;
  dateField?: PlatformFieldDefinition;
}

export const PlatformAssignmentReceiptStatus: React.FC<
  PlatformAssignmentReceiptProps
> = ({ receiptDate, dateField, assignment }) => {
  const { t } = useTranslation();
  if (receiptDate === null || receiptDate === undefined || receiptDate === "") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-900/20 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-300">
        {t("platform.detail.receiptPending", "⚠ Pending Receipt")}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-900/20 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
      {t("platform.detail.receiptReceived", "✓ Received")}{" "}
      {dateField ? (
        <PlatformFieldValue
          field={dateField}
          value={receiptDate}
          compact
          recordId={assignment.id}
        />
      ) : (
        String(receiptDate)
      )}
    </span>
  );
};

interface PlatformConfirmReceiptButtonProps {
  assignment: PlatformRecord;
  recordName: string;
  fields: PlatformFieldDefinition[];
}

export const PlatformConfirmReceiptButton: React.FC<
  PlatformConfirmReceiptButtonProps
> = ({ assignment, recordName, fields }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const transitionsQuery = useEoTransitions(open ? assignment.id : "");

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
      >
        {t("platform.detail.confirmReceipt", "Confirm receipt")}
      </button>
      {open && (
        <PlatformTransitionModal
          recordId={assignment.id}
          recordName={recordName}
          transitions={transitionsQuery.data?.data ?? []}
          transitionsQuery={transitionsQuery}
          fields={fields}
          isOpen={open}
          onClose={() => {
            setOpen(false);
            void queryClient.invalidateQueries({ queryKey: platformKeys.all });
          }}
        />
      )}
    </>
  );
};

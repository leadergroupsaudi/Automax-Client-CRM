import React from "react";
import { CornerDownRight } from "lucide-react";
import { useEoChildren } from "../../hooks/useEoRecords";
import { useLocalizedField } from "../../hooks/useLocalizedField";
import type { PlatformRecordType } from "../../types/platformRecord";

interface Props {
  recordId: string;
  childType: PlatformRecordType;
  active: boolean;
  onClick: () => void;
}

/**
 * A tab for one child type. Styled apart from the record's own tabs (the
 * brand navy, inside a tinted group, with a child icon) so it reads as
 * "records under this one", and badged with the server's own total.
 */
export const PlatformChildTabButton: React.FC<Props> = ({
  recordId,
  childType,
  active,
  onClick,
}) => {
  const localize = useLocalizedField();
  const total = useEoChildren(recordId, 1, childType.id).data?.total_items;
  const name =
    localize(childType as unknown as Record<string, unknown>, "name") ||
    childType.name;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-child-type={childType.key}
      className={`inline-flex items-center gap-1.5 px-3 my-0.5 mx-0.5 rounded-md text-sm font-medium transition-colors ${
        active
          ? "bg-[hsl(var(--sidebar-background))] text-white shadow-sm"
          : "text-[hsl(var(--sidebar-background))] dark:text-white/80 hover:bg-[hsl(var(--sidebar-background))]/10 dark:hover:bg-white/10"
      }`}
    >
      <CornerDownRight
        className="w-3.5 h-3.5 rtl:-scale-x-100"
        aria-hidden="true"
      />
      {name}
      {typeof total === "number" && total > 0 && (
        <span
          className={`inline-flex items-center px-1.5 rounded-full text-xs tabular-nums ${
            active
              ? "bg-white/25"
              : "bg-[hsl(var(--sidebar-background))]/10 dark:bg-white/10"
          }`}
        >
          {total}
        </span>
      )}
    </button>
  );
};

export default PlatformChildTabButton;

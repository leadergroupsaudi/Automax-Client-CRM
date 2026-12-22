export interface PlatformPlanStageRow {
  stage: string;
  weeks: string;
  body: string;
  output: string;
}

export const emptyStageRow = (): PlatformPlanStageRow => ({
  stage: "",
  weeks: "",
  body: "",
  output: "",
});

export function isStageRowEmpty(row: PlatformPlanStageRow): boolean {
  return (
    !row.stage.trim() && !row.weeks.trim() && !row.body && !row.output.trim()
  );
}

export function isStageRowComplete(row: PlatformPlanStageRow): boolean {
  const weeks = Number(row.weeks);
  return (
    !!row.stage.trim() &&
    !!row.body &&
    !!row.output.trim() &&
    row.weeks.trim() !== "" &&
    Number.isFinite(weeks) &&
    weeks > 0
  );
}

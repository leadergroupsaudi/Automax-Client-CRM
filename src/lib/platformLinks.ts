import type {
  PlatformLinkType,
  PlatformLinkTypeRequest,
} from "../types/platformRecord";

/** The literal a link type's endpoint list uses for "a record of any type". */
export const EO_ANY_TYPE = "any";

export interface PlatformLinkEndpoints {
  /** True when the list permits every type. */
  any: boolean;
  /** The named type ids (never contains "any"). */
  ids: string[];
}

/**
 * One reader for a link type's source/target list, mirroring
 * services.platformTypeAllowed: the bare string "any", an array that may contain
 * "any", or nothing — and nothing permits nothing.
 */
export function platformLinkEndpoints(raw: unknown): PlatformLinkEndpoints {
  if (typeof raw === "string") {
    return raw === EO_ANY_TYPE
      ? { any: true, ids: [] }
      : { any: false, ids: raw ? [raw] : [] };
  }
  if (!Array.isArray(raw)) return { any: false, ids: [] };
  const strings = raw.filter((x): x is string => typeof x === "string");
  return {
    any: strings.includes(EO_ANY_TYPE),
    ids: strings.filter((x) => x !== EO_ANY_TYPE),
  };
}

/** Whether a type is on one end of the link type (an "any" end counts). */
export function platformLinkTouchesType(
  lt: PlatformLinkType,
  typeId: string,
): boolean {
  return [lt.source_type_ids, lt.target_type_ids].some((raw) => {
    const e = platformLinkEndpoints(raw);
    return e.any || e.ids.includes(typeId);
  });
}

export function emptyEoLinkTypeRequest(
  typeId: string,
): PlatformLinkTypeRequest {
  return {
    key: "",
    label: "",
    label_ar: "",
    source_type_ids: [typeId],
    target_type_ids: [],
    cardinality: "one",
    derive_deadline_from_parent: false,
    deadline_offset_days: 0,
    blocks_parent_closure: false,
    blocks_parent_transition_key: "",
    cascade_sensitivity: false,
  };
}

export function platformLinkTypeRequestFrom(
  lt: PlatformLinkType,
): PlatformLinkTypeRequest {
  const list = (raw: unknown): string[] => {
    const e = platformLinkEndpoints(raw);
    return e.any ? [EO_ANY_TYPE, ...e.ids] : e.ids;
  };
  return {
    key: lt.key,
    label: lt.label,
    label_ar: lt.label_ar ?? "",
    source_type_ids: list(lt.source_type_ids),
    target_type_ids: list(lt.target_type_ids),
    cardinality: lt.cardinality || "one",
    derive_deadline_from_parent: !!lt.derive_deadline_from_parent,
    deadline_offset_days: lt.deadline_offset_days ?? 0,
    blocks_parent_closure: !!lt.blocks_parent_closure,
    blocks_parent_transition_key: lt.blocks_parent_transition_key ?? "",
    cascade_sensitivity: !!lt.cascade_sensitivity,
  };
}

/** One way a record may take a new child: the link type, and the type it creates. */
export interface PlatformChildLinkOption {
  /**
   * The link type a NEW child is filed under. Where several link types reach
   * the same child type, this is the most specific of them.
   */
  linkType: PlatformLinkType;
  /** The child record type this link type creates. Never "any". */
  childTypeId: string;
  /**
   * True when ANY link type reaching this child type blocks the parent's
   * closure — not only the one chosen above. Merging the group must not
   * quietly drop that warning.
   */
  blocksParentClosure: boolean;
}

/**
 * The link types under which a record of `parentTypeId` may take a NEW child.
 *
 * DIRECTION IS THE WHOLE POINT, and it is not symmetric the way
 * `platformLinkTouchesType` is. A parent link type reads one way only:
 * `target_type_ids` names the PARENT types it accepts, `source_type_ids` names
 * the single CHILD type it creates. `platform_execution_plan_parent` has
 * source=[execution_plan], target=[directive] — offered on a Directive, never
 * on an Execution Plan. Asking `platformLinkTouchesType` here would offer every link
 * type on both of its ends and invite creates the server then refuses.
 *
 * An "any" TARGET is the universal parent — `platform_task_parent` hangs a Task off
 * anything — so it is offered on every record. An "any" SOURCE is skipped: the
 * create form must know which type it is building and "any" names none. A
 * source list with several ids is skipped for the same reason; nothing in the
 * pilot has one, and guessing which of them the user meant is not this
 * function's call to make.
 *
 * ONE ENTRY PER CHILD TYPE. Several link types can reach the same child: a
 * Call log hangs off a Lead through `crm_call_on`, which accepts any of four
 * parents, and again through `crm_f_call_log_lead`, the Call log's own `lead`
 * field. Both list the same records — children are read by child TYPE — so
 * two entries are the same tab twice, under the same name. They are merged.
 */
export function platformChildLinkOptions(
  linkTypes: PlatformLinkType[] | undefined,
  parentTypeId: string | undefined,
): PlatformChildLinkOption[] {
  if (!linkTypes || !parentTypeId) return [];
  // How narrowly a link type names its parent. A link that takes this parent
  // and nothing else files a new child into that parent's own field; one that
  // takes any of several parents files it under none in particular. Fewer
  // accepted parents wins, and an "any" target is the loosest there is.
  const breadth = (lt: PlatformLinkType): number => {
    const target = platformLinkEndpoints(lt.target_type_ids);
    return target.any ? Number.MAX_SAFE_INTEGER : target.ids.length;
  };
  // Insertion order is the tab order, so a merged entry keeps the position
  // its first link type had.
  const byChildType = new Map<string, PlatformChildLinkOption>();
  for (const lt of linkTypes) {
    const target = platformLinkEndpoints(lt.target_type_ids);
    if (!target.any && !target.ids.includes(parentTypeId)) continue;
    const source = platformLinkEndpoints(lt.source_type_ids);
    if (source.ids.length !== 1) continue;
    const childTypeId = source.ids[0];
    const blocks = !!lt.blocks_parent_closure;
    const held = byChildType.get(childTypeId);
    if (!held) {
      byChildType.set(childTypeId, {
        linkType: lt,
        childTypeId,
        blocksParentClosure: blocks,
      });
      continue;
    }
    held.blocksParentClosure = held.blocksParentClosure || blocks;
    if (breadth(lt) < breadth(held.linkType)) held.linkType = lt;
  }
  return [...byChildType.values()];
}

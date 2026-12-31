interface Ordered {
  id: number;
  sort_order: number;
}

/** The list with each position set to where the badge shows, from 1. */
export function numbered<T extends Ordered>(list: T[]): T[] {
  return list.map((badge, index) => ({ ...badge, sort_order: index + 1 }));
}

/**
 * The list after an order save failed: the order from before the drag, with
 * everything else as it is now.
 *
 * Add and delete stay usable while the order saves. Putting the old list back
 * whole would bring back a badge that was deleted in that time, and lose one
 * that was added.
 */
export function afterOrderFailed<T extends Ordered>(current: T[], previous: T[]): T[] {
  const before = new Map(previous.map((badge, index) => [badge.id, index]));
  const place = (badge: T, index: number) => before.get(badge.id) ?? previous.length + index;
  return numbered(
    current
      .map((badge, index) => ({ badge, at: place(badge, index) }))
      .sort((a, b) => a.at - b.at)
      .map(({ badge }) => badge)
  );
}

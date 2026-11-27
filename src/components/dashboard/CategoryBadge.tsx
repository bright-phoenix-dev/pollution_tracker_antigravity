import type { AqiCategoryInfo } from '../../logic/index.js';
import { AccessibleIcon } from '../common/index.js';

interface CategoryBadgeProps {
  category: AqiCategoryInfo;
}

/**
 * Accessible AQI category badge pairing a visual pattern, semantic icon,
 * category text, and numeric range — never relying on colour alone.
 */
export function CategoryBadge({ category }: CategoryBadgeProps) {
  return (
    <span
      className={`aqi-badge pattern-${category.pattern}`}
      style={{ borderColor: category.color }}
    >
      <AccessibleIcon name={category.icon} size={18} />
      <span>
        {category.label} ({category.range[0]}–{category.range[1]}
        {category.exceedsScale ? '+' : ''})
      </span>
    </span>
  );
}

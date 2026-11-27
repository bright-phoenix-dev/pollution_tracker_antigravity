import { NavLink } from 'react-router-dom';
import { AccessibleIcon, type IconName } from '../common/index.js';

interface TabItem {
  to: string;
  label: string;
  icon: IconName;
}

const TABS: readonly TabItem[] = [
  { to: '/today', label: 'Today', icon: 'wind' },
  { to: '/home', label: 'Home', icon: 'home' },
  { to: '/move', label: 'Move', icon: 'train' },
  { to: '/impact', label: 'Impact', icon: 'chart' },
  { to: '/plan', label: 'Plan', icon: 'sparkles' },
  { to: '/community', label: 'Community', icon: 'users' },
];

/**
 * Primary navigation bar across the 6 Clear Air dashboard views.
 * Uses accessible landmarks and clear active state without relying on colour alone.
 */
export function TabBar() {
  return (
    <nav className="tab-bar no-print" aria-label="Dashboard sections">
      <ul className="tab-list">
        {TABS.map((tab) => (
          <li key={tab.to} className="tab-item">
            <NavLink
              to={tab.to}
              className={({ isActive }) =>
                `tab-link ${isActive ? 'tab-link-active' : ''}`
              }
            >
              <AccessibleIcon name={tab.icon} size={16} />
              <span>{tab.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

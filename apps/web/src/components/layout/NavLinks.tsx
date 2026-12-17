import { NavLink } from 'react-router';
import { NAV_ITEMS } from './navItems';

interface NavLinksProps {
  onNavigate?: () => void;
}

// NavLink sets aria-current="page" on the active link, which the CSS and screen readers use.
export function NavLinks({ onNavigate }: NavLinksProps) {
  return (
    <ul className="nav-list">
      {NAV_ITEMS.map((item) => (
        <li key={item.to}>
          <NavLink className="nav-link" to={item.to} end={item.end} {...(onNavigate ? { onClick: onNavigate } : {})}>
            {item.label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

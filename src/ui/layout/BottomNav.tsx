import { NavLink } from "react-router-dom";
import { Icon, type IconName } from "../primitives/Icon";

const items: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: "/", label: "Your tab", icon: "home", end: true },
  { to: "/friends", label: "Friends", icon: "users" },
  { to: "/activity", label: "Activity", icon: "activity" },
  { to: "/settings", label: "Settings", icon: "settings" }
];

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            ["bottom-nav__link", isActive ? "bottom-nav__link--active" : ""].join(" ")
          }
        >
          <Icon name={item.icon} size={21} />
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

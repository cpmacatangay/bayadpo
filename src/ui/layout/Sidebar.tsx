import { Link, NavLink } from "react-router-dom";
import { Wordmark } from "../primitives/BrandMark";
import { Icon, type IconName } from "../primitives/Icon";

type RailItem = {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
};

const primaryItems: RailItem[] = [
  { to: "/", label: "Your tab", icon: "home", end: true },
  { to: "/friends", label: "Friends", icon: "users" },
  { to: "/activity", label: "Activity", icon: "activity" }
];

const utilityItems: RailItem[] = [{ to: "/settings", label: "Settings", icon: "settings" }];

function RailLink({ item }: { item: RailItem }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) => ["rail__link", isActive ? "rail__link--active" : ""].join(" ")}
    >
      <Icon name={item.icon} size={19} />
      <span className="rail__label">{item.label}</span>
    </NavLink>
  );
}

export function Sidebar() {
  return (
    <aside className="rail">
      <Link className="rail__mark" to="/" aria-label="BayadPo, your tab">
        <Wordmark markSize={30} />
      </Link>

      <nav className="rail__nav" aria-label="Main navigation">
        {primaryItems.map((item) => (
          <RailLink key={item.to} item={item} />
        ))}
      </nav>

      <nav className="rail__nav rail__nav--bottom" aria-label="Account navigation">
        {utilityItems.map((item) => (
          <RailLink key={item.to} item={item} />
        ))}
      </nav>
    </aside>
  );
}

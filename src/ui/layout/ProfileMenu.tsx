import { Link, useNavigate } from "react-router-dom";
import { useSession } from "../../features/auth/useSession";
import { TILE_PALETTES } from "../people";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "../primitives/DropdownMenu";
import { Icon } from "../primitives/Icon";
import { PersonAvatar } from "../primitives/PersonAvatar";
import { useToast } from "../primitives/toastContext";

function displayNameFor(user: ReturnType<typeof useSession>["user"]) {
  if (!user) return "Your account";
  const metadataName = user.user_metadata?.display_name;
  if (typeof metadataName === "string" && metadataName.trim()) return metadataName.trim();
  return user.email?.split("@")[0] ?? "Your account";
}

export function ProfileMenu() {
  const { user, signOut } = useSession();
  const { toast } = useToast();
  const navigate = useNavigate();
  const name = displayNameFor(user);

  async function handleSignOut() {
    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch {
      toast("We couldn't sign you out. Check your connection and try again.");
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="profile-trigger" type="button" aria-label={`Account menu for ${name}`}>
          <PersonAvatar name={name} palette={TILE_PALETTES[0]} />
          <span className="profile-trigger__name">{name}</span>
          <Icon name="chevron-down" size={15} className="profile-trigger__chevron" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent label={`Signed in as ${name}`}>
        <DropdownMenuItem asChild className="menu__item">
          <Link to="/settings">
            <Icon name="settings" size={17} />
            Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="menu__separator" />
        <DropdownMenuItem
          className="menu__item menu__item--danger"
          onSelect={(event) => {
            event.preventDefault();
            void handleSignOut();
          }}
        >
          <Icon name="logout" size={17} />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

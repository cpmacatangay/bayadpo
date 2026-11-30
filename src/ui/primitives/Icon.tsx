import type { ReactNode, SVGProps } from "react";

export type IconName =
  | "activity"
  | "alert"
  | "arrow-left"
  | "arrow-right"
  | "check"
  | "chevron-down"
  | "chevron-right"
  | "close"
  | "eye"
  | "eye-off"
  | "home"
  | "lock"
  | "logout"
  | "mail"
  | "plus"
  | "refresh"
  | "settings"
  | "user"
  | "users"
  | "wifi-off";

const paths: Record<IconName, ReactNode> = {
  activity: <path d="M3 12h4l2.4-6 4.2 12 2.4-6h5" />,
  alert: (
    <>
      <path d="M12 4.2 21 20H3L12 4.2Z" />
      <path d="M12 9.5v4.5" />
      <path d="M12 17.2h.01" />
    </>
  ),
  "arrow-left": (
    <>
      <path d="M19 12H5" />
      <path d="m11 18-6-6 6-6" />
    </>
  ),
  "arrow-right": (
    <>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </>
  ),
  check: <path d="m5 12.5 4.2 4.2L19 7" />,
  "chevron-down": <path d="m6 9 6 6 6-6" />,
  "chevron-right": <path d="m9 6 6 6-6 6" />,
  close: (
    <>
      <path d="m6 6 12 12" />
      <path d="m18 6-12 12" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  "eye-off": (
    <>
      <path d="M3 3l18 18" />
      <path d="M10.6 6.2A10.9 10.9 0 0 1 12 6c6.1 0 9.5 6 9.5 6a17.7 17.7 0 0 1-3 3.7" />
      <path d="M6.2 7.3A17.5 17.5 0 0 0 2.5 12s3.4 6 9.5 6a10.8 10.8 0 0 0 4.2-.8" />
      <path d="M9.8 9.8a3 3 0 0 0 4.4 4.4" />
    </>
  ),
  home: (
    <>
      <path d="M4 10.4 12 4l8 6.4V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1v-9.6Z" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10" />
    </>
  ),
  logout: (
    <>
      <path d="M14.5 4H19a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4.5" />
      <path d="M10 8 6 12l4 4" />
      <path d="M6 12h10" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="m3.8 7 8.2 6 8.2-6" />
    </>
  ),
  plus: (
    <>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 0 0-14.7-4.4L3 9" />
      <path d="M3 4v5h5" />
      <path d="M4 13a8 8 0 0 0 14.7 4.4L21 15" />
      <path d="M21 20v-5h-5" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h4.5" />
      <path d="M13.5 7H20" />
      <circle cx="11" cy="7" r="2.2" />
      <path d="M4 17h6.5" />
      <path d="M15.5 17H20" />
      <circle cx="13" cy="17" r="2.2" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5.5 20v-1.2a5.8 5.8 0 0 1 5.8-5.8h1.4a5.8 5.8 0 0 1 5.8 5.8V20" />
    </>
  ),
  users: (
    <>
      <path d="M15.8 20v-1.3a4.4 4.4 0 0 0-4.4-4.4H8.6a4.4 4.4 0 0 0-4.4 4.4V20" />
      <circle cx="10" cy="7.2" r="3.2" />
      <path d="M17 4.5a3.7 3.7 0 0 1 0 7.2" />
      <path d="M20 20v-1.3a4.4 4.4 0 0 0-2.5-4" />
    </>
  ),
  "wifi-off": (
    <>
      <path d="M3 3l18 18" />
      <path d="M8.8 13.1a5.3 5.3 0 0 1 6.4 0" />
      <path d="M5.2 9.7a10.5 10.5 0 0 1 2.4-1.4" />
      <path d="M12 6c2.8 0 5.4 1 7.4 2.8" />
      <path d="M12 18.5h.01" />
    </>
  )
};

type IconProps = Omit<SVGProps<SVGSVGElement>, "name"> & {
  name: IconName;
  size?: number;
  strokeWidth?: number;
};

export function Icon({ name, size = 20, strokeWidth = 1.7, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {paths[name]}
    </svg>
  );
}

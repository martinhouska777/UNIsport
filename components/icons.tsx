import type { SVGProps } from "react";

/*
  Tiny inline-SVG icon set (no external icon dependency).
  Every icon draws with `currentColor`, so its color is whatever the parent
  text color is — which always comes from a theme variable (e.g. text-accent).
*/
type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Base({ size = 16, children, ...rest }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconSearch = (p: IconProps) => (
  <Base {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="M21 21l-4.3-4.3" />
  </Base>
);

export const IconClock = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Base>
);

// Filled star for ratings — use text-accent to make it gold.
export const IconStar = (p: IconProps) => (
  <Base {...p} fill="currentColor" stroke="none">
    <path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8L3.5 9.7l5.9-.9z" />
  </Base>
);

// "Floors" indicator (stacked stairs).
export const IconFloors = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 19h4v-4h4v-4h4V7h6" />
  </Base>
);

export const IconArrowLeft = (p: IconProps) => (
  <Base {...p}>
    <path d="M19 12H5" />
    <path d="M12 19l-7-7 7-7" />
  </Base>
);

export const IconArrowRight = (p: IconProps) => (
  <Base {...p}>
    <path d="M5 12h14" />
    <path d="M12 5l7 7-7 7" />
  </Base>
);

export const IconFlag = (p: IconProps) => (
  <Base {...p}>
    <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
  </Base>
);

/*
  A trophy that reads as a trophy at 18px: a proper cup with a rim, two
  handles, a stem and a plinth. The old one drew the base as a second little
  trapezoid under the stem, which at this size looked like a typo.
*/
export const IconTrophy = (p: IconProps) => (
  <Base {...p}>
    <path d="M7 4h10v5.5a5 5 0 0 1-10 0V4z" />
    <path d="M7 6.5H4.2V8a3.8 3.8 0 0 0 2.9 3.7M17 6.5h2.8V8a3.8 3.8 0 0 1-2.9 3.7" />
    <path d="M12 14.5V17" />
    <path d="M8.5 20h7" />
    <path d="M10 20v-1.5a2 2 0 0 1 4 0V20" />
  </Base>
);

/* Leaderboards (Varsity Profile): a podium, 2 1 3. */
export const IconPodium = (p: IconProps) => (
  <Base {...p}>
    <path d="M9 20V8h6v12" />
    <path d="M3 20v-7h6M15 20v-5h6v5" />
    <path d="M2.5 20h19" />
  </Base>
);

export const IconBulb = (p: IconProps) => (
  <Base {...p}>
    <path d="M9 18h6M10 21h4" />
    <path d="M8 14a5 5 0 1 1 8 0c-.7.9-1 1.6-1 3H9c0-1.4-.3-2.1-1-3z" />
  </Base>
);

export const IconCheckCircle = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M8.5 12.5l2.5 2.5 4.5-5" />
  </Base>
);

export const IconChevronRight = (p: IconProps) => (
  <Base {...p}>
    <path d="M9 6l6 6-6 6" />
  </Base>
);

export const IconChevronLeft = (p: IconProps) => (
  <Base {...p}>
    <path d="M15 6l-6 6 6 6" />
  </Base>
);

export const IconAnchor = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="5" r="2.5" />
    <path d="M12 7.5V21" />
    <path d="M8 11h8" />
    <path d="M5 13a7 7 0 0 0 14 0" />
  </Base>
);

export const IconGlobe = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18" />
    <path d="M12 3c3 3 3 15 0 18-3-3-3-15 0-18z" />
  </Base>
);

export const IconCopy = (p: IconProps) => (
  <Base {...p}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V5a2 2 0 0 1 2-2h8" />
  </Base>
);

export const IconSend = (p: IconProps) => (
  <Base {...p}>
    <path d="M22 2L11 13" />
    <path d="M22 2l-7 20-4-9-9-4 20-7z" />
  </Base>
);

export const IconClipboard = (p: IconProps) => (
  <Base {...p}>
    <rect x="6" y="4" width="12" height="17" rx="2" />
    <rect x="9" y="2.5" width="6" height="3" rx="1" />
    <path d="M9 11h6M9 15h4" />
  </Base>
);

export const IconInfo = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5" />
    <path d="M12 8h.01" />
  </Base>
);

export const IconHeart = ({ filled, ...p }: IconProps & { filled?: boolean }) => (
  <Base {...p} fill={filled ? "currentColor" : "none"}>
    <path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9z" />
  </Base>
);

export const IconMapPin = (p: IconProps) => (
  <Base {...p}>
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
    <circle cx="12" cy="10" r="2.5" />
  </Base>
);

export const IconBarbell = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12" />
  </Base>
);

/* A runner: head, the arm swinging forward, the body over a driving front leg,
   and the back leg trailing. The old one was a single zig-zag line. */
export const IconRun = (p: IconProps) => (
  <Base {...p}>
    <circle cx="16.4" cy="4.4" r="1.8" />
    <path d="M8.4 12.6V9.4l4.9-1.3 2.8 3 2.9 1" />
    <path d="M15.3 21v-4.2l-4-2.9 1-5.8" />
    <path d="M4.6 17.3 9 18.1l1-1.7" />
  </Base>
);

export const IconSwimming = (p: IconProps) => (
  <Base {...p}>
    <circle cx="8" cy="8" r="1.6" />
    <path d="M5 13l4-2 4 3 3-2" />
    <path d="M3 19c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0" />
  </Base>
);

export const IconBasketball = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3v18M5.6 5.6c3 3 9.8 3 12.8 0M5.6 18.4c3-3 9.8-3 12.8 0" />
  </Base>
);

// Two arrows passing each other — a seat race swap.
export const IconSwap = (p: IconProps) => (
  <Base {...p}>
    <path d="M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7" />
  </Base>
);

export const IconPlus = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 5v14M5 12h14" />
  </Base>
);

// Pulse / heart-rate line — used for the "Cardio" activity.
export const IconActivity = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 12h3l2 6 4-13 2 7h7" />
  </Base>
);

export const IconUser = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20a8 8 0 0 1 16 0" />
  </Base>
);

/* THE SQUAD — two people, the same drawing the Varsity tab bar uses for Team,
   so the roster wears one mark wherever it is reached from. */
export const IconSquad = (p: IconProps) => (
  <Base {...p}>
    <circle cx="9" cy="8" r="3" />
    <path d="M3 19a6 6 0 0 1 12 0" />
    <path d="M16 6a3 3 0 0 1 0 6M21 19a6 6 0 0 0-5-5.9" />
  </Base>
);

export const IconPencil = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 20h4L18 10l-4-4L4 16z" />
    <path d="M13.5 6.5l4 4" />
  </Base>
);

/*
  A real cog. It started life as a small circle with straight rays, which is the
  same drawing as IconSun — so the profile header showed what looked like two
  sun buttons side by side. A toothed outline is unmistakably "settings".

  The teeth are now COMPUTED rather than drawn by hand: six of them on a 9.2
  circle, one every 60°, with the roots on a 6.6 circle. The hand-drawn version
  had teeth that were unevenly sized and out of step with each other, which at
  16px read as a lopsided blob rather than a cog.
*/
export const IconSettings = (p: IconProps) => (
  <Base {...p}>
    <path d="M9.62 3.11A9.2 9.2 0 0 1 14.38 3.11L13.93 5.69A6.6 6.6 0 0 1 16.5 7.17L18.51 5.49A9.2 9.2 0 0 1 20.89 9.62L18.43 10.52A6.6 6.6 0 0 1 18.43 13.48L20.89 14.38A9.2 9.2 0 0 1 18.51 18.51L16.5 16.83A6.6 6.6 0 0 1 13.93 18.31L14.38 20.89A9.2 9.2 0 0 1 9.62 20.89L10.07 18.31A6.6 6.6 0 0 1 7.5 16.83L5.49 18.51A9.2 9.2 0 0 1 3.11 14.38L5.57 13.48A6.6 6.6 0 0 1 5.57 10.52L3.11 9.62A9.2 9.2 0 0 1 5.49 5.49L7.5 7.17A6.6 6.6 0 0 1 10.07 5.69Z" />
    <circle cx="12" cy="12" r="3" />
  </Base>
);

// Three sliders. Reads as "narrow this list" in a way a funnel doesn't at 15px.
export const IconSliders = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h10M18 18h2" />
    <circle cx="16" cy="6" r="2" />
    <circle cx="10" cy="12" r="2" />
    <circle cx="16" cy="18" r="2" />
  </Base>
);

/* A painter's palette — Settings → Design. */
export const IconPalette = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.8 0-.5-.2-.9-.5-1.3-.3-.3-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.4 17 3 12 3z" />
    <circle cx="7.5" cy="11.5" r="1" />
    <circle cx="10" cy="7.5" r="1" />
    <circle cx="14.5" cy="7.5" r="1" />
  </Base>
);

/* A ruler — Settings → Units. */
export const IconRuler = (p: IconProps) => (
  <Base {...p}>
    <rect x="2.5" y="8" width="19" height="8" rx="1.5" />
    <path d="M6.5 8v3M10 8v4.5M13.5 8v3M17 8v4.5" />
  </Base>
);

export const IconBell = (p: IconProps) => (
  <Base {...p}>
    <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6z" />
    <path d="M10 19a2 2 0 0 0 4 0" />
  </Base>
);

export const IconMessage = (p: IconProps) => (
  <Base {...p}>
    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 21 12z" />
  </Base>
);

export const IconCalendar = (p: IconProps) => (
  <Base {...p}>
    <rect x="3.5" y="5" width="17" height="16" rx="2" />
    <path d="M3.5 9.5h17M8 3v4M16 3v4" />
  </Base>
);

/* The Apple mark, for "Apple Calendar". Filled, not stroked like the rest. */
export const IconApple = ({ size = 16, ...rest }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...rest}>
    <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
  </svg>
);

// The AI mark: a four-point sparkle, filled.
export const IconSparkle = (p: IconProps) => (
  <Base {...p} fill="currentColor" stroke="none">
    <path d="M12 2.5c.6 4.6 2.9 6.9 7.5 7.5-4.6.6-6.9 2.9-7.5 7.5-.6-4.6-2.9-6.9-7.5-7.5 4.6-.6 6.9-2.9 7.5-7.5z" />
    <path d="M19 15.5c.3 2 1.2 2.9 3 3.2-1.8.3-2.7 1.2-3 3.2-.3-2-1.2-2.9-3-3.2 1.8-.3 2.7-1.2 3-3.2z" />
  </Base>
);

// A picture: frame, sun, hill.
export const IconImage = (p: IconProps) => (
  <Base {...p}>
    <rect x="3" y="4.5" width="18" height="15" rx="2" />
    <circle cx="8.5" cy="9.5" r="1.6" />
    <path d="M21 16l-5-5-8.5 8.5" />
  </Base>
);

export const IconCamera = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 9a2 2 0 0 1 2-2h2l1.5-2h7L17 7h2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <circle cx="12" cy="13" r="3.2" />
  </Base>
);

export const IconChevronDown = (p: IconProps) => (
  <Base {...p}>
    <path d="M6 9l6 6 6-6" />
  </Base>
);

export const IconChevronUp = (p: IconProps) => (
  <Base {...p}>
    <path d="M6 15l6-6 6 6" />
  </Base>
);

export const IconX = (p: IconProps) => (
  <Base {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Base>
);

export const IconCheck = (p: IconProps) => (
  <Base {...p}>
    <path d="M5 12l5 5 9-10" />
  </Base>
);

export const IconEye = (p: IconProps) => (
  <Base {...p}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
    <circle cx="12" cy="12" r="3" />
  </Base>
);

/* The same eye, struck through — "hidden from others". */
export const IconEyeOff = (p: IconProps) => (
  <Base {...p}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
    <circle cx="12" cy="12" r="3" />
    <path d="M4 4l16 16" />
  </Base>
);

export const IconDots = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="5" r="1" />
    <circle cx="12" cy="12" r="1" />
    <circle cx="12" cy="19" r="1" />
  </Base>
);

export const IconSun = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
  </Base>
);

export const IconMoon = (p: IconProps) => (
  <Base {...p}>
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </Base>
);

/* A circle with a slash: Blocked, as Instagram and WhatsApp draw it. */
export const IconBlock = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M6 6l12 12" />
  </Base>
);

export const IconTrash = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 7h16" />
    <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    <path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" />
    <path d="M10 11v6M14 11v6" />
  </Base>
);

export const IconRepeat = (p: IconProps) => (
  <Base {...p}>
    <path d="M17 2l4 4-4 4" />
    <path d="M3 11V9a4 4 0 0 1 4-4h14" />
    <path d="M7 22l-4-4 4-4" />
    <path d="M21 13v2a4 4 0 0 1-4 4H3" />
  </Base>
);

// Generic Harvard shield sigil (theme-colored), used as a fallback.
export const IconShield = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3l7 2v6c0 5-3.5 8-7 10-3.5-2-7-5-7-10V5z" />
    <path d="M12 3v20M5 11h14" />
  </Base>
);

// A padlock: a private channel (Messages → Community).
export const IconLock = (p: IconProps) => (
  <Base {...p}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
  </Base>
);

// A camcorder: the mark for footage of a crew, on the boat card and the video list.
export const IconVideo = (p: IconProps) => (
  <Base {...p}>
    <rect x="2.5" y="6" width="13" height="12" rx="2.5" />
    <path d="M15.5 10.5l5-3v9l-5-3z" />
  </Base>
);

export const IconPlay = (p: IconProps) => (
  <Base {...p}>
    <path d="M8 5.5l11 6.5-11 6.5z" />
  </Base>
);

// Four corners pushing outwards — "show me this bigger".
export const IconExpand = (p: IconProps) => (
  <Base {...p}>
    <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
  </Base>
);

/*
  A house's CREST — the shield, filled solid in its own colour.

  The outline sigil below is for a line of text, where a shape has to sit
  quietly beside words. This one is for the leaderboards, where twelve houses
  are ranked against each other and the colour IS the information: it replaces
  the plain coloured square a house used to get, so a house reads as a house
  rather than as a swatch. Both colours are DATA from lib/gyms.ts (rule 1's
  content exception), never theme tokens.
*/
export function HouseShield({
  primary,
  secondary,
  size = 28,
  boldEdge = false,
}: {
  primary: string;
  secondary: string;
  size?: number;
  /** The shield's own second-colour edge drawn thicker, for crests on
      coloured rows — the leaderboards (owner, 2026-09-27: not a black line,
      the edge it already had, stronger). */
  boldEdge?: boolean;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.2l8.4 2.4v6.6c0 5.6-4.2 9.1-8.4 11-4.2-1.9-8.4-5.4-8.4-11V4.6z"
        fill={primary}
        stroke={secondary}
        strokeWidth={boldEdge ? 2.4 : 1.3}
        strokeLinejoin="round"
      />
      {/* The quartering — the second colour, so a house with a dark shield is
          still telling you both of its colours. */}
      <path
        d="M12 3.6v18.2M4.4 11.6h15.2"
        stroke={secondary}
        strokeWidth={boldEdge ? 1.5 : 1.1}
        strokeOpacity={0.9}
        strokeLinecap="round"
      />
    </svg>
  );
}

// House sigil drawn in a house's TWO identity colors (passed as data, not theme).
export function HouseSigil({
  primary,
  secondary,
  size = 28,
}: {
  primary: string;
  secondary: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 3l7 2v6c0 5-3.5 8-7 10-3.5-2-7-5-7-10V5z"
        fill={primary}
        fillOpacity={0.25}
        stroke={primary}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <path
        d="M12 4.5v15M5.5 11h13"
        stroke={secondary}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
    </svg>
  );
}

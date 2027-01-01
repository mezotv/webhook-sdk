export const SEGMENTED_CONTROL_TRACK_CLASS_NAME =
  "flex w-fit items-center gap-1 rounded-full bg-[#1E1E1E0D] p-1 dark:bg-white/[0.06]";

export const SEGMENTED_CONTROL_OPTION_CLASS_NAME =
  "focus-visible:ring-ring relative flex h-10 cursor-pointer touch-manipulation items-center justify-center rounded-full px-5 font-sans text-base leading-6 tracking-[-0.01em] outline-none transition-colors duration-200 focus-visible:ring-2";

export const SEGMENTED_CONTROL_ACTIVE_CLASS_NAME =
  "text-[#1E1E1E] dark:text-white";

export const SEGMENTED_CONTROL_INACTIVE_CLASS_NAME =
  "text-[#1E1E1EA6] hover:text-[#1E1E1E] dark:text-white/60 dark:hover:text-white";

export const SEGMENTED_CONTROL_THUMB_CLASS_NAME =
  "absolute inset-0 rounded-full bg-white shadow-[0_0.0625rem_0.125rem_#28282814,0_0_0_0.0625rem_#1E1E1E0F] dark:bg-white/15 dark:shadow-none";

export const SEGMENTED_CONTROL_TRANSITION = {
  type: "spring",
  bounce: 0.15,
  duration: 0.4,
} as const;

/** `sm` is a calmer control for dense or secondary settings, such as a pricing toggle. */
export const SEGMENTED_CONTROL_SIZE_CLASS_NAMES = {
  default: {
    track: "",
    option: "",
    thumb: "",
  },
  sm: {
    track: "gap-0.5 p-0.5",
    option: "h-8 px-3.5 text-sm leading-5",
    thumb: "",
  },
} as const;

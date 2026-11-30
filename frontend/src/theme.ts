import { computed, ref } from "vue";
import { settings } from "@/settings";

export const THEMES = ["auto", "light", "dark"] as const;

const media = window.matchMedia?.("(prefers-color-scheme: dark)");
const systemDark = ref(media?.matches ?? false);
media?.addEventListener?.("change", (e) => { systemDark.value = e.matches; });

/** The look the public pages have now: the visitor's choice, or the device's when it is "auto". */
export const theme = computed<"light" | "dark">(() =>
    settings.theme === "auto" ? (systemDark.value ? "dark" : "light") : settings.theme);

/** The admin, print and club TV pages are always light. */
export function isLightOnly(routeName: string): boolean {
    return /^(admin|print|tv)/.test(routeName);
}

export function applyTheme(routeName: string) {
    document.documentElement.dataset.theme = isLightOnly(routeName) ? "light" : theme.value;
}

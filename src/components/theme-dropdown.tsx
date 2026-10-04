"use client";

import { useEffect, useState } from "react";

const THEMES = [
  { id: "coffee", name: "Coffee", icon: "☕" },
  { id: "dracula", name: "Dracula", icon: "🧛" },
  { id: "dark", name: "Dark", icon: "🌙" },
  { id: "light", name: "Light", icon: "☀️" },
  { id: "cupcake", name: "Cupcake", icon: "🧁" },
  { id: "retro", name: "Retro", icon: "📼" },
  { id: "corporate", name: "Corporate", icon: "💼" },
  { id: "business", name: "Business", icon: "👔" },
] as const;

type ThemeId = (typeof THEMES)[number]["id"];

const STORAGE_KEY = "reward_router_theme";

export function ThemeDropdown() {
  const [currentTheme, setCurrentTheme] = useState<ThemeId>("coffee");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const stored = localStorage.getItem(STORAGE_KEY) as ThemeId | null;
      const docTheme = document.documentElement.getAttribute("data-theme") as ThemeId | null;
      const initial = stored || docTheme || "coffee";
      if (THEMES.some((t) => t.id === initial)) {
        setCurrentTheme(initial);
        document.documentElement.setAttribute("data-theme", initial);
      }
    } catch {
      // localStorage may fail in restricted/private contexts
    }
  }, []);

  const selectTheme = (themeId: ThemeId) => {
    setCurrentTheme(themeId);
    try {
      document.documentElement.setAttribute("data-theme", themeId);
      localStorage.setItem(STORAGE_KEY, themeId);
    } catch {
      // ignore storage errors
    }
    // Dismiss dropdown by blurring active element
    if (typeof document !== "undefined") {
      (document.activeElement as HTMLElement | null)?.blur();
    }
  };

  const activeThemeObj = THEMES.find((t) => t.id === currentTheme) ?? THEMES[0];

  return (
    <div className="dropdown dropdown-end">
      <button
        type="button"
        className="btn btn-ghost btn-sm gap-1.5 px-2"
        aria-label="Select theme"
        title="Select theme"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4 opacity-80"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2" />
          <path d="M12 20v2" />
          <path d="m4.93 4.93 1.41 1.41" />
          <path d="m17.66 17.66 1.41 1.41" />
          <path d="M2 12h2" />
          <path d="M20 12h2" />
          <path d="m6.34 17.66-1.41 1.41" />
          <path d="m19.07 4.93-1.41 1.41" />
        </svg>
        <span className="hidden text-xs capitalize sm:inline">{mounted ? activeThemeObj.name : "Theme"}</span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="size-3.5 opacity-60"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
            clipRule="evenodd"
          />
        </svg>
      </button>
      <ul className="dropdown-content menu z-50 mt-2 max-h-72 w-48 overflow-y-auto rounded-box border border-base-300 bg-base-100 p-1.5 shadow-xl">
        <li className="menu-title px-2 py-1 text-xs opacity-60">Themes</li>
        {THEMES.map((theme) => {
          const isSelected = mounted && currentTheme === theme.id;
          return (
            <li key={theme.id}>
              <button
                type="button"
                className={`flex items-center justify-between text-xs py-1.5 ${
                  isSelected ? "active font-semibold" : ""
                }`}
                onClick={() => selectTheme(theme.id)}
              >
                <span className="flex items-center gap-2">
                  <span aria-hidden="true">{theme.icon}</span>
                  <span>{theme.name}</span>
                </span>
                {isSelected && (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="size-4"
                    aria-hidden="true"
                  >
                    <path
                      fillRule="evenodd"
                      d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                      clipRule="evenodd"
                    />
                  </svg>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

import { useEffect, useState } from "react";

const themes = [
  "system",
  "light",
  "dark",
  "cupcake",
  "bumblebee",
  "emerald",
  "corporate",
  "synthwave",
  "retro",
  "cyberpunk",
  "valentine",
  "halloween",
  "garden",
  "forest",
  "aqua",
  "lofi",
  "pastel",
  "fantasy",
  "wireframe",
  "black",
  "luxury",
  "dracula",
  "cmyk",
  "autumn",
  "business",
  "acid",
  "lemonade",
  "night",
  "coffee",
  "winter",
  "dim",
  "nord",
  "sunset",
] as const;

type Theme = (typeof themes)[number];

const isTheme = (value: string | null): value is Theme =>
  themes.some((theme) => theme === value);

const Settings = () => {
const [theme, setTheme] = useState<Theme>(() => {
  const saved = localStorage.getItem("theme");

  return saved && themes.includes(saved as Theme)
    ? (saved as Theme)
    : "system";
});

  const [themeDialogOpen, setThemeDialogOpen] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(
      "(prefers-color-scheme: dark)"
    );

    const applyTheme = () => {
      const resolvedTheme =
        theme === "system"
          ? mediaQuery.matches
            ? "dark"
            : "light"
          : theme;

      document.documentElement.setAttribute(
        "data-theme",
        resolvedTheme
      );
    };

    applyTheme();

    if (theme === "system") {
      mediaQuery.addEventListener("change", applyTheme);
    }

    localStorage.setItem("theme", theme);

    return () => {
      mediaQuery.removeEventListener("change", applyTheme);
    };
  }, [theme]);

  const handleThemeChange = (newTheme: Theme) => {
    setTheme(newTheme);
    setThemeDialogOpen(false);
  };

  return (
    <div className="mx-auto w-full max-w-3xl p-6">
      <h1 className="text-2xl font-bold">Settings</h1>

      <section className="mt-8">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-primary">
            Appearance
          </h2>
          <p className="text-sm text-base-content/60">
            Customize the look and feel of the application.
          </p>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-base-300 p-4">
          <div>
            <p className="font-medium">Theme</p>
            <p className="text-sm text-base-content/60">
              Choose your preferred color theme.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-outline capitalize"
            onClick={() => setThemeDialogOpen(true)}
          >
            {theme}
          </button>
        </div>
      </section>

      <dialog
        className={`modal ${themeDialogOpen ? "modal-open" : ""}`}
        open={themeDialogOpen}
        onClose={() => setThemeDialogOpen(false)}
      >
        <div className="modal-box max-w-3xl">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold">
                Choose a theme
              </h3>
              <p className="text-sm text-base-content/60">
                Select the appearance you want to use.
              </p>
            </div>

            <button
              type="button"
              className="btn btn-sm btn-circle btn-ghost"
              aria-label="Close theme selector"
              onClick={() => setThemeDialogOpen(false)}
            >
              ✕
            </button>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {themes.map((themeName) => (
              <button
                key={themeName}
                type="button"
                data-theme={
                  themeName === "system"
                    ? undefined
                    : themeName
                }
                onClick={() => handleThemeChange(themeName)}
                aria-pressed={theme === themeName}
                className={`rounded-lg border bg-base-100 p-3 text-left transition hover:border-primary ${
                  theme === themeName
                    ? "border-primary ring-2 ring-primary/20"
                    : "border-base-300"
                }`}
              >
                <div className="font-medium capitalize">
                  {themeName === "system"
                    ? "System"
                    : themeName}
                </div>

                <div className="mt-3 flex gap-1.5">
                  <span className="h-4 w-4 rounded-full bg-primary" />
                  <span className="h-4 w-4 rounded-full bg-secondary" />
                  <span className="h-4 w-4 rounded-full bg-accent" />
                  <span className="h-4 w-4 rounded-full bg-neutral" />
                </div>

                {themeName === "system" && (
                  <p className="mt-2 text-xs text-base-content/60">
                    Follows your device
                  </p>
                )}
              </button>
            ))}
          </div>
        </div>

        <form
          method="dialog"
          className="modal-backdrop"
          onClick={() => setThemeDialogOpen(false)}
        >
          <button type="button" aria-label="Close dialog">
            close
          </button>
        </form>
      </dialog>
    </div>
  );
};

export default Settings;

// One more thing: prevent the initial light-mode flash

// If your application still briefly shows light mode before switching to dark, add this script to your index.html inside <head>, before your React entry point loads:

// <script>
//   (() => {
//     const savedTheme = localStorage.getItem("theme");
//     const validThemes = [
//       "light", "dark", "cupcake", "bumblebee", "emerald",
//       "corporate", "synthwave", "retro", "cyberpunk",
//       "valentine", "halloween", "garden", "forest", "aqua",
//       "lofi", "pastel", "fantasy", "wireframe", "black",
//       "luxury", "dracula", "cmyk", "autumn", "business",
//       "acid", "lemonade", "night", "coffee", "winter",
//       "dim", "nord", "sunset"
//     ];

//     const theme = validThemes.includes(savedTheme)
//       ? savedTheme
//       : window.matchMedia("(prefers-color-scheme: dark)").matches
//         ? "dark"
//         : "light";

//     document.documentElement.setAttribute("data-theme", theme);
//   })();
// </script>

// Result: First-time visitors follow their OS preference. Returning visitors keep their saved selection, and anyone who chooses System automatically follows subsequent OS light/dark changes.

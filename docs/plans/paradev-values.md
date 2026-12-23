# Paradev design values

Default light and dark themes of the Paradev 2.0.16 desktop app, resolved as the app does: `globals.css` fallbacks, then
the built-in theme (`packages/shared/src/themes/built-in/light.ts` and `ember.ts`) on top. Source of truth for the facelift.

## Light

```css
--background: #fafaf8;
--foreground: #2c2a28;
--card: #ffffff;
--card-foreground: #2c2a28;
--popover: #ffffff;
--popover-foreground: #2c2a28;
--primary: #2c2a28;
--primary-foreground: #fafaf8;
--secondary: #eceae8;
--secondary-foreground: #2c2a28;
--muted: #eceae8;
--muted-foreground: #625f5d;
--accent: #e6e4e2;
--accent-foreground: #2c2a28;
--tertiary: oklch(0.95 0.003 40);
--tertiary-active: oklch(0.90 0.003 40);
--destructive: oklch(0.577 0.245 27.325);
--destructive-foreground: oklch(0.985 0 0);
--warning: #906d00;
--warning-foreground: #ffffff;
--success: #00c950;
--border: #e2e0de;
--input: #d8d6d4;
--ring: #878482;
--link: oklch(0.51 0.169 255.985);
--link-hover: oklch(0.582 0.196 256.219);
--chart-1: oklch(0.646 0.222 41.116);
--chart-2: oklch(0.6 0.118 184.704);
--chart-3: oklch(0.398 0.07 227.392);
--chart-4: oklch(0.828 0.189 84.429);
--chart-5: oklch(0.769 0.188 70.08);
--radius: 0.625rem;
--sidebar: #eceae8;
--sidebar-foreground: #2c2a28;
--sidebar-primary: #2c2a28;
--sidebar-primary-foreground: #fafaf8;
--sidebar-accent: #dddbd9;
--sidebar-accent-foreground: #2c2a28;
--sidebar-border: #e2e0de;
--sidebar-ring: #878482;
--highlight-match: rgba(255, 211, 61, 0.35);
--highlight-active: rgba(255, 150, 50, 0.55);
--highlight: oklch(0.646 0.222 41.116);
--highlight-foreground: oklch(0.985 0 0);
--fill-hover: color-mix(in oklab, var(--foreground) 4%, transparent);
--fill-selected: color-mix(in oklab, var(--foreground) 6%, transparent);
--shell-frame: color-mix(in oklab, var(--foreground) 15%, var(--background));
--shell-sidebar: color-mix(in oklab, var(--foreground) 5%, var(--background));
--shell-tab-selected: var(--card);
```

## Dark

```css
--background: #151110;
--foreground: #eae8e6;
--card: #201E1C;
--card-foreground: #eae8e6;
--popover: #201E1C;
--popover-foreground: #eae8e6;
--primary: #eae8e6;
--primary-foreground: #151110;
--secondary: #2a2827;
--secondary-foreground: #eae8e6;
--muted: #2a2827;
--muted-foreground: #a8a5a3;
--accent: #2a2827;
--accent-foreground: #eae8e6;
--tertiary: #1a1716;
--tertiary-active: #252220;
--destructive: #cc4444;
--destructive-foreground: #ffcccc;
--warning: #e5c07b;
--warning-foreground: #000000;
--success: #00c950;
--border: #2a2827;
--input: #2a2827;
--ring: #3a3837;
--link: oklch(0.754 0.139 232.661 / 90%);
--link-hover: oklch(0.828 0.101 230.318);
--chart-1: #e07850;
--chart-2: #50a878;
--chart-3: #d4a84b;
--chart-4: #7b68ee;
--chart-5: #dc6b6b;
--radius: 0.625rem;
--sidebar: #1a1716;
--sidebar-foreground: #eae8e6;
--sidebar-primary: #e07850;
--sidebar-primary-foreground: #151110;
--sidebar-accent: #252220;
--sidebar-accent-foreground: #eae8e6;
--sidebar-border: #2a2827;
--sidebar-ring: #3a3837;
--highlight-match: rgba(224, 120, 80, 0.2);
--highlight-active: rgba(224, 120, 80, 0.5);
--highlight: #e07850;
--highlight-foreground: #151110;
--fill-hover: color-mix(in oklab, var(--foreground) 7%, transparent);
--fill-selected: color-mix(in oklab, var(--foreground) 10%, transparent);
--shell-frame: color-mix(in oklab, var(--foreground) 15%, var(--background));
--shell-sidebar: color-mix(in oklab, var(--foreground) 5%, var(--background));
--shell-tab-selected: color-mix( in oklab, var(--foreground) 15%, var(--shell-frame) );
```

## Type, shape and size

- UI and prose font: `ui-sans-serif, system-ui, sans-serif` (SF Pro on a Mac); code: `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`.
- Sizes: 14px/20px main, 12px/16px secondary (the most used), 16px/24px large, 11px smallest. Weights: 400, 500, 600.
- Radius: 6px small, 8px medium, 10px large, 14px extra large.
- Control heights: 36px default, 32px small, 28px extra small, 40px large.

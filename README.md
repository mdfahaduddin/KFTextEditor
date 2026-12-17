# KFEditor

A free rich text editor for React and Next.js. MIT licensed: no paid tier, licence key, usage limit or tracking, in open or closed source products.

> **Status: in development, not on npm yet.** Images, tables, video and clean-up of content pasted from Word are not ready.

- Text formatting, headings, lists, checklists, links, quotes and code blocks
- Follows your app's theme, light, dark or custom, with no setup
- Menus work inside modal dialogs
- Plain HTML in and out
- Works by keyboard, and all text can be translated

## Use

```bash
npm install kfeditor
```

```tsx
"use client"; // Next.js App Router

import { useState } from "react";
import { KFEditor } from "kfeditor/react";
import "kfeditor/styles.css";

export function PostForm() {
  const [html, setHtml] = useState("");
  return <KFEditor value={html} onChange={setHtml} placeholder="Write something..." />;
}
```

In the Next.js Pages Router, import `kfeditor/styles.css` in `pages/_app.tsx`.

### Props

| Prop | Meaning |
|---|---|
| `value`, `onChange` | Controlled HTML. An empty document is `""`. |
| `defaultValue` | Starting HTML, when you do not control the value |
| `toolbar` | Button names in order, with `"\|"` between groups, or `false` |
| `placeholder`, `readOnly`, `autoFocus` | As usual |
| `minHeight`, `maxHeight` | A number means px. Content scrolls past the maximum. |
| `theme` | `"auto"` (default), `"light"` or `"dark"` |
| `labels` | Replaces interface text, for example `{ bold: "মোটা" }`. Keys: `defaultLabels`. |
| `extensions` | Your own features |
| `onError` | Recoverable errors |

`toolbar`, `labels`, `extensions` and `autoFocus` are read once. To change them later, give the component a new `key`.

A `ref` has `getHTML()`, `setHTML(html)`, `getText()`, `isEmpty()`, `focus()` and `run(command, args)`.

### Keyboard

Alt+F10 moves from the text to the toolbar, and Escape closes a menu. Ctrl+K (⌘K) adds a link. In a list, Tab and Shift+Tab nest and lift, and Ctrl+Enter ticks a checklist item.

## Theme

With `theme="auto"` the editor measures the colours around it, so it does not matter how your app sets its theme. To match your brand, set any of these on a parent element:

```css
:root {
  --kf-accent: #7c3aed;
  --kf-surface: #ffffff;
  --kf-border: #d4d4d8;
  --kf-radius: 6px;
}
```

With shadcn/ui and Tailwind 4: `--kf-accent: var(--primary)`.

Colours that would be hard to read on the current theme, such as black text in dark mode, are shown in a readable shade. The saved HTML keeps the original colour.

If the editor sits on a background image, set `theme` or `--kf-surface`. If a rule in your app with an ID selector or `!important` changes the editor, exclude `.kf` from it.

## Show saved content

```tsx
import "kfeditor/content.css";

<div className="kf-content" dangerouslySetInnerHTML={{ __html: cleanHtml }} />
```

`adaptContentColors(element)` from `kfeditor` keeps coloured text readable there too. It returns a function that stops it.

## Clean HTML on the server

The editor never outputs scripts, but anyone can send anything straight to your server. Always clean the HTML there before you show it. Both examples keep everything the editor saves.

**ASP.NET Core**, with the [HtmlSanitizer](https://www.nuget.org/packages/HtmlSanitizer) package:

```csharp
using Ganss.Xss;

var sanitizer = new HtmlSanitizer();
sanitizer.AllowedTags.Add("mark");
sanitizer.AllowedAttributes.Add("class");
sanitizer.AllowedAttributes.Add("data-checked");
sanitizer.AllowedClasses.Add("kf-checklist");
sanitizer.AllowedSchemes.Add("mailto");
sanitizer.AllowedSchemes.Add("tel");

string clean = sanitizer.Sanitize(html);
```

**Node**, with [sanitize-html](https://www.npmjs.com/package/sanitize-html):

```js
import sanitizeHtml from "sanitize-html";

const color = [/^#[0-9a-f]{3,8}$/i, /^[a-z]+$/i, /^(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\([\d\s.,%/a-z-]+\)$/i];

const clean = sanitizeHtml(html, {
  allowedTags: [...sanitizeHtml.defaults.allowedTags, "s", "u", "mark", "sub", "sup"],
  allowedAttributes: {
    "*": ["style", "dir"],
    a: ["href", "target", "rel"],
    ol: ["start"],
    ul: ["class"],
    li: ["data-checked"],
  },
  allowedClasses: { ul: ["kf-checklist"] },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedStyles: {
    "*": {
      color,
      "background-color": color,
      "font-family": [/^[^;()]+$/],
      "font-size": [/^[\d.]+(px|pt|em|rem|%)$/],
      "text-align": [/^(left|right|center|justify)$/],
      "line-height": [/^[\d.]+$/],
      "margin-left": [/^\d+px$/],
    },
  },
});
```

## Moving existing content

Loading HTML keeps what the editor supports and drops the rest. Text is kept, but unknown tags, classes and styles are removed, and for now so are images and tables. Keep a copy of old content before saving over it.

## Develop

Needs Node 22.12 or newer.

```bash
npm install
npx playwright install
npm run check
```

`npm run example` builds the Next.js example in `examples/next` with the packed package. Start it with `npm --prefix examples/next start`.

## Licence

[MIT](LICENSE). Third-party licences: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

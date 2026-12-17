# KFEditor

A free rich text editor for React and Next.js. MIT licensed: no paid tier, licence key, usage limit or tracking, in open or closed source products.

> **Status: in development, not on npm yet.** Clean-up of content pasted from Word is not ready.

- Text formatting, headings, lists, checklists, links, quotes and code blocks
- Images: upload, paste, drop, resize, align and caption
- YouTube and Vimeo videos
- Tables: merge and split cells, header rows, column widths, cell colours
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
| `onImageUpload` | Stores an image file. See [Images](#images). |
| `onError` | Failed uploads |

`toolbar`, `labels`, `extensions`, `autoFocus` and whether there is an `onImageUpload` are read once. To change them later, give the component a new `key`.

A `ref` has `getHTML()`, `setHTML(html)`, `getText()`, `isEmpty()`, `focus()` and `run(command, args)`.

### Images

Give the editor a function that stores a file and returns its address:

```tsx
async function uploadImage(file: File) {
  const body = new FormData();
  body.append("file", file);
  const response = await fetch("/api/images", { method: "POST", body });
  if (!response.ok) throw new Error("The image could not be uploaded.");
  return response.json(); // { "url": "https://...", "alt": "optional" }
}

<KFEditor value={html} onChange={setHtml} onImageUpload={uploadImage} onError={(e) => alert(e.message)} />
```

People can then upload, paste and drop images. An unfinished upload is never part of the HTML, so wait for it before you save. On the server, check the size and type of every file. SVG files can contain scripts, so it is safest to refuse them.

Without `onImageUpload`, images can only be added by web address. The editor never puts image data into the HTML, because that makes databases very large.

Double-click an image to change its description, caption and width. Captions are plain text. Images are always on a line of their own.

### Tables

The table button shows a size grid. Inside a table it shows the commands for rows, columns and cells. Drag over cells to select several, and drag a column's border to change its width.

### Keyboard

Alt+F10 moves from the text to the toolbar, and Escape closes a menu. Ctrl+K (⌘K) adds a link. In a table, Tab and Shift+Tab move between cells, and Tab in the last cell adds a row. In a list, Tab and Shift+Tab nest and lift, and Ctrl+Enter ticks a checklist item.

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
sanitizer.AllowedTags.Add("iframe");
foreach (var name in new[] { "class", "data-checked", "loading", "allow", "allowfullscreen", "referrerpolicy" })
    sanitizer.AllowedAttributes.Add(name);
sanitizer.AllowedClasses.Add("kf-checklist");
sanitizer.AllowedSchemes.Add("mailto");
sanitizer.AllowedSchemes.Add("tel");
// Only videos from YouTube and Vimeo.
sanitizer.PostProcessNode += (_, e) =>
{
    if (e.Node is AngleSharp.Html.Dom.IHtmlInlineFrameElement frame
        && !(Uri.TryCreate(frame.GetAttribute("src"), UriKind.Absolute, out var uri)
            && uri.Scheme == "https"
            && uri.Host is "www.youtube-nocookie.com" or "player.vimeo.com"))
        frame.Remove();
};

string clean = sanitizer.Sanitize(html);
```

**Node**, with [sanitize-html](https://www.npmjs.com/package/sanitize-html):

```js
import sanitizeHtml from "sanitize-html";

const color = [/^#[0-9a-f]{3,8}$/i, /^[a-z]+$/i, /^(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\([\d\s.,%/a-z-]+\)$/i];

const clean = sanitizeHtml(html, {
  allowedTags: [...sanitizeHtml.defaults.allowedTags, "s", "u", "mark", "sub", "sup", "img", "iframe"],
  allowedAttributes: {
    "*": ["style", "dir"],
    a: ["href", "target", "rel"],
    ol: ["start"],
    ul: ["class"],
    li: ["data-checked"],
    img: ["src", "alt", "width"],
    td: ["colspan", "rowspan"],
    th: ["colspan", "rowspan"],
    iframe: ["src", "width", "height", "title", "loading", "allow", "allowfullscreen", "referrerpolicy"],
  },
  allowedIframeHostnames: ["www.youtube-nocookie.com", "player.vimeo.com"],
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
      width: [/^\d+px$/],
    },
  },
});
```

## Moving existing content

Loading HTML keeps what the editor supports and drops the rest. Text is kept, but unknown tags, classes and styles are removed. A table's caption becomes a line of text above it. Images stored inside the HTML (`data:` addresses) and links around images are also removed. Keep a copy of old content before saving over it.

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

// Word copies a list as ordinary paragraphs, or as one list per item. This turns them back into lists.

interface Item {
  level: number;
  ordered: boolean;
  /** The number in front of the item, when it is one. */
  number: number | null;
  content: Node[];
}

const listStyle = /mso-list:\s*l\d+ level(\d+)/i;
const markerStyle = /mso-list:\s*ignore/i;
const styleOf = (element: Element) => element.getAttribute("style") ?? "";
const isHeading = (element: Element) => /^H[1-6]$/.test(element.tagName);

/** Takes the bullet or number out of a paragraph and returns its text. */
function takeMarker(paragraph: HTMLElement): string {
  let marker: Element | undefined = [...paragraph.querySelectorAll("span")].find((e) => markerStyle.test(styleOf(e)));
  if (!marker) return "";
  const text = marker.textContent!;
  while (marker.parentElement !== paragraph && marker.parentElement!.textContent === text) marker = marker.parentElement!;
  marker.remove();
  return text.trim();
}

function itemFromParagraph(paragraph: HTMLElement): Item {
  const level = Number(listStyle.exec(styleOf(paragraph))![1]);
  const marker = takeMarker(paragraph);
  paragraph.style.marginLeft = "";
  return {
    level,
    ordered: /[\p{L}\p{N}][.)]|^\p{N}+$/u.test(marker),
    number: /\d/.test(marker) ? Number(marker.match(/\d+/g)!.pop()) : null,
    content: [paragraph],
  };
}

const itemsFromWebList = (list: HTMLElement): Item[] =>
  [...list.children].map((item, i) => ({
    level: Number(item.getAttribute("data-aria-level")) || 1,
    ordered: list.tagName === "OL",
    number: list.tagName === "OL" ? (list as HTMLOListElement).start + i : null,
    content: [...item.childNodes],
  }));

function buildLists(items: Item[], document: Document): HTMLElement[] {
  const roots: HTMLElement[] = [];
  let open: { list: HTMLElement; level: number }[] = [];
  for (const { level, ordered, number, content } of items) {
    while (open.length > 1 && open[open.length - 1].level > level) open.pop();
    let last = open[open.length - 1];
    if (last && last.level > level) last.level = level; // the list started at a deeper level than this item

    const tag = ordered ? "OL" : "UL";
    const goesOn = last?.level === level && last.list.tagName === tag && !(ordered && number === 1);
    if (!goesOn) {
      const list = document.createElement(tag);
      if (number !== null && number !== 1) list.setAttribute("start", String(number));
      if (last?.level === level) open.pop();
      const parent = open[open.length - 1]?.list.lastElementChild;
      if (parent) parent.append(list);
      else {
        roots.push(list);
        open = [];
      }
      open.push((last = { list, level }));
    }
    const item = document.createElement("li");
    item.append(...content);
    last.list.append(item);
  }
  return roots;
}

/** Runs of neighbouring elements. */
function runs(elements: HTMLElement[]): HTMLElement[][] {
  const result: HTMLElement[][] = [];
  for (const element of elements) {
    const run = result[result.length - 1];
    if (run && run[run.length - 1].nextElementSibling === element) run.push(element);
    else result.push([element]);
  }
  return result;
}

export function rebuildWordLists(document: Document): void {
  const marked = [...document.querySelectorAll<HTMLElement>("p, div, h1, h2, h3, h4, h5, h6")].filter((element) =>
    listStyle.test(styleOf(element)));
  for (const heading of marked.filter(isHeading)) {
    const marker = takeMarker(heading);
    if (/[\p{L}\p{N}]/u.test(marker)) heading.prepend(`${marker} `);
  }
  const replace = (run: HTMLElement[], items: Item[]) => {
    const place = document.createComment("");
    run[0].before(place);
    const lists = buildLists(items, document);
    run.forEach((element) => element.parentElement === place.parentElement && element.remove());
    place.replaceWith(...lists);
  };
  for (const run of runs(marked.filter((e) => !isHeading(e)))) replace(run, run.map(itemFromParagraph));

  for (const wrapper of document.querySelectorAll(".ListContainerWrapper")) wrapper.replaceWith(...wrapper.childNodes);
  const webLists = [...document.querySelectorAll<HTMLElement>("ul, ol")].filter((list) =>
    list.firstElementChild?.hasAttribute("data-aria-level"));
  for (const run of runs(webLists)) replace(run, run.flatMap(itemsFromWebList));
}

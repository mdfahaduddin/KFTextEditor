import * as Dialog from "@radix-ui/react-dialog";
import { useLayoutEffect } from "react";
import { Editor, type PageProps } from "./form";
import "./shadcn.css";

/** shadcn/ui puts its classes on the page itself, and its dialogs in a portal under <body>. */
export default function Shadcn({ dark }: PageProps) {
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.body.classList.add("shadcn", "antialiased");
  }, [dark]);
  return (
    <main className="p-6">
      <Editor id="page" />
      <Dialog.Root>
        <Dialog.Trigger id="open" className="mt-4 h-9 rounded-md border px-4">Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <Dialog.Content
            aria-describedby={undefined}
            className="bg-background fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 rounded-lg border p-6 shadow-lg duration-200 sm:max-w-2xl"
          >
            <Dialog.Title className="text-lg leading-none font-semibold">Edit</Dialog.Title>
            <Editor id="dialog" />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </main>
  );
}

/** Tailwind 4 alone, where the colours come from utilities and the dark class sits on an inner element. */
export function Tailwind4({ dark }: PageProps) {
  return (
    <div className={dark ? "dark" : ""}>
      <main className="min-h-screen bg-white p-6 text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
        <Editor id="page" />
        <Dialog.Root>
          <Dialog.Trigger id="open" className="mt-4 rounded bg-sky-600 px-4 py-2 text-white">Open</Dialog.Trigger>
          <Dialog.Content aria-describedby={undefined} className="fixed inset-10 overflow-hidden rounded-lg bg-white p-6 shadow-xl dark:bg-zinc-800">
            <Dialog.Title className="mb-4 text-lg">Edit</Dialog.Title>
            <Editor id="dialog" />
          </Dialog.Content>
        </Dialog.Root>
      </main>
    </div>
  );
}

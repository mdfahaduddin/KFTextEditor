import * as Dialog from "@radix-ui/react-dialog";
import "virtual:tailwind3.css";
import { Editor, type PageProps } from "./form";

export default function Tailwind3({ dark }: PageProps) {
  return (
    <div className={dark ? "dark" : ""}>
      <main className="min-h-screen bg-white p-6 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
        <Editor id="page" />
        <Dialog.Root>
          <Dialog.Trigger id="open" className="mt-4 rounded bg-indigo-600 px-4 py-2 text-white">Open</Dialog.Trigger>
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed left-1/2 top-1/2 z-50 w-[640px] max-w-full -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-lg bg-white p-6 shadow-xl dark:bg-slate-800"
          >
            <Dialog.Title className="mb-4 text-lg font-semibold">Edit</Dialog.Title>
            <Editor id="dialog" />
          </Dialog.Content>
        </Dialog.Root>
      </main>
    </div>
  );
}

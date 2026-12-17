import Head from "next/head";
import { useState } from "react";
import { KFEditor } from "kfeditor/react";

/** The same editor in the Pages Router. */
export default function Legacy() {
  const [html, setHtml] = useState("");
  return (
    <>
      <Head>
        <title>KFEditor, Pages Router</title>
        <link rel="icon" href="data:," />
      </Head>
      <KFEditor value={html} onChange={setHtml} minHeight={200} />
      <pre data-testid="html">{html}</pre>
    </>
  );
}

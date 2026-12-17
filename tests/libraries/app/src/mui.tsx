import { Button, CssBaseline, Dialog, DialogContent, DialogTitle, ThemeProvider, createTheme } from "@mui/material";
import { useState } from "react";
import { Editor, type PageProps } from "./form";

export default function Mui({ dark }: PageProps) {
  const [open, setOpen] = useState(false);
  return (
    <ThemeProvider theme={createTheme({ palette: { mode: dark ? "dark" : "light" } })}>
      <CssBaseline />
      <main style={{ padding: 24 }}>
        <Editor id="page" />
        <Button id="open" variant="contained" onClick={() => setOpen(true)}>Open</Button>
        <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
          <DialogTitle>Edit</DialogTitle>
          <DialogContent><Editor id="dialog" /></DialogContent>
        </Dialog>
      </main>
    </ThemeProvider>
  );
}

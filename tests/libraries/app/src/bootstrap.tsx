import "bootstrap/dist/css/bootstrap.css";
import { useLayoutEffect, useState } from "react";
import Button from "react-bootstrap/Button";
import Modal from "react-bootstrap/Modal";
import { Editor, type PageProps } from "./form";

export default function Bootstrap({ dark }: PageProps) {
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    document.documentElement.dataset.bsTheme = dark ? "dark" : "light";
  }, [dark]);
  return (
    <main className="container py-4">
      <Editor id="page" />
      <Button id="open" className="mt-3" onClick={() => setOpen(true)}>Open</Button>
      <Modal show={open} onHide={() => setOpen(false)} size="lg">
        <Modal.Header closeButton><Modal.Title>Edit</Modal.Title></Modal.Header>
        <Modal.Body><Editor id="dialog" /></Modal.Body>
      </Modal>
    </main>
  );
}

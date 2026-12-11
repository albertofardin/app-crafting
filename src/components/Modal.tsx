import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useState, type ReactNode } from "react";
import Button from "./Button";
import { cn } from "../lib/cn";

// Ridotto da arcanadomine (src/components/_core/Modal/primitives.tsx):
// cornice comune + modale di conferma + modale password, senza pulsante di chiusura.
const Shell = ({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) => (
  <DialogPrimitive.Root open={open} onOpenChange={v => !v && onClose()}>
    <DialogPrimitive.Portal>
      {/* contenuto dentro l'overlay e centrato con flex: un translate verrebbe sovrascritto dall'animazione */}
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm in-fade [--in-d:200ms]">
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onOpenAutoFocus={e => e.preventDefault()}
          className="panel w-[560px] max-w-[calc(100vw-32px)] p-8 text-center outline-none in-pop [--in-d:200ms]"
        >
          <DialogPrimitive.Title className="title mb-4 text-2xl">{title}</DialogPrimitive.Title>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Overlay>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>
);

interface ConfirmProps {
  open: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}

const ConfirmModal = ({ open, title, text, confirmLabel, cancelLabel, onConfirm, onClose }: ConfirmProps) => (
  <Shell open={open} title={title} onClose={onClose}>
    <p className="mb-8">{text}</p>
    <div className="flex justify-center gap-4">
      <Button variant="light" onClick={onClose}>
        {cancelLabel}
      </Button>
      <Button variant="danger" onClick={onConfirm}>
        {confirmLabel}
      </Button>
    </div>
  </Shell>
);

export default ConfirmModal;

// Il componente viene smontato alla chiusura: campo ed errore ripartono vuoti.
export const PasswordModal = ({
  open,
  check,
  onSuccess,
  onClose,
}: {
  open: boolean;
  check: (value: string) => boolean;
  onSuccess: () => void;
  onClose: () => void;
}) => {
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);
  const submit = () => {
    if (check(value)) return onSuccess();
    setError(true);
    setValue("");
  };
  return (
    <Shell open={open} title="Registro del laboratorio" onClose={onClose}>
      <form
        onSubmit={e => {
          e.preventDefault();
          submit();
        }}
      >
        <p className="mb-4 text-muted">Riservato ai master: inserisci la parola d'accesso o avvicina il tuo badge master.</p>
        <input
          type="password"
          autoFocus
          autoComplete="off"
          value={value}
          onChange={e => {
            setValue(e.target.value);
            setError(false);
          }}
          className={cn(
            "mb-2 w-full rounded-2xl border bg-black/30 px-4 py-3 text-center text-2xl tracking-widest text-fg outline-none focus:border-primary",
            error ? "border-fail" : "border-border"
          )}
        />
        <p className="mb-6 h-7 font-semibold text-fail">{error && "Parola d'accesso errata"}</p>
        <div className="flex justify-center gap-4">
          <Button type="button" variant="light" onClick={onClose}>
            Annulla
          </Button>
          <Button type="submit" disabled={!value}>
            Apri
          </Button>
        </div>
      </form>
    </Shell>
  );
};

import { useEffect, useState, type ReactNode } from "react";
import { Drawer } from "vaul";
import { useMotionOff } from "../Motion";

/** True while the screen is a phone (the editor's single-column layout). */
export function usePhone() {
  const query = "(max-width: 760px)";
  const [phone, setPhone] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const change = () => setPhone(list.matches);
    list.addEventListener("change", change);
    return () => list.removeEventListener("change", change);
  }, []);
  return phone;
}

export const SHEET_SNAPS = [0.5, 1] as const;

/**
 * On the phone, the module list and the settings come up from below as a sheet (vaul) with two
 * resting heights. At half height the stage stays usable above it. Drag only at the handle, so
 * the settings themselves scroll freely.
 */
export function PhoneSheet({
  open,
  title,
  snap,
  setSnap,
  onClose,
  container,
  children,
}: {
  open: boolean;
  title: string;
  snap: number;
  setSnap: (snap: number) => void;
  onClose: () => void;
  container: HTMLElement | null;
  children: ReactNode;
}) {
  const motionOff = useMotionOff();
  return (
    <Drawer.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      snapPoints={[...SHEET_SNAPS]}
      activeSnapPoint={snap}
      setActiveSnapPoint={(next) => setSnap(typeof next === "number" ? next : SHEET_SNAPS[0])}
      modal={false}
      handleOnly
      noBodyStyles
      container={container}
    >
      <Drawer.Portal container={container}>
        <Drawer.Content className={`editor-sheet ${motionOff ? "is-still" : ""}`} aria-describedby={undefined}>
          <Drawer.Handle className="editor-sheet-handle" />
          <Drawer.Title className="sr-only">{title}</Drawer.Title>
          <div className="editor-sheet-body">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

import * as React from "react";
import { Popover as AriaPopover } from "react-aria-components";
import type { PopoverProps as AriaPopoverProps } from "react-aria-components";
import { MENU_POPOVER_SURFACE } from "@/components/base/dropdown/menu-styles";
import { cx } from "@/utils/cx";
import { useDismissOnOutsidePress } from "@/utils/use-dismiss-on-outside-press";

interface PopoverContextType {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  triggerRef: React.RefObject<HTMLDivElement | null>;
}

const PopoverContext = React.createContext<PopoverContextType | null>(null);

export interface PopoverTriggerProps {
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
  className?: string;
}

export function PopoverTrigger({
  isOpen: controlledOpen,
  onOpenChange: setControlledOpen,
  children,
  className,
}: PopoverTriggerProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;
  const setOpen = React.useCallback(
    (val: boolean | ((prev: boolean) => boolean)) => {
      const nextVal = typeof val === "function" ? val(open) : val;
      if (!isControlled) {
        setUncontrolledOpen(nextVal);
      }
      setControlledOpen?.(nextVal);
    },
    [isControlled, open, setControlledOpen]
  );

  const containerRef = React.useRef<HTMLDivElement>(null);

  const childrenArray = React.Children.toArray(children);
  const triggerButton = childrenArray[0];
  const popoverContent = childrenArray.slice(1);

  return (
    <PopoverContext.Provider value={{ open, setOpen, triggerRef: containerRef }}>
      <div ref={containerRef} className={cx("relative inline-block", className)}>
        {React.isValidElement(triggerButton)
          ? React.cloneElement(triggerButton as React.ReactElement<any>, {
              onClick: (e: React.MouseEvent) => {
                (triggerButton as any).props?.onClick?.(e);
                setOpen(!open);
              },
            })
          : triggerButton}
        {popoverContent}
      </div>
    </PopoverContext.Provider>
  );
}

export interface PopoverProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
  placement?: AriaPopoverProps["placement"];
  offset?: number;
  children: React.ReactNode;
}

export function Popover({
  className,
  placement = "bottom start",
  offset = 6,
  children,
  style,
  ...props
}: PopoverProps) {
  const ctx = React.useContext(PopoverContext);
  const popoverRef = React.useRef<HTMLElement>(null);

  const dismiss = React.useCallback(() => {
    ctx?.setOpen(false);
  }, [ctx]);

  const refs = React.useMemo(
    () => (ctx ? [ctx.triggerRef, popoverRef] : [popoverRef]),
    [ctx]
  );

  useDismissOnOutsidePress(Boolean(ctx?.open), dismiss, refs);

  React.useEffect(() => {
    if (!ctx?.open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        ctx.setOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [ctx]);

  if (!ctx) return null;

  return (
    <AriaPopover
      ref={popoverRef}
      triggerRef={ctx.triggerRef}
      isOpen={ctx.open}
      onOpenChange={ctx.setOpen}
      isNonModal
      placement={placement}
      offset={offset}
      containerPadding={8}
      style={style}
      className={cx(
        MENU_POPOVER_SURFACE,
        "overflow-hidden ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity motion-reduce:data-[entering]:scale-100 motion-reduce:data-[exiting]:scale-100 motion-reduce:data-[entering]:blur-none motion-reduce:data-[exiting]:blur-none",
        className
      )}
    >
      <div
        role="dialog"
        onClick={(e) => e.stopPropagation()}
        {...props}
      >
        {children}
      </div>
    </AriaPopover>
  );
}

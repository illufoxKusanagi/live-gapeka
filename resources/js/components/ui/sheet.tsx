import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Sheet({ modal = false, ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) {
    return <DialogPrimitive.Root modal={modal} {...props} />;
}

export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;
export const SheetPortal = DialogPrimitive.Portal;

export const SheetContent = React.forwardRef<
    React.ComponentRef<typeof DialogPrimitive.Content>,
    React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
        side?: 'right' | 'left';
        showOverlay?: boolean;
    }
>(({ className, children, side = 'right', showOverlay = false, ...props }, ref) => (
    <SheetPortal>
        {showOverlay && <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs" />}
        <DialogPrimitive.Content
            ref={ref}
            onInteractOutside={(e) => {
                // Keep non-modal radar map interactive when inspecting trains/stations
                if (!showOverlay) {
                    e.preventDefault();
                }
            }}
            className={cn(
                'fixed z-40 flex flex-col border-border bg-card/95 text-card-foreground shadow-2xl backdrop-blur-xl',
                side === 'right' &&
                    'inset-y-0 right-0 w-full border-l sm:top-16 sm:right-3 sm:bottom-3 sm:h-auto sm:w-[400px] sm:rounded-xl sm:border',
                side === 'left' &&
                    'inset-y-0 left-0 w-full border-r sm:top-16 sm:left-3 sm:bottom-3 sm:h-auto sm:w-[380px] sm:rounded-xl sm:border',
                className,
            )}
            {...props}
        >
            {children}
            <DialogPrimitive.Close
                aria-label="Tutup panel"
                className="absolute top-3.5 right-3.5 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer"
            >
                <X className="size-4" aria-hidden="true" />
            </DialogPrimitive.Close>
        </DialogPrimitive.Content>
    </SheetPortal>
));
SheetContent.displayName = 'SheetContent';

export function SheetHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
    return <div className={cn('flex flex-col gap-1 border-b border-border p-4 pr-12', className)} {...props} />;
}

export const SheetTitle = React.forwardRef<
    React.ComponentRef<typeof DialogPrimitive.Title>,
    React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
    <DialogPrimitive.Title ref={ref} className={cn('text-base font-semibold tracking-tight', className)} {...props} />
));
SheetTitle.displayName = DialogPrimitive.Title.displayName;

export const SheetDescription = React.forwardRef<
    React.ComponentRef<typeof DialogPrimitive.Description>,
    React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
    <DialogPrimitive.Description ref={ref} className={cn('text-xs text-muted-foreground', className)} {...props} />
));
SheetDescription.displayName = DialogPrimitive.Description.displayName;

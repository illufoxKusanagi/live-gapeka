import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
    'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors',
    {
        variants: {
            variant: {
                default: 'border-transparent bg-primary text-primary-foreground',
                secondary: 'border-border bg-secondary text-secondary-foreground',
                destructive: 'border-red-500/30 bg-red-500/15 text-red-400',
                outline: 'border-border text-foreground',
                emerald: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-400',
                amber: 'border-amber-500/35 bg-amber-500/15 text-amber-400',
                cyan: 'border-cyan-500/35 bg-cyan-500/15 text-cyan-400',
            },
        },
        defaultVariants: {
            variant: 'default',
        },
    },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
    return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

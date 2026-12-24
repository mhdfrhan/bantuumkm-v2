'use client';
import type { ComponentProps } from 'react';
import { Popover as Dasar } from 'radix-ui';
import { cn } from 'cn';

export const Popover = Dasar.Root;
export const PopoverTrigger = Dasar.Trigger;
export const PopoverContent = ({ className, ...sisa }: ComponentProps<typeof Dasar.Content>) => (
  <Dasar.Portal><Dasar.Content sideOffset={12} collisionPadding={16} className={cn('z-50 max-w-[calc(100vw-2rem)] origin-(--radix-popover-content-transform-origin) rounded-[2rem] bg-white p-5 shadow-[0_18px_60px_rgba(16,38,29,0.18)] outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95', className)} {...sisa} /></Dasar.Portal>
);

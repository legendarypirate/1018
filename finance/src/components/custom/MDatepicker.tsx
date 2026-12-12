'use client';

import { useState } from 'react';
import dayjs from 'dayjs';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';
import { mFieldTriggerClass } from './MFields';

export interface MDatepickerProps {
  value?: string;
  onChange?: (ymd: string) => void;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
}

const MONTHS = [
  '1-р сар',
  '2-р сар',
  '3-р сар',
  '4-р сар',
  '5-р сар',
  '6-р сар',
  '7-р сар',
  '8-р сар',
  '9-р сар',
  '10-р сар',
  '11-р сар',
  '12-р сар',
];

const DAYS_OF_WEEK = ['Ня', 'Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя'];

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

function parseYmd(value?: string) {
  if (!value) return undefined;
  const d = dayjs(value, 'YYYY-MM-DD', true);
  return d.isValid() ? d.toDate() : undefined;
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getDate() === b.getDate() &&
    a.getMonth() === b.getMonth() &&
    a.getFullYear() === b.getFullYear()
  );
}

function resolveCellDate(
  day: number,
  isCurrentMonth: boolean,
  isPrevMonth: boolean,
  displayYear: number,
  displayMonth: number,
): Date {
  if (isCurrentMonth) return new Date(displayYear, displayMonth, day);
  if (isPrevMonth) {
    const month = displayMonth === 0 ? 11 : displayMonth - 1;
    const year = displayMonth === 0 ? displayYear - 1 : displayYear;
    return new Date(year, month, day);
  }
  const month = displayMonth === 11 ? 0 : displayMonth + 1;
  const year = displayMonth === 11 ? displayYear + 1 : displayYear;
  return new Date(year, month, day);
}

export function MDatepicker({
  value,
  onChange,
  className,
  placeholder = 'yyyy.mm.dd',
  disabled = false,
}: MDatepickerProps) {
  const parsed = parseYmd(value);
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();

  const [selected, setSelected] = useState<Date | undefined>(parsed);
  const [displayMonth, setDisplayMonth] = useState(parsed?.getMonth() ?? currentDate.getMonth());
  const [displayYear, setDisplayYear] = useState(parsed?.getFullYear() ?? currentYear);
  const [isOpen, setIsOpen] = useState(false);

  const valueKey = parsed?.getTime() ?? '';
  const [prevValueKey, setPrevValueKey] = useState(valueKey);
  if (valueKey !== prevValueKey) {
    setPrevValueKey(valueKey);
    setSelected(parsed);
    if (parsed) {
      setDisplayMonth(parsed.getMonth());
      setDisplayYear(parsed.getFullYear());
    }
  }

  const years: number[] = [];
  for (let y = currentYear - 5; y <= currentYear + 2; y++) years.push(y);

  const generateCalendarDays = () => {
    const daysInMonth = getDaysInMonth(displayYear, displayMonth);
    const firstDay = getFirstDayOfMonth(displayYear, displayMonth);
    const days: { day: number; isCurrentMonth: boolean; isPrevMonth: boolean }[] = [];
    const prevMonthDays = getDaysInMonth(
      displayMonth === 0 ? displayYear - 1 : displayYear,
      displayMonth === 0 ? 11 : displayMonth - 1,
    );
    for (let i = firstDay - 1; i >= 0; i--) {
      days.push({ day: prevMonthDays - i, isCurrentMonth: false, isPrevMonth: true });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      days.push({ day, isCurrentMonth: true, isPrevMonth: false });
    }
    const remaining = 42 - days.length;
    for (let day = 1; day <= remaining; day++) {
      days.push({ day, isCurrentMonth: false, isPrevMonth: false });
    }
    return days;
  };

  const pickDay = (day: number, isCurrentMonth: boolean, isPrevMonth: boolean) => {
    const newDate = resolveCellDate(day, isCurrentMonth, isPrevMonth, displayYear, displayMonth);
    setSelected(newDate);
    onChange?.(dayjs(newDate).format('YYYY-MM-DD'));
    if (!isCurrentMonth) {
      setDisplayMonth(newDate.getMonth());
      setDisplayYear(newDate.getFullYear());
    }
    setIsOpen(false);
  };

  const label = selected ? dayjs(selected).format('YYYY.MM.DD') : placeholder;

  return (
    <Popover open={disabled ? false : isOpen} onOpenChange={(o) => !disabled && setIsOpen(o)}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            mFieldTriggerClass,
            'border-[color:var(--neon-border)] bg-background/80 hover:bg-background/90',
            'w-[132px] shrink-0 justify-start gap-1.5 px-2.5 font-normal',
            !selected && 'text-muted-foreground',
            className,
          )}
        >
          <Calendar className="h-3.5 w-3.5 shrink-0 opacity-70" />
          <span className="truncate text-xs">{label}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[280px] p-3" align="start">
        <div className="mb-3 flex items-center justify-between gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => {
              if (displayMonth === 0) {
                setDisplayMonth(11);
                setDisplayYear(displayYear - 1);
              } else setDisplayMonth(displayMonth - 1);
            }}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="flex min-w-0 items-center gap-1">
            <Select
              value={String(displayMonth)}
              onValueChange={(v) => setDisplayMonth(Number(v))}
            >
              <SelectTrigger className="h-8 w-[108px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MONTHS.map((m, i) => (
                  <SelectItem key={m} value={String(i)} className="text-xs">
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={String(displayYear)} onValueChange={(v) => setDisplayYear(Number(v))}>
              <SelectTrigger className="h-8 w-[76px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {years.map((y) => (
                  <SelectItem key={y} value={String(y)} className="text-xs">
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => {
              if (displayMonth === 11) {
                setDisplayMonth(0);
                setDisplayYear(displayYear + 1);
              } else setDisplayMonth(displayMonth + 1);
            }}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="mb-1 grid grid-cols-7 gap-0.5">
          {DAYS_OF_WEEK.map((d) => (
            <div key={d} className="flex h-7 items-center justify-center text-[10px] font-medium text-muted-foreground">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-0.5">
          {generateCalendarDays().map((dayInfo, index) => {
            const cellDate = resolveCellDate(
              dayInfo.day,
              dayInfo.isCurrentMonth,
              dayInfo.isPrevMonth,
              displayYear,
              displayMonth,
            );
            const isSelected = selected ? isSameDay(cellDate, selected) : false;
            const isToday =
              dayInfo.isCurrentMonth &&
              dayInfo.day === currentDate.getDate() &&
              displayMonth === currentDate.getMonth() &&
              displayYear === currentDate.getFullYear();

            return (
              <Button
                key={index}
                type="button"
                variant="ghost"
                onClick={() => pickDay(dayInfo.day, dayInfo.isCurrentMonth, dayInfo.isPrevMonth)}
                className={cn(
                  'h-8 w-full rounded-md p-0 text-xs font-normal',
                  !dayInfo.isCurrentMonth && 'text-muted-foreground/50',
                  isSelected && 'bg-neon text-white hover:bg-neon/90 hover:text-white',
                  isToday && !isSelected && 'border border-neon/50 text-neon',
                )}
              >
                {dayInfo.day}
              </Button>
            );
          })}
        </div>

        <div className="mt-3 flex gap-2 border-t border-border/40 pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 flex-1 text-xs"
            onClick={() => {
              const today = new Date();
              setSelected(today);
              onChange?.(dayjs(today).format('YYYY-MM-DD'));
              setIsOpen(false);
            }}
          >
            Өнөөдөр
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 flex-1 text-xs text-muted-foreground"
            onClick={() => {
              setSelected(undefined);
              onChange?.('');
            }}
          >
            Цэвэрлэх
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
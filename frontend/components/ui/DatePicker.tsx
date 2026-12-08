"use client";
import { useEffect, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { format, addDays, subDays, isSameDay } from "date-fns";

interface DatePickerProps {
  selectedDate: Date;
  onDateChange: (date: Date) => void;
}

export function DatePicker({ selectedDate, onDateChange }: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(selectedDate);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay();
  const today = new Date();

  const goToPreviousMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  const selectDate = (day: number) => {
    const newDate = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
    onDateChange(newDate);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const goToToday = () => {
    const now = new Date();
    setCurrentMonth(now);
    onDateChange(now);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const goToPreviousDay = () => {
    const newDate = subDays(selectedDate, 1);
    setCurrentMonth(newDate);
    onDateChange(newDate);
  };

  const goToNextDay = () => {
    const newDate = addDays(selectedDate, 1);
    setCurrentMonth(newDate);
    onDateChange(newDate);
  };

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const renderCalendarDays = () => {
    const days = [];
    
    // Empty cells for days before the first day of the month
    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push(<div key={`empty-${i}`} className="p-1"></div>);
    }
    
    // Days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
      const isSelected = isSameDay(date, selectedDate);
      const isToday = isSameDay(date, today);
      
      days.push(
        <button
          key={day}
          type="button"
          onClick={() => selectDate(day)}
          className="matches-date-day rounded-full p-1 text-[11px] font-bold transition-all"
          data-selected={isSelected}
          data-today={!isSelected && isToday}
          aria-label={format(date, "EEEE, MMMM d")}
          aria-pressed={isSelected}
        >
          {day}
        </button>
      );
    }
    
    return days;
  };

  return (
    <div ref={rootRef} className="matches-date-picker">
      {/* Quick navigation buttons */}
      <div className="matches-date-nav">
        <button
          type="button"
          onClick={goToPreviousDay}
          className="matches-date-step rounded-full transition-colors"
          aria-label="Siku iliyopita"
        >
          <ChevronLeft size={16} />
        </button>
        
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setIsOpen((open) => !open)}
          className="matches-date-trigger flex items-center justify-center gap-2 rounded-xl px-4 transition-colors"
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          aria-controls="matches-calendar"
        >
          <Calendar size={16} className="text-[var(--brand-orange-strong)]" />
          <span className="text-sm font-bold">
            {format(selectedDate, 'EEE, MMM d, yyyy')}
          </span>
        </button>
        
        <button
          type="button"
          onClick={goToNextDay}
          className="matches-date-step rounded-full transition-colors"
          aria-label="Siku inayofuata"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Calendar dropdown */}
      {isOpen && (
        <div
          id="matches-calendar"
          role="dialog"
          aria-label="Chagua tarehe"
          className="matches-calendar absolute left-0 right-0 top-full z-50 mt-2 p-3"
        >
          {/* Month navigation */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={goToPreviousMonth}
              className="matches-calendar-chevron rounded-full hover:bg-[var(--surface-2)]"
              aria-label="Mwezi uliopita"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="matches-calendar-heading text-xs font-bold">
              {format(currentMonth, 'MMM yyyy')}
            </span>
            <button
              type="button"
              onClick={goToNextMonth}
              className="matches-calendar-chevron rounded-full hover:bg-[var(--surface-2)]"
              aria-label="Mwezi ujao"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          {/* Week days */}
          <div className="grid grid-cols-7 gap-0.5 mb-1">
            {weekDays.map((day) => (
              <div key={day} className="matches-calendar-weekday py-1 text-center text-[10px] font-bold">
                {day}
              </div>
            ))}
          </div>

          {/* Calendar days */}
          <div className="grid grid-cols-7 gap-0.5">
            {renderCalendarDays()}
          </div>

          {/* Today button */}
          <button
            type="button"
            onClick={goToToday}
            className="matches-date-today mt-3 w-full rounded-lg py-1.5 text-[11px] font-bold transition-colors"
          >
            Today
          </button>
        </div>
      )}
    </div>
  );
}

import {
  Archive, ArchiveRestore, ArrowDown, ArrowLeft, ArrowLeftRight, ArrowUp, BookOpen, Calendar, ChartLine, Check, ChevronDown,
  ChevronLeft, ChevronRight, ChevronUp, Circle, CircleCheck, Copy, Download, Dumbbell, Ellipsis, Flame, GripVertical,
  History, Info, ListChecks, Maximize2, MessageSquarePlus, Minus, Pencil, Play, Plus, RotateCcw, Search, Settings, Snowflake, Trash2, TrendingUp, Upload, X,
  type LucideIcon,
} from 'lucide-react';

const icons = {
  archive: Archive, 'archive-restore': ArchiveRestore, 'arrow-down': ArrowDown, 'arrow-left': ArrowLeft,
  'arrow-left-right': ArrowLeftRight,
  'arrow-up': ArrowUp, library: BookOpen, calendar: Calendar, 'chart-line': ChartLine, check: Check,
  'chevron-down': ChevronDown, 'chevron-left': ChevronLeft, 'chevron-right': ChevronRight,
  'chevron-up': ChevronUp, circle: Circle, 'circle-check': CircleCheck, copy: Copy, download: Download,
  dumbbell: Dumbbell, more: Ellipsis, flame: Flame, grip: GripVertical, history: History, info: Info,
  'list-checks': ListChecks, expand: Maximize2, minus: Minus, 'note-add': MessageSquarePlus, edit: Pencil, play: Play, plus: Plus, restart: RotateCcw, search: Search,
  settings: Settings, snowflake: Snowflake, trash: Trash2, 'trend-up': TrendingUp, upload: Upload, x: X,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;

interface IconProps {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  /** aria-label; the icon is decorative when absent. */
  label?: string;
  className?: string;
}

/** Lucide icon by name. Add names to the map above as screens need them. */
export function Icon({ name, size = 20, strokeWidth = 2, label, className }: IconProps) {
  const Glyph = icons[name];
  return (
    <Glyph
      size={size}
      strokeWidth={strokeWidth}
      className={className}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

<!--
  Lucide icon by name. Add names to the map as screens need them.
  Props: name: IconName, size?: number (20), strokeWidth?: number (2), label?: string (aria-label; decorative when absent), class?: string
-->
<script lang="ts" module>
  import {
    Archive, ArchiveRestore, ArrowDown, ArrowLeft, ArrowUp, BookOpen, Calendar, ChartLine, Check, ChevronDown,
    ChevronLeft, ChevronRight, ChevronUp, Circle, CircleCheck, Copy, Download, Dumbbell, Ellipsis, GripVertical,
    History, Info, ListChecks, Minus, Pencil, Play, Plus, Search, Settings, Trash2, Upload, X,
  } from '@lucide/svelte';

  const icons = {
    archive: Archive, 'archive-restore': ArchiveRestore, 'arrow-down': ArrowDown, 'arrow-left': ArrowLeft,
    'arrow-up': ArrowUp, library: BookOpen, calendar: Calendar, 'chart-line': ChartLine, check: Check,
    'chevron-down': ChevronDown, 'chevron-left': ChevronLeft, 'chevron-right': ChevronRight,
    'chevron-up': ChevronUp, circle: Circle, 'circle-check': CircleCheck, copy: Copy, download: Download,
    dumbbell: Dumbbell, more: Ellipsis, grip: GripVertical, history: History, info: Info,
    'list-checks': ListChecks, minus: Minus, edit: Pencil, play: Play, plus: Plus, search: Search,
    settings: Settings, trash: Trash2, upload: Upload, x: X,
  };

  export type IconName = keyof typeof icons;
</script>

<script lang="ts">
  let { name, size = 20, strokeWidth = 2, label, class: cls = '' }: {
    name: IconName;
    size?: number;
    strokeWidth?: number;
    label?: string;
    class?: string;
  } = $props();

  const Glyph = $derived(icons[name]);
</script>

<Glyph {size} {strokeWidth} class={cls} aria-label={label} aria-hidden={label ? undefined : 'true'} />

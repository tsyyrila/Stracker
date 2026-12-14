import type { ReactNode } from 'react';
import { SearchPickerBody } from './SearchPickerBody';
import { Sheet } from './Sheet';

export interface PickerItem {
  id: number;
  label: string;
  sublabel?: string;
}

interface SearchPickerProps {
  open: boolean;
  title: string;
  items: PickerItem[];
  onPick: (id: number) => void;
  onClose: () => void;
  /** Default 'Search'. */
  placeholder?: string;
  /** Shown above the search field, e.g. chips that narrow `items`. */
  header?: ReactNode;
}

/** Sheet with a search field over a list; tapping an item calls `onPick(id)`. Search matches label and sublabel. */
export function SearchPicker({ open, title, items, onPick, onClose, placeholder = 'Search', header }: SearchPickerProps) {
  return (
    <Sheet open={open} title={title} onClose={onClose} pinned>
      <SearchPickerBody items={items} onPick={onPick} placeholder={placeholder} header={header} />
    </Sheet>
  );
}

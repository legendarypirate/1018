import {
  DownloadIcon,
  EyeIcon,
  PlusIcon,
  SquarePen,
  Trash2Icon,
  UploadIcon,
  type LucideIcon,
} from 'lucide-react';

export type { LucideIcon };

export const Icons = {
  eye: EyeIcon,
  squarePen: SquarePen,
  plus: PlusIcon,
  trash2: Trash2Icon,
  download: DownloadIcon,
  upload: UploadIcon,
} as const;
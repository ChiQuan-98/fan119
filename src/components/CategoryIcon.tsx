import {
  Car,
  Coffee,
  Film,
  Gift,
  Heart,
  Home,
  Plane,
  ShoppingBag,
  Stethoscope,
  Tag,
  Utensils,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export const ICON_MAP: Record<string, LucideIcon> = {
  Utensils,
  ShoppingBag,
  Car,
  Home,
  Heart,
  Plane,
  Stethoscope,
  Tag,
  Coffee,
  Gift,
  Zap,
  Film,
};

export const ICON_OPTIONS = Object.keys(ICON_MAP);

export const COLOR_OPTIONS = [
  '#f97316',
  '#10b981',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#ef4444',
  '#eab308',
  '#14b8a6',
  '#64748b',
];

export function CategoryIcon({
  icon,
  className = 'w-4 h-4',
}: {
  icon: string;
  className?: string;
}) {
  const Comp = ICON_MAP[icon] ?? Tag;
  return <Comp className={className} />;
}

import React from 'react';
import {
  Laptop,
  Monitor,
  Camera,
  Usb,
  Wifi,
  Network,
  Printer,
  ScanLine,
  Smartphone,
  Tablet,
  Tv,
  Cpu,
  Keyboard,
  Headphones,
  HardDrive,
  BatteryCharging,
  Cable,
  Zap,
  Watch,
  Briefcase,
  KeyRound,
  Gamepad2,
  PlugZap,
  Package,
} from 'lucide-react';
import type { CategoryIconKey } from '@/lib/config/categories';

const ICON_MAP: Record<CategoryIconKey, React.ComponentType<{ className?: string }>> = {
  laptop: Laptop,
  'monitor-desktop': Tv,
  cctv: Camera,
  usb: Usb,
  router: Wifi,
  network: Network,
  printer: Printer,
  scan: ScanLine,
  smartphone: Smartphone,
  tablet: Tablet,
  monitor: Monitor,
  cpu: Cpu,
  keyboard: Keyboard,
  headphones: Headphones,
  'hard-drive': HardDrive,
  'battery-charging': BatteryCharging,
  cable: Cable,
  zap: Zap,
  watch: Watch,
  briefcase: Briefcase,
  'key-round': KeyRound,
  gamepad: Gamepad2,
  'smartphone-charging': PlugZap,
  package: Package,
};

export default function CategoryIcon({
  icon,
  className = 'w-5 h-5',
}: {
  icon?: CategoryIconKey | string;
  className?: string;
}) {
  const IconComp = (icon && ICON_MAP[icon as CategoryIconKey]) || Package;
  return <IconComp className={className} />;
}

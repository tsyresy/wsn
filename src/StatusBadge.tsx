import { Chip } from '@mui/material';
import {
  AccountBalanceWalletOutlined, CheckCircleOutlineRounded, DirectionsBoatRounded,
  FlightRounded, Inventory2Outlined, LocalShippingOutlined, LocationOnOutlined,
  ShoppingCartOutlined, WarehouseOutlined,
} from '@mui/icons-material';
import { STATUSES, type Mode, type Parcel } from './domain';

export function StatusIcon({status, mode, active = true}: {
  status: Parcel['status']; mode: Mode; active?: boolean;
}) {
  const icons = [
    ShoppingCartOutlined, AccountBalanceWalletOutlined, LocalShippingOutlined,
    WarehouseOutlined, mode.unit === 'kg' ? FlightRounded : DirectionsBoatRounded,
    LocationOnOutlined, CheckCircleOutlineRounded,
  ];
  const index = STATUSES.indexOf(status);
  const Icon = icons[index] ?? Inventory2Outlined;
  return <span aria-hidden="true" className={`journey-icon journey-icon-${index}${active && index >= 1 && index <= 5 ? ' journey-icon-active' : ''}`}><Icon/></span>;
}

export default function StatusBadge({status, mode, withIcon = true}: {status: Parcel['status']; mode: Mode; withIcon?: boolean}) {
  const index = STATUSES.indexOf(status);
  return <Chip icon={withIcon ? <StatusIcon status={status} mode={mode}/> : undefined} label={status} size="small" className={`status-chip status-${index} journey-badge`}/>;
}

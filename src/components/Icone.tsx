import React from 'react';
import * as Ph from 'phosphor-react-native';

// Ícones do app: biblioteca oficial Phosphor (mesma linguagem visual, traço regular; preenchido nos itens ativos).
// Use <Icone nome="Wallet" /> em vez de importar ícones de outras bibliotecas.
export type NomeIcone =
  | 'SquaresFour' | 'House' | 'ClipboardText' | 'FileText' | 'CalendarBlank' | 'Users' | 'GearSix' | 'Wallet' | 'Package' | 'UsersThree'
  | 'ChartBar' | 'ShieldCheck' | 'CalendarCheck' | 'Gear' | 'Gauge' | 'Wrench' | 'Camera' | 'CreditCard' | 'Receipt' | 'Calculator'
  | 'Signature' | 'CheckCircle' | 'WarningCircle' | 'MagnifyingGlass' | 'SlidersHorizontal' | 'ClockCounterClockwise' | 'DotsThreeVertical'
  | 'Copy' | 'Kanban' | 'ListBullets' | 'User' | 'LockKey' | 'Eye' | 'EyeSlash' | 'ArrowRight' | 'CaretDown' | 'CaretRight' | 'X' | 'Plus'
  | 'List' | 'Check' | 'Info' | 'XCircle' | 'FileArrowDown' | 'Trash' | 'PencilSimple' | 'Funnel' | 'Bell' | 'SignOut' | 'Question' | 'ShieldWarning'
  | 'Cpu' | 'Cube' | 'ArrowsClockwise' | 'Tag' | 'Buildings' | 'Lightning' | 'CheckSquare' | 'Storefront' | 'GitBranch' | 'Clock' | 'Palette' | 'File' | 'Money' | 'UserCircle' | 'Medal' | 'Lifebuoy' | 'Fingerprint' | 'Lock' | 'CaretUp' | 'IdentificationCard' | 'EnvelopeSimple';

export function Icone({ nome, tamanho = 20, cor = '#000', ativo, testID }: { nome: NomeIcone; tamanho?: number; cor?: string; ativo?: boolean; testID?: string }) {
  const C = (Ph as any)[nome] as React.ComponentType<any> | undefined;
  if (!C) return null;
  return <C size={tamanho} color={cor} weight={ativo ? 'fill' : 'regular'} testID={testID} accessibilityElementsHidden importantForAccessibility="no" />;
}

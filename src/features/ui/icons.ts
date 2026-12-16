import { createElement, forwardRef } from 'react';
import {
  ArrowSquareOutIcon as PhArrowSquareOut,
  ChartLineUpIcon as PhChartLineUp,
  CheckIcon as PhCheck,
  XIcon as PhX,
  type Icon,
  type IconProps,
} from '@phosphor-icons/react';

/**
 * Os ícones do IziChess: um conjunto só (Phosphor, MIT), empacotado na
 * extensão. Tudo que precisa de ícone importa daqui, para o conjunto não se
 * misturar. O padrão (IconContext em main.tsx) é o peso cheio, gordinho como
 * o traço dos personagens.
 */
export { IconContext } from '@phosphor-icons/react';
export type { Icon } from '@phosphor-icons/react';

/** Ícones que são só traço: no peso cheio viram um quadrado preenchido, então ficam no bold. */
const stroke = (Base: Icon): Icon => {
  const Stroke = forwardRef<SVGSVGElement, IconProps>((props, ref) => createElement(Base, { weight: 'bold', ...props, ref }));
  Stroke.displayName = Base.displayName;
  return Stroke;
};
export const ArrowSquareOutIcon = stroke(PhArrowSquareOut);
export const ChartLineUpIcon = stroke(PhChartLineUp);
export const CheckIcon = stroke(PhCheck);
export const XIcon = stroke(PhX);

export {
  ArrowClockwiseIcon,
  ArrowCounterClockwiseIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowsDownUpIcon,
  BookOpenIcon,
  CaretDownIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CopyIcon,
  DownloadSimpleIcon,
  EyeIcon,
  FireIcon,
  FlagIcon,
  GearSixIcon,
  HouseIcon,
  InfoIcon,
  LightbulbIcon,
  MagnifyingGlassIcon,
  PlayIcon,
  PuzzlePieceIcon,
  SkipBackIcon,
  SkipForwardIcon,
  SpeakerHighIcon,
  StackIcon,
  StarIcon,
  StopIcon,
  TargetIcon,
  TrashIcon,
  UploadSimpleIcon,
  UserIcon,
} from '@phosphor-icons/react';

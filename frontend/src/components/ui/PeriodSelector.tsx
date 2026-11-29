import React from 'react';
import { TimePeriod } from '../../types';
import { SegmentedControl } from './Controls';

interface PeriodSelectorProps {
  value: TimePeriod;
  onChange: (p: TimePeriod) => void;
  tone?: 'light' | 'dark';
}

const options: { id: TimePeriod; label: string }[] = [
  { id: 'daily', label: 'Hoy' },
  { id: 'weekly', label: '7 días' },
  { id: 'monthly', label: '30 días' },
];

export const PeriodSelector: React.FC<PeriodSelectorProps> = ({ value, onChange, tone }) => (
  <SegmentedControl options={options} value={value} onChange={onChange} tone={tone} />
);

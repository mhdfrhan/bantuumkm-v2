import { Slot } from 'expo-router';
import { Kerangka } from '@/komponen/kerangka';
import { PenjagaLayar } from '@/komponen/kunci-layar';
import { PenyediaRuang } from '@/komponen/ruang';
import { TempatPanel } from '@/ui/panel';

export default function Ruang() { return <PenyediaRuang><PenjagaLayar><TempatPanel><Kerangka><Slot /></Kerangka></TempatPanel></PenjagaLayar></PenyediaRuang>; }

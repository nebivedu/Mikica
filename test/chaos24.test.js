import test from 'node:test';
import { chaos } from './chaos.mjs';

test('she survives chaos, seed 24', () => chaos(24, 12000));

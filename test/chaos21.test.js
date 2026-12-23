import test from 'node:test';
import { chaos } from './chaos.mjs';

test('she survives chaos, seed 21', () => chaos(21, 12000));

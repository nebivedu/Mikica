import test from 'node:test';
import { chaos } from './chaos.mjs';

test('she survives chaos, seed 14', () => chaos(14, 12000));

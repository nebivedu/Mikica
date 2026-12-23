import test from 'node:test';
import { chaos } from './chaos.mjs';

test('she survives chaos, seed 4', () => chaos(4, 12000));

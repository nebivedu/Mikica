import test from 'node:test';
import { chaos } from './chaos.mjs';

test('she survives chaos, seed 1', () => chaos(1, 12000));

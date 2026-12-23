import test from 'node:test';
import { chaos } from './chaos.mjs';

test('she survives chaos, seed 12', () => chaos(12, 12000));
